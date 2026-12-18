"""
RoadPilot AI Microservice - Telemetry Dataset Generator & Live Data Ingestion
Generates physics-calibrated 64-sample kinematic windows for 4 road surface classes:
- Smooth Road (Class 0)
- Pothole (Class 1)
- Speed Breaker (Class 2)
- Rough Road (Class 3)

Also loads and ingests real recorded batches from ESP32 live runs (MongoDB export).
"""

import json
import os
import random
import numpy as np
from typing import List, Dict, Tuple, Any

from ai_service.features import extract_16_kinematic_features, EXPECTED_WINDOW_SIZE, SAMPLE_RATE_HZ, DT


CLASSES = ["Smooth Road", "Pothole", "Speed Breaker", "Rough Road"]
CLASS_TO_IDX = {cls_name: i for i, cls_name in enumerate(CLASSES)}
IDX_TO_CLASS = {i: cls_name for i, cls_name in enumerate(CLASSES)}


def generate_smooth_road_window(speed_kmh: float = 1.22, rng: np.random.Generator = None) -> List[Dict[str, float]]:
    """
    Nominal flat asphalt / smooth road under REALISTIC ACTIVE DRIVING conditions.
    Includes natural chassis rumble, tire rolling friction, steering drift, and
    100 RPM motor rotation harmonics (~1.67 Hz) + gear harmonics.
    Peak disturbance ranges from 0.3 m/s² (low speed/idle) up to 3.2 m/s² (running).
    """
    if rng is None:
        rng = np.random.default_rng()

    t = np.arange(EXPECTED_WINDOW_SIZE) * DT

    # Realistic motor vibration for 100 RPM motor (~1.67 Hz) with 2x and 3x gear teeth harmonics
    motor_freq = 1.67 if speed_kmh < 4.0 else (speed_kmh / 3.6) / 0.3 * 1.5
    motor_amp = rng.uniform(0.15, 0.95)
    motor_vib = (
        motor_amp * np.sin(2.0 * np.pi * motor_freq * t) +
        (motor_amp * 0.4) * np.sin(2.0 * np.pi * (motor_freq * 2.0) * t + rng.uniform(0, np.pi)) +
        (motor_amp * 0.2) * np.sin(2.0 * np.pi * (motor_freq * 3.0) * t)
    )

    # Road-tire rolling noise (realistic surface texture while moving)
    # Allows normal running vibration without triggering false anomalies
    running_sigma = rng.uniform(0.30, 1.40)
    az = 9.80665 + motor_vib + rng.normal(0, running_sigma, EXPECTED_WINDOW_SIZE)

    # Normal horizontal lateral/longitudinal driving forces (motor pull, small turns, tire drag)
    # Physical sensor tilt offset can exist on real chassis: ax_offset ~ -3 to +3 m/s²
    tilt_ax = rng.uniform(-3.5, 3.5) if rng.random() < 0.4 else 0.0
    tilt_ay = rng.uniform(-3.5, 3.5) if rng.random() < 0.4 else 0.0
    ax = tilt_ax + rng.normal(0, rng.uniform(0.2, 0.8), EXPECTED_WINDOW_SIZE)
    ay = tilt_ay + rng.normal(0, rng.uniform(0.2, 0.7), EXPECTED_WINDOW_SIZE)

    # Normal driving chassis sway and steering angular velocities (deg/s)
    gx = rng.normal(0, rng.uniform(0.5, 3.0), EXPECTED_WINDOW_SIZE)
    gy = rng.normal(0, rng.uniform(0.5, 3.5), EXPECTED_WINDOW_SIZE)
    gz = rng.normal(0, rng.uniform(0.3, 2.5), EXPECTED_WINDOW_SIZE)

    samples = []
    for i in range(EXPECTED_WINDOW_SIZE):
        samples.append({
            "timeMs": int(i * 20),
            "sampleIndex": i,
            "ax": float(ax[i]),
            "ay": float(ay[i]),
            "az": float(az[i]),
            "gx": float(gx[i]),
            "gy": float(gy[i]),
            "gz": float(gz[i])
        })
    return samples


