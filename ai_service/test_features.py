"""
Unit Tests for RoadPilot Kinematic Feature Extraction Module
Tests the 16 Kinematic Features against analytical baselines and mathematical properties (tolerance <= 1e-5).
"""

import math
import numpy as np
import pytest
from ai_service.features import (
    extract_16_kinematic_features,
    compute_window_mean_subtraction,
    EPSILON,
    DT
)


def test_window_mean_subtraction_zero_mean():
    """Verify that tilde_az has zero mean within floating-point epsilon."""
    N = 64
    np.random.seed(42)
    # Simulate accelerometer data with 1g bias (~9.81 m/s²) + random vibrations
    raw_az = 9.81 + np.random.normal(0, 2.0, N)
    
    tilde_az, mu_w = compute_window_mean_subtraction(raw_az)
    
    assert abs(np.mean(tilde_az)) < 1e-12
    assert abs(mu_w - float(np.mean(raw_az))) < 1e-12


def test_constant_gravity_signal():
    """
    On a perfectly flat road with pure constant gravity 9.81 m/s² and 0 gyro:
    - Dynamic vertical RMS should be 0.0
    - Dynamic vertical Variance should be 0.0
    - Peak-to-Peak dynamic amplitude should be 0.0
    - Jerk RMS should be 0.0
    - Roll/Pitch RMS should be 0.0
    - Total energy should be 0.0
    """
    N = 64
    samples = [
        {"ax": 0.0, "ay": 0.0, "az": 9.80665, "gx": 0.0, "gy": 0.0, "gz": 0.0}
        for _ in range(N)
    ]
    
    feats = extract_16_kinematic_features(samples)
    
    assert math.isclose(feats["dyn_vert_rms"], 0.0, abs_tol=1e-5)
    assert math.isclose(feats["dyn_vert_var"], 0.0, abs_tol=1e-5)
    assert math.isclose(feats["peak_to_peak_amp"], 0.0, abs_tol=1e-5)
    assert math.isclose(feats["dyn_vert_jerk_rms"], 0.0, abs_tol=1e-5)
    assert math.isclose(feats["roll_rate_rms"], 0.0, abs_tol=1e-5)
    assert math.isclose(feats["pitch_rate_rms"], 0.0, abs_tol=1e-5)
    assert math.isclose(feats["total_accel_energy"], 0.0, abs_tol=1e-5)
    assert math.isclose(feats["crest_factor"], 0.0, abs_tol=1e-5)
    assert math.isclose(feats["mad_tilde_az"], 0.0, abs_tol=1e-5)


def test_pure_sine_wave_frequency_detection():
    """
    Create a pure 10 Hz vertical sine wave at 50 Hz sampling rate (dt = 0.02s).
    f_dom must correctly identify ~10 Hz (within FFT bin resolution: 50 / 64 = 0.78125 Hz).
    """
    N = 64
    fs = 50.0
    t = np.arange(N) / fs
    target_f = 10.0
    sine_wave = 9.81 + 5.0 * np.sin(2 * np.pi * target_f * t)
    
    samples = [
        {"ax": 0.0, "ay": 0.0, "az": float(sine_wave[i]), "gx": 0.0, "gy": 0.0, "gz": 0.0}
        for i in range(N)
    ]
    
    feats = extract_16_kinematic_features(samples)
    
    bin_resolution = fs / N  # 0.78125 Hz
    assert abs(feats["f_dom"] - target_f) <= bin_resolution + 1e-5
    # Since 10 Hz is in the high-frequency band (5 - 20 Hz), high-band energy should dominate low-band
    assert feats["e_high_band"] > feats["e_low_band"]


def test_jerk_analytical_formula():
    """
    Test that Dynamic Vertical Jerk RMS matches the analytical formula
    for a linear ramp disturbance: a_z = 9.81 + C * k.
    Delta a_z = C. Jerk = C / dt. Jerk RMS = |C / dt|.
    """
    N = 64
    C = 0.04
    dt = 0.02
    expected_jerk = C / dt  # 2.0 m/s^3
    
    samples = [
        {"ax": 0.0, "ay": 0.0, "az": 9.81 + C * i, "gx": 0.0, "gy": 0.0, "gz": 0.0}
        for i in range(N)
    ]
    
    feats = extract_16_kinematic_features(samples, dt=dt)
    
    assert math.isclose(feats["dyn_vert_jerk_rms"], expected_jerk, rel_tol=1e-5, abs_tol=1e-5)


def test_16_feature_keys_completeness():
    """Ensure all 16 required kinematic feature keys are strictly present in output dictionary."""
    required_keys = [
        "dyn_vert_rms",
        "dyn_vert_var",
        "peak_to_peak_amp",
        "crest_factor",
        "mad_tilde_az",
        "dyn_vert_jerk_rms",
        "ah_mean",
        "ah_var",
        "roll_rate_rms",
        "pitch_rate_rms",
        "total_accel_energy",
        "f_dom",
        "e_low_band",
        "e_high_band",
        "spectral_energy_ratio",
        "jerk_zcr"
    ]
    
    samples = [
        {"ax": 0.1, "ay": 0.2, "az": 9.81, "gx": 1.0, "gy": 0.5, "gz": 0.1}
        for _ in range(64)
    ]
    
    feats = extract_16_kinematic_features(samples)
    for key in required_keys:
        assert key in feats, f"Missing required feature: {key}"
        assert isinstance(feats[key], float)
        assert not math.isnan(feats[key])
        assert not math.isinf(feats[key])

