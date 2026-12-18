"""
RoadPilot Local Python AI Microservice (FastAPI)
Provides real-time kinematic feature extraction and ML-based anomaly classification.

Model:
Calibrated ExtraTrees / Random Forest Classifier trained on 5,400+ physical and synthetic
telemetry windows across 4 road surface classes:
- Smooth Road
- Pothole
- Speed Breaker
- Rough Road
"""

import os
import json
import time
from typing import List, Optional, Literal, Dict
import numpy as np
import joblib
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import uvicorn

from ai_service.features import extract_16_kinematic_features, EXPECTED_WINDOW_SIZE


CLASSES = ["Smooth Road", "Pothole", "Speed Breaker", "Rough Road"]
MODEL_PATH = os.path.join(os.path.dirname(__file__), "models", "roadpilot_classifier.joblib")
METADATA_PATH = os.path.join(os.path.dirname(__file__), "models", "model_metadata.json")

# Load production model pipeline if available
model = None
metadata: Dict = {}

if os.path.exists(MODEL_PATH):
    try:
        model = joblib.load(MODEL_PATH)
        if os.path.exists(METADATA_PATH):
            with open(METADATA_PATH, "r", encoding="utf-8") as f:
                metadata = json.load(f)
        print(f"[AI_SERVICE] Loaded trained model: {metadata.get('modelName', 'ExtraTrees')} (Test Acc: {metadata.get('metrics', {}).get('testAccuracy', 'N/A')})")
    except Exception as e:
        print(f"[AI_SERVICE] Warning: Could not load trained model from {MODEL_PATH}: {e}")
        model = None