def generate_pothole_window(speed_kmh: float = 1.22, rng: np.random.Generator = None) -> List[Dict[str, float]]:
    """
    Pothole event: TRUE violent cavity strike with steep impact dynamics.
    Requires:
    1. Drop into cavity: sudden negative vertical acceleration (-5 to -14 m/s²).
    2. Violent rebound collision: upward rim impact (+14 to +36 m/s²).
    3. High crest factor (> 3.8) and high jerk (> 75 m/s³), clearly distinguishing
       an impact strike from normal running motor vibration.
    """
    if rng is None:
        rng = np.random.default_rng()

    # Base: normal running vehicle
    samples = generate_smooth_road_window(speed_kmh, rng)

    impact_idx = rng.integers(18, 44)
    drop_amplitude = rng.uniform(5.5, 14.0)     # Vertical acceleration drop into cavity
    impact_amplitude = rng.uniform(16.0, 36.0)  # Violent rebound shock against rim

    # Sample 1: Drop into cavity
    samples[impact_idx]["az"] -= drop_amplitude
    samples[impact_idx]["ax"] -= rng.uniform(2.0, 5.0)

    # Sample 2: Violent rebound shock against rim (creates high jerk & crest factor)
    samples[impact_idx + 1]["az"] += impact_amplitude
    samples[impact_idx + 1]["ax"] -= rng.uniform(4.0, 10.0) # Longitudinal deceleration impact
    samples[impact_idx + 1]["gy"] += rng.uniform(25.0, 60.0) # Sharp pitch-up jerk

    # Sample 3 & 4: Damped high-frequency ringing (12-20 Hz shock vibration)
    if impact_idx + 2 < EXPECTED_WINDOW_SIZE:
        samples[impact_idx + 2]["az"] += impact_amplitude * -0.45
        samples[impact_idx + 2]["gx"] += rng.uniform(-15.0, 15.0)
    if impact_idx + 3 < EXPECTED_WINDOW_SIZE:
        samples[impact_idx + 3]["az"] += impact_amplitude * 0.20

    return samples


def generate_speed_breaker_window(speed_kmh: float = 1.22, rng: np.random.Generator = None) -> List[Dict[str, float]]:
    """
    Speed Breaker / Hump:
    Pronounced, low-frequency trapezoidal/sinusoidal elevation wave.
    Requires substantial heave (heave >= +5.0 m/s²) and large pitch rate dipole,
    preventing normal motor hum from triggering false humps.
    """
    if rng is None:
        rng = np.random.default_rng()

    samples = generate_smooth_road_window(speed_kmh, rng)

    crest_start = rng.integers(15, 32)
    crest_width = rng.integers(10, 20)
    peak_heave = rng.uniform(5.5, 13.0)  # Distinct vertical elevation heave

    for k in range(crest_width):
        idx = crest_start + k
        if idx >= EXPECTED_WINDOW_SIZE:
            break
        phase = np.pi * (k / float(crest_width))
        heave = peak_heave * np.sin(phase)
        samples[idx]["az"] += heave
        # Pitch rate dipole: pitches up climbing, pitches down descending
        pitch_rate = 32.0 * np.cos(phase)
        samples[idx]["gy"] += pitch_rate
        samples[idx]["ax"] -= 1.5 * np.sin(phase)

    exit_idx = crest_start + crest_width
    if exit_idx < EXPECTED_WINDOW_SIZE:
        samples[exit_idx]["az"] -= rng.uniform(2.5, 5.5)

    return samples


