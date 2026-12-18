"""
RoadPilot AI Microservice - Kinematic Feature Extraction Module
Implements the 16 Kinematic Features specified in Stage 2 Data Contracts and Stage 4 Model Specifications.

Key Principles:
- Window Duration: 1.28s (64 samples at 50 Hz, dt = 0.02s)
- Window-Mean Subtraction: a~_z[k] = a_z[k] - mu_w(a_z)
- Numerical safeguards: epsilon = 1e-6, Hanning window for FFT with DC bin discarded
"""

from typing import Dict, List, Any, Union
import numpy as np


EPSILON = 1e-6
EXPECTED_WINDOW_SIZE = 64
SAMPLE_RATE_HZ = 50.0
DT = 1.0 / SAMPLE_RATE_HZ  # 0.02s


def compute_window_mean_subtraction(az: np.ndarray) -> tuple[np.ndarray, float]:
    """
    Computes Window-Mean Subtraction on vertical acceleration:
    mu_w(a_z) = (1/N) * sum(a_z)
    a~_z[k] = a_z[k] - mu_w(a_z)
    """
    mu_w = float(np.mean(az))
    tilde_az = az - mu_w
    return tilde_az, mu_w


def extract_16_kinematic_features(
    samples: Union[List[Dict[str, float]], np.ndarray],
    dt: float = DT,
    eps: float = EPSILON
) -> Dict[str, float]:
    """
    Extracts the exact 16 kinematic features from a 64-sample window.
    
    Expected samples input format:
    List of dicts with keys: ['ax', 'ay', 'az', 'gx', 'gy', 'gz']
    or a 2D numpy array of shape (N, 6) with columns [ax, ay, az, gx, gy, gz].
    """
    if isinstance(samples, list):
        ax = np.array([s.get('ax', 0.0) for s in samples], dtype=np.float64)
        ay = np.array([s.get('ay', 0.0) for s in samples], dtype=np.float64)
        az = np.array([s.get('az', 9.80665) for s in samples], dtype=np.float64)
        gx = np.array([s.get('gx', 0.0) for s in samples], dtype=np.float64)
        gy = np.array([s.get('gy', 0.0) for s in samples], dtype=np.float64)
        gz = np.array([s.get('gz', 0.0) for s in samples], dtype=np.float64)
    else:
        ax = samples[:, 0].astype(np.float64)
        ay = samples[:, 1].astype(np.float64)
        az = samples[:, 2].astype(np.float64)
        gx = samples[:, 3].astype(np.float64)
        gy = samples[:, 4].astype(np.float64)
        gz = samples[:, 5].astype(np.float64)

    N = len(az)
    if N < 2:
        raise ValueError(f"Feature extraction requires at least 2 samples, received {N}")

    # Window-Mean Subtraction
    tilde_az, mu_az = compute_window_mean_subtraction(az)

    # 1. Dynamic Vertical RMS: RMS(a~_z) = sqrt((1/N) * sum(a~_z^2))
    dyn_vert_rms = float(np.sqrt(np.mean(tilde_az ** 2)))

    # 2. Dynamic Vertical Variance: sigma_{a~_z}^2
    dyn_vert_var = float(np.var(tilde_az))

    # 3. Peak-to-Peak Dynamic Amplitude: max(a~_z) - min(a~_z)
    peak_to_peak_amp = float(np.max(tilde_az) - np.min(tilde_az))

    # 4. Crest Factor: max(|a~_z|) / (RMS(a~_z) + eps)
    max_abs_tilde_az = float(np.max(np.abs(tilde_az)))
    crest_factor = float(max_abs_tilde_az / (dyn_vert_rms + eps))

    # 5. Mean Absolute Deviation (MAD) of a~_z: (1/N) * sum(|a~_z - mu(a~_z)|)
    # Since mu(a~_z) == 0, this simplifies to mean(|a~_z|)
    mad_tilde_az = float(np.mean(np.abs(tilde_az - np.mean(tilde_az))))

    # 6. Dynamic Vertical Jerk RMS: sqrt((1/(N-1)) * sum(((a~_z[k+1] - a~_z[k])/dt)^2))
    delta_az = np.diff(tilde_az)
    jerk_z = delta_az / dt
    dyn_vert_jerk_rms = float(np.sqrt(np.mean(jerk_z ** 2)))

    # 7. Horizontal Accel Magnitude Mean: mu(a_h) = (1/N) * sum(sqrt(ax^2 + ay^2))
    ah = np.sqrt(ax ** 2 + ay ** 2)
    ah_mean = float(np.mean(ah))

    # 8. Horizontal Accel Variance: sigma^2(a_h)
    ah_var = float(np.var(ah))

    # 9. Roll Angular Velocity RMS: RMS(gx)
    roll_rate_rms = float(np.sqrt(np.mean(gx ** 2)))

    # 10. Pitch Angular Velocity RMS: RMS(gy)
    pitch_rate_rms = float(np.sqrt(np.mean(gy ** 2)))

    # 11. Total Acceleration Energy (Sample-Normalized): (1/N) * sum(ax^2 + ay^2 + a~_z^2)
    total_accel_energy = float(np.mean(ax ** 2 + ay ** 2 + tilde_az ** 2))

    # Frequency Domain Preprocessing: Hanning window, rfft, discard DC bin (f = 0 Hz)
    hanning_win = np.hanning(N)
    windowed_signal = tilde_az * hanning_win
    fft_coeffs = np.fft.rfft(windowed_signal, n=N)
    freqs = np.fft.rfftfreq(N, d=dt)

    # Discard DC bin
    ac_freqs = freqs[1:]
    ac_magnitudes = np.abs(fft_coeffs[1:])
    ac_powers = ac_magnitudes ** 2

    # 12. Dominant FFT Frequency in Dynamic Vertical Acceleration (f_dom)
    if len(ac_magnitudes) > 0 and np.max(ac_magnitudes) > 0.0:
        dom_idx = int(np.argmax(ac_magnitudes))
        f_dom = float(ac_freqs[dom_idx])
    else:
        f_dom = 0.0

    # 13. Spectral Energy in Low-Frequency Band (1 - 5 Hz): suspension pitch/bounce
    low_band_mask = (ac_freqs >= 1.0) & (ac_freqs <= 5.0)
    e_low_band = float(np.sum(ac_powers[low_band_mask])) if np.any(low_band_mask) else 0.0

    # 14. Spectral Energy in High-Frequency Band (5 - 20 Hz): pavement impact
    high_band_mask = (ac_freqs > 5.0) & (ac_freqs <= 20.0)
    e_high_band = float(np.sum(ac_powers[high_band_mask])) if np.any(high_band_mask) else 0.0

    # 15. Spectral Energy Ratio: E_{5-20Hz} / (E_{1-5Hz} + eps)
    spectral_energy_ratio = float(e_high_band / (e_low_band + eps))

    # 16. Zero-Crossing Rate of dynamic vertical jerk: fraction of adjacent jerk pairs that change sign
    if len(jerk_z) > 1:
        jerk_signs = np.sign(jerk_z)
        # Replace 0 signs with previous or +1 to avoid zero boundary artifacts
        jerk_signs[jerk_signs == 0] = 1.0
        sign_changes = np.sum(jerk_signs[:-1] != jerk_signs[1:])
        jerk_zcr = float(sign_changes / (len(jerk_z) - 1))
    else:
        jerk_zcr = 0.0

    return {
        "dyn_vert_rms": dyn_vert_rms,
        "dyn_vert_var": dyn_vert_var,
        "peak_to_peak_amp": peak_to_peak_amp,
        "crest_factor": crest_factor,
        "mad_tilde_az": mad_tilde_az,
        "dyn_vert_jerk_rms": dyn_vert_jerk_rms,
        "ah_mean": ah_mean,
        "ah_var": ah_var,
        "roll_rate_rms": roll_rate_rms,
        "pitch_rate_rms": pitch_rate_rms,
        "total_accel_energy": total_accel_energy,
        "f_dom": f_dom,
        "e_low_band": e_low_band,
        "e_high_band": e_high_band,
        "spectral_energy_ratio": spectral_energy_ratio,
        "jerk_zcr": jerk_zcr,
        # Additional metadata for convenience
        "mu_az": mu_az,
        "max_abs_tilde_az": max_abs_tilde_az
    }