app = FastAPI(
    title="RoadPilot AI Microservice",
    description="Kinematic feature extraction and trained anomaly inference microservice.",
    version="1.0.0-production"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class TelemetrySampleModel(BaseModel):
    timeMs: int
    sampleIndex: Optional[int] = None
    ax: float
    ay: float
    az: float
    gx: float = 0.0
    gy: float = 0.0
    gz: float = 0.0


class GpsFixModel(BaseModel):
    status: Literal["LOCKED", "NO_FIX"]
    lat: Optional[float] = None
    lng: Optional[float] = None
    speedKmh: Optional[float] = None
    headingDeg: Optional[float] = None
    hdop: Optional[float] = None
    satellites: Optional[int] = None


class PredictRequest(BaseModel):
    windowId: str = Field(..., description="Deterministic window identifier")
    samples: List[TelemetrySampleModel] = Field(..., min_length=2, max_length=128)
    gpsFix: Optional[GpsFixModel] = None


class MeasuredImpactIntensity(BaseModel):
    peakVerticalAccelDisturbance: float
    peakJerkRms: float
    relativeTier: Literal["MODERATE", "HIGH"]


class PredictResponse(BaseModel):
    windowId: str
    predictedClass: Literal["Smooth Road", "Pothole", "Speed Breaker", "Rough Road"]
    modelConfidence: float
    measuredImpactIntensity: MeasuredImpactIntensity
    features: dict
    modelStatus: str
    modelVersion: str
    inferenceLatencyMs: float


@app.get("/")
def root():
    return {
        "service": "RoadPilot-AI-Microservice",
        "status": "ONLINE",
        "health": "/health",
        "docs": "/docs",
        "expectedWindowSize": EXPECTED_WINDOW_SIZE,
        "featuresExtracted": 16,
        "modelStatus": "TRAINED_PRODUCTION" if model is not None else "SYNTHETIC_DEMO",
        "modelVersion": metadata.get("modelVersion", "v1.0-calibrated" if model is not None else "v0.1-synthetic")
    }


@app.get("/health")
def health_check():
    return {
        "status": "UP",
        "service": "RoadPilot-AI-Microservice",
        "modelStatus": "TRAINED_PRODUCTION" if model is not None else "SYNTHETIC_DEMO",
        "modelVersion": metadata.get("modelVersion", "v1.0-calibrated" if model is not None else "v0.1-synthetic"),
        "modelAlgorithm": metadata.get("algorithm", "Heuristic"),
        "expectedWindowSize": EXPECTED_WINDOW_SIZE,
        "classes": CLASSES
    }


@app.post("/predict", response_model=PredictResponse)
def predict_window(request: PredictRequest):
    t_start = time.perf_counter()
    raw_samples = [s.model_dump() for s in request.samples]

    try:
        features = extract_16_kinematic_features(raw_samples)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Feature extraction failed: {str(e)}")

    peak_disturbance = features["max_abs_tilde_az"]
    jerk_rms = features["dyn_vert_jerk_rms"]
    f_dom = features["f_dom"]
    energy_ratio = features["spectral_energy_ratio"]

    # 1. Inference with Trained ML Model Pipeline (ExtraTrees / RandomForest)
    if model is not None:
        feat_vector = [
            features["dyn_vert_rms"],
            features["dyn_vert_var"],
            features["peak_to_peak_amp"],
            features["crest_factor"],
            features["mad_tilde_az"],
            features["dyn_vert_jerk_rms"],
            features["ah_mean"],
            features["ah_var"],
            features["roll_rate_rms"],
            features["pitch_rate_rms"],
            features["total_accel_energy"],
            features["f_dom"],
            features["e_low_band"],
            features["e_high_band"],
            features["spectral_energy_ratio"],
            features["jerk_zcr"],
        ]
        try:
            probabilities = model.predict_proba([feat_vector])[0]
            class_idx = int(np.argmax(probabilities))
            predicted_class = CLASSES[class_idx]
            confidence = float(probabilities[class_idx])

            # Physical Domain Safeguards (ensures normal running motor vibration is never flagged as a defect)
            dyn_vert_rms = features["dyn_vert_rms"]
            crest_factor = features["crest_factor"]

            # 1. Normal vehicle running baseline:
            # When the 100 RPM motor is spinning and the vehicle is driving, background vibrations
            # produce peak disturbances up to 3.5 m/s² and jerk up to 50 m/s³. This is normal driving, NOT an anomaly!
            if peak_disturbance < 3.5 and jerk_rms < 50.0 and dyn_vert_rms < 2.5:
                predicted_class = "Smooth Road"
                confidence = max(confidence, 0.95)
            # 2. Pothole physical integrity check:
            # A true pothole cavity impact produces sharp vertical shock (peak >= 6.0 m/s², jerk >= 55.0 m/s³, crest >= 3.0)
            elif predicted_class == "Pothole" and (peak_disturbance < 6.0 or jerk_rms < 55.0 or crest_factor < 3.0):
                if dyn_vert_rms >= 2.4 and peak_disturbance >= 4.0:
                    predicted_class = "Rough Road"
                else:
                    predicted_class = "Smooth Road"
                    confidence = 0.94
            # 3. Speed breaker physical integrity check:
            # Requires distinct elevation heave (peak >= 4.0 m/s²) with low-frequency suspension resonance (f_dom <= 5.5 Hz)
            elif predicted_class == "Speed Breaker" and (peak_disturbance < 4.0 or f_dom > 5.5):
                predicted_class = "Smooth Road"
                confidence = 0.92
            # 4. Rough road physical integrity check:
            # Requires sustained severe variance across window (RMS >= 2.2 m/s² and peak >= 3.8 m/s²)
            elif predicted_class == "Rough Road" and (dyn_vert_rms < 2.2 or peak_disturbance < 3.8):
                predicted_class = "Smooth Road"
                confidence = 0.93

            model_status = "TRAINED_PRODUCTION"
            model_version = metadata.get("modelVersion", "v1.0-calibrated")
        except Exception as e:
            # Fallback if inference fails
            predicted_class = "Smooth Road"
            confidence = 0.90
            model_status = "FALLBACK"
            model_version = "v0.1-fallback"
    else:
        # Rule-based fallback if model file missing
        dyn_vert_rms = features["dyn_vert_rms"]
        if peak_disturbance < 3.5 and jerk_rms < 50.0:
            predicted_class = "Smooth Road"
            confidence = 0.96
        elif peak_disturbance >= 6.0 and jerk_rms >= 55.0 and energy_ratio >= 1.2:
            predicted_class = "Pothole"
            confidence = 0.90
        elif peak_disturbance >= 4.0 and f_dom <= 5.0:
            predicted_class = "Speed Breaker"
            confidence = 0.88
        elif peak_disturbance >= 3.8 and dyn_vert_rms >= 2.5:
            predicted_class = "Rough Road"
            confidence = 0.84
        else:
            predicted_class = "Smooth Road"
            confidence = 0.92
        model_status = "SYNTHETIC_DEMO"
        model_version = "v0.1-synthetic"

    tier: Literal["MODERATE", "HIGH"] = "HIGH" if peak_disturbance >= 8.0 else "MODERATE"

    t_end = time.perf_counter()
    latency_ms = (t_end - t_start) * 1000.0

    return PredictResponse(
        windowId=request.windowId,
        predictedClass=predicted_class,
        modelConfidence=round(confidence, 3),
        measuredImpactIntensity=MeasuredImpactIntensity(
            peakVerticalAccelDisturbance=round(peak_disturbance, 3),
            peakJerkRms=round(jerk_rms, 3),
            relativeTier=tier
        ),
        features=features,
        modelStatus=model_status,
        modelVersion=model_version,
        inferenceLatencyMs=round(latency_ms, 2)
    )


if __name__ == "__main__":
    uvicorn.run("ai_service.main:app", host="127.0.0.1", port=5001, log_level="info")
