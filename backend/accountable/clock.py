"""The one place the backend reads the date and time (spec decision 7).

Both use the computer's local time. Tests replace these functions to fix the date.
"""

from datetime import date, datetime


def today() -> date:
    return date.today()


def now() -> datetime:
    return datetime.now().replace(microsecond=0)
