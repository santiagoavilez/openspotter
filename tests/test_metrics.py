import numpy as np
import pytest

from openspotter.metrics import (
    angle_deg,
    ascent_slowdown_pct,
    depth_margin,
    torso_angle_deg,
    view_width_ratio,
)


def test_right_angle_at_knee():
    hip, knee, ankle = np.array([0.0, 0.0]), np.array([0.0, 100.0]), np.array([100.0, 100.0])
    assert angle_deg(hip, knee, ankle) == pytest.approx(90.0)


def test_straight_leg_is_180():
    assert angle_deg(np.array([0, 0]), np.array([0, 1]), np.array([0, 2])) == pytest.approx(180)


def test_torso_angle_against_vertical():
    hip = np.array([100.0, 500.0])
    assert torso_angle_deg(np.array([100.0, 300.0]), hip) == pytest.approx(0.0)
    assert torso_angle_deg(np.array([300.0, 300.0]), hip) == pytest.approx(45.0)
    assert torso_angle_deg(np.array([-100.0, 300.0]), hip) == pytest.approx(45.0)


def test_depth_margin_sign_and_scale():
    knee = np.array([0.0, 800.0])
    assert depth_margin(np.array([0.0, 840.0]), knee, 200.0) == pytest.approx(0.2)  # below
    assert depth_margin(np.array([0.0, 760.0]), knee, 200.0) == pytest.approx(-0.2)  # above


def test_ascent_slowdown():
    assert ascent_slowdown_pct(1.5, 1.0) == pytest.approx(50.0)
    assert ascent_slowdown_pct(1.0, 1.0) == 0.0


def test_view_width_ratio_is_zero_when_sides_overlap():
    sh, hip = np.array([100.0, 300.0]), np.array([100.0, 550.0])
    assert view_width_ratio(sh, sh, hip, hip) == pytest.approx(0.0)


def test_view_width_ratio_from_behind():
    l_sh, r_sh = np.array([0.0, 300.0]), np.array([200.0, 300.0])
    l_hip, r_hip = np.array([25.0, 550.0]), np.array([175.0, 550.0])
    assert view_width_ratio(l_sh, r_sh, l_hip, r_hip) == pytest.approx((200 + 150) / 2 / 250)
