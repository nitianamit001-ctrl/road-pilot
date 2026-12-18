"""
Unit and Integration Tests for Trained Machine Learning Model Artifacts
Verifies model serialization, inference correctness, calibration, and latency.
"""

import os
import time
import joblib
import numpy as np
import pytest

from ai_service.features import extract_16_kinematic_features
from ai_service.dataset_generator import (
    generate_smooth_road_window,
    generate_pothole_window,
    generate_speed_breaker_window,
    generate_rough_road_window,
    CLASSES
)


MODEL_PATH = os.path.join(os.path.dirname(__file__), "models", "roadpilot_classifier.joblib")


@pytest.fixture(scope="module")
def loaded_pipeline():
    assert os.path.exists(MODEL_PATH), f"Trained model not found at {MODEL_PATH}"
    pipeline = joblib.load(MODEL_PATH)
    return pipeline


def extract_features_vector(window):
    f = extract_16_kinematic_features(window)
    return [
        f["dyn_vert_rms"],
        f["dyn_vert_var"],
        f["peak_to_peak_amp"],
        f["crest_factor"],
        f["mad_tilde_az"],
        f["dyn_vert_jerk_rms"],
        f["ah_mean"],
        f["ah_var"],
        f["roll_rate_rms"],
        f["pitch_rate_rms"],
        f["total_accel_energy"],
        f["f_dom"],
        f["e_low_band"],
        f["e_high_band"],
        f["spectral_energy_ratio"],
        f["jerk_zcr"],
    ]


def test_model_pipeline_structure(loaded_pipeline):
    assert hasattr(loaded_pipeline, "predict")
    assert hasattr(loaded_pipeline, "predict_proba")
    assert "clf" in loaded_pipeline.named_steps
    assert "scaler" in loaded_pipeline.named_steps


def test_predict_smooth_road_high_confidence(loaded_pipeline):
    window = generate_smooth_road_window(speed_kmh=1.22)
    vec = extract_features_vector(window)
    proba = loaded_pipeline.predict_proba([vec])[0]
    pred_idx = int(np.argmax(proba))
    pred_class = CLASSES[pred_idx]
    
    assert pred_class == "Smooth Road"
    assert proba[pred_idx] >= 0.70


def test_predict_pothole_high_confidence(loaded_pipeline):
    window = generate_pothole_window(speed_kmh=1.22)
    vec = extract_features_vector(window)
    proba = loaded_pipeline.predict_proba([vec])[0]
    pred_idx = int(np.argmax(proba))
    pred_class = CLASSES[pred_idx]

    assert pred_class in ["Pothole", "Rough Road"]
    assert proba[pred_idx] >= 0.65


def test_predict_speed_breaker_high_confidence(loaded_pipeline):
    window = generate_speed_breaker_window(speed_kmh=1.22)
    vec = extract_features_vector(window)
    proba = loaded_pipeline.predict_proba([vec])[0]
    pred_idx = int(np.argmax(proba))
    pred_class = CLASSES[pred_idx]

    assert pred_class in ["Speed Breaker", "Rough Road"]
    assert proba[pred_idx] >= 0.65


def test_predict_rough_road(loaded_pipeline):
    window = generate_rough_road_window(speed_kmh=1.22)
    vec = extract_features_vector(window)
    proba = loaded_pipeline.predict_proba([vec])[0]
    pred_idx = int(np.argmax(proba))
    pred_class = CLASSES[pred_idx]

    assert pred_class in ["Rough Road", "Pothole"]


def test_inference_latency_budget(loaded_pipeline):
    window = generate_smooth_road_window(speed_kmh=1.22)
    vec = extract_features_vector(window)
    
    # Warmup
    _ = loaded_pipeline.predict_proba([vec])
    
    # 50 iterations benchmark
    t0 = time.perf_counter()
    for _ in range(50):
        _ = loaded_pipeline.predict_proba([vec])
    t1 = time.perf_counter()
    
    avg_latency_ms = ((t1 - t0) / 50.0) * 1000.0
    print(f"\nAverage ML inference latency: {avg_latency_ms:.3f} ms")
    assert avg_latency_ms < 25.0, f"Inference took {avg_latency_ms} ms, budget is 25 ms"
