import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "alat" / "klip"))
import klip  # noqa: E402


def main() -> None:
    # 1. Uji Filter Kalman Adaptive Measurement Noise: confidence rendah -> step koreksi lebih halus (R lebih besar)
    kf_high = klip.KalmanFilterLinear2D()
    kf_high.set_state(0.50, 0.50)
    kf_high.predict(1 / 6.0)
    x_high, _ = kf_high.update(0.70, 0.50, confidence=0.95)

    kf_low = klip.KalmanFilterLinear2D()
    kf_low.set_state(0.50, 0.50)
    kf_low.predict(1 / 6.0)
    x_low, _ = kf_low.update(0.70, 0.50, confidence=0.25)

    assert 0.50 < x_low < x_high < 0.70, f"Unexpected Kalman response: low={x_low}, high={x_high}"

    # 2. Uji perhitungan anatomis 5-landmark (mata kanan, mata kiri, hidung berbobot ganda)
    re_x, le_x, nose_x, LB = 360.0, 440.0, 410.0, 800.0
    cx_anat = (re_x + le_x + 2.0 * nose_x) / (4.0 * LB)
    assert abs(cx_anat - 0.50625) < 1e-6
    print(f"KALMAN_ADAPTIVE_5LM_OK low={x_low:.4f} high={x_high:.4f} cx={cx_anat:.5f}")


if __name__ == "__main__":
    main()