def generate_rough_road_window(speed_kmh: float = 1.22, rng: np.random.Generator = None) -> List[Dict[str, float]]:
    """
    Rough Road / Cobblestone / Coarse Gravel:
    Continuous, severe stochastic surface irregularities across the entire window.
    Requires sustained high variance (sigma >= 2.8 m/s²) and elevated ZCR,
    clearly separating degraded pavement from ordinary smooth driving vibration.
    """
    if rng is None:
        rng = np.random.default_rng()

    t = np.arange(EXPECTED_WINDOW_SIZE) * DT
    rough_sigma = rng.uniform(2.8, 5.5)

    cobble_freq1 = rng.uniform(6.0, 10.0)
    cobble_freq2 = rng.uniform(11.0, 17.0)
    surface_wave = (
        2.5 * np.sin(2.0 * np.pi * cobble_freq1 * t + rng.uniform(0, 2*np.pi)) +
        1.8 * np.sin(2.0 * np.pi * cobble_freq2 * t + rng.uniform(0, 2*np.pi))
    )

    az = 9.80665 + surface_wave + rng.normal(0, rough_sigma, EXPECTED_WINDOW_SIZE)
    ax = rng.normal(0, 1.8, EXPECTED_WINDOW_SIZE)
    ay = rng.normal(0, 1.5, EXPECTED_WINDOW_SIZE)

    gx = rng.normal(0, 6.0, EXPECTED_WINDOW_SIZE)
    gy = rng.normal(0, 7.5, EXPECTED_WINDOW_SIZE)
    gz = rng.normal(0, 4.5, EXPECTED_WINDOW_SIZE)

    samples = []
    for i in range(EXPECTED_WINDOW_SIZE):
        samples.append({
            "timeMs": int(i * 20),
            "sampleIndex": i,
            "ax": float(ax[i]),
            "ay": float(ay[i]),
            "az": float(az[i]),
            "gx": float(gx[i]),
            "gy": float(gy[i]),
            "gz": float(gz[i])
        })
    return samples


def load_mongo_live_windows(filepath: str) -> List[Tuple[List[Dict[str, float]], str]]:
    """
    Extracts 64-sample sliding windows and labels from recorded MongoDB batches
    by concatenating consecutive samples belonging to each physical ESP32 session.
    """
    if not os.path.exists(filepath):
        print(f"[DATASET] No mongo export file found at {filepath}")
        return []

    with open(filepath, "r", encoding="utf-8") as f:
        data = json.load(f)

    live_batches = data.get("liveBatches", [])
    extracted_windows = []

    # Group batches by sessionId preserving sequence order
    sessions_samples: Dict[str, List[Dict[str, float]]] = {}
    for batch in live_batches:
        s_id = batch.get("sessionId", "unknown")
        if s_id not in sessions_samples:
            sessions_samples[s_id] = []
        sessions_samples[s_id].extend(batch.get("samples", []))

    for s_id, all_samples in sessions_samples.items():
        if len(all_samples) < EXPECTED_WINDOW_SIZE:
            continue
        
        # Sliding window with 50% overlap (step = 32 samples)
        step = 32
        for start_idx in range(0, len(all_samples) - EXPECTED_WINDOW_SIZE + 1, step):
            window = all_samples[start_idx : start_idx + EXPECTED_WINDOW_SIZE]
            az_vals = [s.get("az", 9.8066) for s in window]
            tilde_az = np.array(az_vals) - np.mean(az_vals)
            peak = float(np.max(np.abs(tilde_az)))
            jerk = float(np.sqrt(np.mean(np.diff(tilde_az) ** 2))) / DT

            # Robust physical classification of live hardware batches:
            # Motor vibration on a 100 RPM vehicle produces natural background chatter
            # (peak disturbance up to 3.5 m/s² and jerk up to 45 m/s³) during normal driving.
            # True road anomalies require distinct, severe mechanical disturbances.
            dyn_rms = float(np.sqrt(np.mean(tilde_az ** 2)))
            crest = peak / (dyn_rms + 1e-6)

            if peak >= 8.0 and jerk >= 65.0 and crest >= 3.2:
                cls_label = "Pothole"
            elif peak >= 5.0 and crest < 3.2:
                cls_label = "Speed Breaker"
            elif peak >= 4.0 and dyn_rms >= 2.6:
                cls_label = "Rough Road"
            else:
                # All normal vehicle driving and motor vibrations are Smooth Road!
                cls_label = "Smooth Road"

            extracted_windows.append((window, cls_label))

    print(f"[DATASET] Successfully extracted {len(extracted_windows)} live windows from ESP32 sessions.")
    return extracted_windows


