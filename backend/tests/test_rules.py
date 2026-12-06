"""The pure business rules in rules.py (RULE-1, RULE-7, RULE-9, RULE-13)."""

from datetime import date, timedelta

import pytest

from accountable import rules

TODAY = date(2026, 12, 2)


@pytest.mark.parametrize(
    ("stage", "probability"),
    [
        ("new", 10),
        ("qualified", 25),
        ("proposal", 50),
        ("negotiation", 75),
        ("won", 100),
        ("lost", 0),
    ],
)
def test_usual_probability(stage, probability):
    assert rules.usual_probability(stage) == probability


@pytest.mark.parametrize(
    ("stage", "close_date", "late"),
    [
        ("proposal", TODAY - timedelta(days=1), True),
        ("new", TODAY - timedelta(days=30), True),
        ("proposal", TODAY, False),
        ("proposal", TODAY + timedelta(days=1), False),
        ("won", TODAY - timedelta(days=10), False),
        ("lost", TODAY - timedelta(days=10), False),
        ("negotiation", None, False),
    ],
)
def test_is_late(stage, close_date, late):
    assert rules.is_late(stage, close_date, TODAY) is late


@pytest.mark.parametrize(
    ("follow_up_date", "done", "bucket"),
    [
        (TODAY - timedelta(days=1), False, "overdue"),
        (TODAY - timedelta(days=40), False, "overdue"),
        (TODAY, False, "upcoming"),
        (TODAY + timedelta(days=7), False, "upcoming"),
        (TODAY + timedelta(days=8), False, None),
        (TODAY - timedelta(days=1), True, None),
        (TODAY + timedelta(days=2), True, None),
        (None, False, None),
    ],
)
def test_follow_up_bucket(follow_up_date, done, bucket):
    assert rules.follow_up_bucket(follow_up_date, done, TODAY) == bucket


# The same table is in frontend/src/lib/rules.test.ts, so both sides round alike.
EXPECTED_EXAMPLES = [
    ([], 0),
    ([(100, 50)], 50),
    ([(1, 50)], 1),
    ([(1, 49)], 0),
    ([(333, 33), (333, 33)], 220),
    ([(12345, 10)], 1235),
    ([(1250000, 25), (500000, 75)], 687500),
    ([(999, 75), (1001, 25)], 1000),
]


@pytest.mark.parametrize(("deals", "expected"), EXPECTED_EXAMPLES)
def test_expected_cents(deals, expected):
    assert rules.expected_cents(deals) == expected
    total = sum(v * p for v, p in deals)
    assert rules.expected_from_sum(total) == expected


def test_month_window_december():
    start, end = rules.month_window(date(2026, 12, 2))
    assert start == date(2026, 1, 1)
    assert end == date(2026, 12, 2)
    months = rules.month_starts(date(2026, 12, 2))
    assert months[0] == date(2026, 1, 1)
    assert months[-1] == date(2026, 12, 1)
    assert len(months) == 12


def test_month_window_march():
    start, end = rules.month_window(date(2027, 3, 15))
    assert start == date(2026, 4, 1)
    assert end == date(2027, 3, 15)
    months = rules.month_starts(date(2027, 3, 15))
    assert [m.month for m in months] == [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3]


def test_board_window_includes_90_days():
    cutoff = rules.board_cutoff(TODAY)
    assert TODAY - timedelta(days=89) >= cutoff
    assert TODAY - timedelta(days=90) >= cutoff
    assert TODAY - timedelta(days=91) < cutoff
