"""
API Integration Tests for RoadPilot AI Microservice (FastAPI TestClient)
Verifies /health, /predict endpoints, schema validation, and synthetic inference labels.
"""

from fastapi.testclient import TestClient
from ai_service.main import app

client = TestClient(app)


def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "UP"
    assert data["modelStatus"] in ["TRAINED_PRODUCTION", "SYNTHETIC_DEMO"]
    assert data["service"] == "RoadPilot-AI-Microservice"


def test_predict_smooth_road():
    # Flat road: 64 samples of 9.81 m/s² with low noise
    samples = [
        {"timeMs": i * 20, "sampleIndex": i, "ax": 0.0, "ay": 0.0, "az": 9.81, "gx": 0.0, "gy": 0.0, "gz": 0.0}
        for i in range(64)
    ]
    payload = {
        "windowId": "test-dev:sess-1:0:64",
        "samples": samples,
        "gpsFix": {"status": "LOCKED", "lat": 12.9716, "lng": 77.5946, "speedKmh": 40.0}
    }
    response = client.post("/predict", json=payload)
    assert response.status_code == 200
    res_data = response.json()
    assert res_data["windowId"] == "test-dev:sess-1:0:64"
    assert res_data["predictedClass"] == "Smooth Road"
    assert res_data["modelConfidence"] >= 0.90
    assert res_data["modelStatus"] in ["TRAINED_PRODUCTION", "SYNTHETIC_DEMO"]
    assert "dyn_vert_rms" in res_data["features"]
    assert res_data["inferenceLatencyMs"] >= 0.0


def test_predict_pothole_encounter():
    # Sharp, brief shock (1-2 samples drop & rebound, e.g., 20-40ms) representing a pothole impact
    samples = []
    for i in range(64):
        az = 9.81
        if i == 32:
            az = -6.0  # Sharp vertical drop
        elif i == 33:
            az = 22.0  # Rebound impact
        samples.append({
            "timeMs": i * 20,
            "sampleIndex": i,
            "ax": 0.5,
            "ay": 0.2,
            "az": az,
            "gx": 5.0,
            "gy": 2.0,
            "gz": 1.0
        })
    payload = {
        "windowId": "test-dev:sess-1:32:96",
        "samples": samples,
        "gpsFix": {"status": "LOCKED", "lat": 12.9716, "lng": 77.5946, "speedKmh": 35.0}
    }
    response = client.post("/predict", json=payload)
    assert response.status_code == 200
    res_data = response.json()
    assert res_data["predictedClass"] in ["Pothole", "Rough Road"]
    assert res_data["modelStatus"] in ["TRAINED_PRODUCTION", "SYNTHETIC_DEMO"]
    assert res_data["measuredImpactIntensity"]["peakVerticalAccelDisturbance"] > 5.0


def test_predict_validation_error():
    # Only 1 sample: should fail Pydantic min_length=2 validation
    payload = {
        "windowId": "invalid-window",
        "samples": [{"timeMs": 0, "ax": 0.0, "ay": 0.0, "az": 9.81}]
    }
    response = client.post("/predict", json=payload)
    assert response.status_code == 422  # Unprocessable Entity