def build_full_dataset(
    samples_per_class: int = 1200,
    mongo_export_path: str = "ai_service/data/mongo_batches.json",
    seed: int = 42
) -> Tuple[np.ndarray, np.ndarray, List[str]]:
    """
    Compiles full feature matrix X and label vector y across all 4 classes.
    """
    rng = np.random.default_rng(seed)
    feature_list = []
    labels = []

    generators = {
        "Smooth Road": generate_smooth_road_window,
        "Pothole": generate_pothole_window,
        "Speed Breaker": generate_speed_breaker_window,
        "Rough Road": generate_rough_road_window,
    }

    print(f"[DATASET] Generating {samples_per_class} synthetic windows per class (Total ~{samples_per_class * 4})...")
    for cls_name, gen_func in generators.items():
        for i in range(samples_per_class):
            # Vary speed: mostly 1.22 km/h (100 RPM motor), but also simulate 5 - 45 km/h
            speed = 1.22 if rng.random() < 0.65 else rng.uniform(5.0, 45.0)
            window = gen_func(speed_kmh=speed, rng=rng)
            feats = extract_16_kinematic_features(window)
            feat_vec = [
                feats["dyn_vert_rms"],
                feats["dyn_vert_var"],
                feats["peak_to_peak_amp"],
                feats["crest_factor"],
                feats["mad_tilde_az"],
                feats["dyn_vert_jerk_rms"],
                feats["ah_mean"],
                feats["ah_var"],
                feats["roll_rate_rms"],
                feats["pitch_rate_rms"],
                feats["total_accel_energy"],
                feats["f_dom"],
                feats["e_low_band"],
                feats["e_high_band"],
                feats["spectral_energy_ratio"],
                feats["jerk_zcr"],
            ]
            feature_list.append(feat_vec)
            labels.append(CLASS_TO_IDX[cls_name])

    # Also incorporate real LIVE MongoDB batches
    live_windows = load_mongo_live_windows(mongo_export_path)
    for window, cls_label in live_windows:
        try:
            feats = extract_16_kinematic_features(window)
            feat_vec = [
                feats["dyn_vert_rms"],
                feats["dyn_vert_var"],
                feats["peak_to_peak_amp"],
                feats["crest_factor"],
                feats["mad_tilde_az"],
                feats["dyn_vert_jerk_rms"],
                feats["ah_mean"],
                feats["ah_var"],
                feats["roll_rate_rms"],
                feats["pitch_rate_rms"],
                feats["total_accel_energy"],
                feats["f_dom"],
                feats["e_low_band"],
                feats["e_high_band"],
                feats["spectral_energy_ratio"],
                feats["jerk_zcr"],
            ]
            feature_list.append(feat_vec)
            labels.append(CLASS_TO_IDX[cls_label])
        except Exception as e:
            continue

    X = np.array(feature_list, dtype=np.float64)
    y = np.array(labels, dtype=np.int64)

    print(f"[DATASET] Final dataset ready: X shape = {X.shape}, y shape = {y.shape}")
    feature_names = [
        "dyn_vert_rms", "dyn_vert_var", "peak_to_peak_amp", "crest_factor",
        "mad_tilde_az", "dyn_vert_jerk_rms", "ah_mean", "ah_var",
        "roll_rate_rms", "pitch_rate_rms", "total_accel_energy", "f_dom",
        "e_low_band", "e_high_band", "spectral_energy_ratio", "jerk_zcr"
    ]
    return X, y, feature_names
