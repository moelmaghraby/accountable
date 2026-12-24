"""Pydantic models for every request and response, and the validation messages.

The messages are the ones in docs/plan.md (Phase 3). The frontend's Zod schemas in
frontend/src/lib/validation.ts use the same words.
"""

import re
from collections.abc import Mapping, Sequence
from datetime import date, datetime
from typing import Annotated, Any

from pydantic import AfterValidator, BaseModel, BeforeValidator, PlainSerializer
from pydantic_core import PydanticCustomError

from accountable.db import STAGES, STATUSES, USER_KINDS

# --- Messages -------------------------------------------------------------------

ENTER_NAME = "Enter a name"
ENTER_EMAIL = "Enter an email address like name@company.com"
ENTER_WEBSITE = "Enter a web address like company.com"
ENTER_VALUE = "Enter a value of $0 or more"
ENTER_PROBABILITY = "Enter a probability from 0 to 100"
CHOOSE_STAGE = "Choose a stage"
CHOOSE_STATUS = "Choose a status"
ENTER_CLOSE_DATE = "Enter the close date"
ENTER_DESCRIPTION = "Enter a description"
ENTER_OCCURRED_AT = "Enter when it happened"
CHOOSE_KIND = "Choose a type"
ENTER_DATE = "Enter a date"
CHOOSE_ORGANIZATION = "Choose an organization from the list"
CHOOSE_CONTACT = "Choose a contact from the list"
CHOOSE_DEAL = "Choose a deal from the list"
CHOOSE_PARENT = "Choose a contact or a deal"
ENTER_POSITION = "Enter a position of 0 or more"


def too_long(limit: int) -> str:
    return f"Use {limit:,} characters or fewer"


# Messages for errors Pydantic raises itself (a missing field, a value of the wrong type).
FIELD_MESSAGES = {
    "name": ENTER_NAME,
    "email": ENTER_EMAIL,
    "website": ENTER_WEBSITE,
    "value_cents": ENTER_VALUE,
    "probability": ENTER_PROBABILITY,
    "stage": CHOOSE_STAGE,
    "status": CHOOSE_STATUS,
    "close_date": ENTER_DATE,
    "follow_up_date": ENTER_DATE,
    "description": ENTER_DESCRIPTION,
    "occurred_at": ENTER_OCCURRED_AT,
    "kind": CHOOSE_KIND,
    "organization_id": CHOOSE_ORGANIZATION,
    "main_contact_id": CHOOSE_CONTACT,
    "contact_id": CHOOSE_PARENT,
    "deal_id": CHOOSE_PARENT,
    "position": ENTER_POSITION,
}

# Something, @, something, a dot, something, with no spaces.
EMAIL_PATTERN = re.compile(r"[^\s@]+@[^\s@]+\.[^\s@]+", re.IGNORECASE)
# Optional http:// or https://, dotted labels, a top-level part of two letters or more, optional path.
WEBSITE_PATTERN = re.compile(
    r"(https?://)?([a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(/\S*)?", re.IGNORECASE
)


class ValidationFailed(Exception):
    """A rule the request broke, returned as 422 {"errors": {field: message}}."""

    def __init__(self, errors: dict[str, str]):
        super().__init__(errors)
        self.errors = errors


def validation_errors(errors: Sequence[Mapping[str, Any]]) -> dict[str, str]:
    """Turn Pydantic's errors into {field: message}, one message per field."""
    result: dict[str, str] = {}
    for error in errors:
        loc = [part for part in error.get("loc", ()) if part != "body"]
        field = str(loc[0]) if loc else "body"
        if field in result:
            continue
        if error.get("type") == "accountable":
            result[field] = error["msg"]
        else:
            result[field] = FIELD_MESSAGES.get(field, "Check this value")
    return result


# --- Validators -----------------------------------------------------------------


def _fail(message: str) -> PydanticCustomError:
    # Pydantic wants a literal template, so the message travels in the context.
    return PydanticCustomError("accountable", "{message}", {"message": message})


def required_text(limit: int, message: str = ENTER_NAME):
    def check(value: Any) -> str:
        if not isinstance(value, str) or not value.strip():
            raise _fail(message)
        value = value.strip()
        if len(value) > limit:
            raise _fail(too_long(limit))
        return value

    return BeforeValidator(check)


def optional_text(limit: int, pattern: re.Pattern | None = None, message: str = "Enter text"):
    def check(value: Any) -> str | None:
        if value is None:
            return None
        if not isinstance(value, str):
            raise _fail(message)
        value = value.strip()
        if not value:
            return None
        if len(value) > limit:
            raise _fail(too_long(limit))
        if pattern is not None and not pattern.fullmatch(value):
            raise _fail(message)
        return value

    return BeforeValidator(check)


def whole_number(
    message: str, minimum: int | None = None, maximum: int | None = None, allow_none: bool = False
):
    def check(value: Any) -> int | None:
        if value is None:
            if allow_none:
                return None
            raise _fail(message)
        if isinstance(value, bool):
            raise _fail(message)
        if isinstance(value, float):
            if not value.is_integer():
                raise _fail(message)
            value = int(value)
        if isinstance(value, str):
            try:
                value = int(value.strip())
            except ValueError:
                raise _fail(message) from None
        if not isinstance(value, int):
            raise _fail(message)
        if minimum is not None and value < minimum:
            raise _fail(message)
        if maximum is not None and value > maximum:
            raise _fail(message)
        return value

    return BeforeValidator(check)


def choice(options: tuple[str, ...], message: str):
    def check(value: Any) -> str:
        if value not in options:
            raise _fail(message)
        return value

    return BeforeValidator(check)


def _empty_to_none(value: Any) -> Any:
    if isinstance(value, str) and not value.strip():
        return None
    return value


def _required_datetime(value: Any) -> Any:
    if value is None or (isinstance(value, str) and not value.strip()):
        raise _fail(ENTER_OCCURRED_AT)
    return value


def _to_local_naive(value: datetime) -> datetime:
    """Date-times are stored as local time without an offset."""
    if value.tzinfo is not None:
        value = value.astimezone().replace(tzinfo=None)
    return value.replace(microsecond=0)


def _serialize_local(value: datetime) -> str:
    """Send date-times with the computer's local offset."""
    if value.tzinfo is None:
        value = value.astimezone()
    return value.isoformat(timespec="seconds")


Name = Annotated[str, required_text(200)]
NameUpdate = Annotated[str | None, required_text(200)]
OptionalDate = Annotated[date | None, BeforeValidator(_empty_to_none)]
LinkId = Annotated[int | None, whole_number(CHOOSE_ORGANIZATION, minimum=1, allow_none=True)]
ContactLinkId = Annotated[int | None, whole_number(CHOOSE_CONTACT, minimum=1, allow_none=True)]
Stage = Annotated[str, choice(STAGES, CHOOSE_STAGE)]
StageUpdate = Annotated[str | None, choice(STAGES, CHOOSE_STAGE)]
ValueCents = Annotated[int, whole_number(ENTER_VALUE, minimum=0)]
ValueCentsUpdate = Annotated[int | None, whole_number(ENTER_VALUE, minimum=0)]
Probability = Annotated[int | None, whole_number(ENTER_PROBABILITY, 0, 100, allow_none=True)]
ProbabilityUpdate = Annotated[int | None, whole_number(ENTER_PROBABILITY, 0, 100)]
Status = Annotated[str, choice(STATUSES, CHOOSE_STATUS)]
StatusUpdate = Annotated[str | None, choice(STATUSES, CHOOSE_STATUS)]
Kind = Annotated[str, choice(USER_KINDS, CHOOSE_KIND)]
KindUpdate = Annotated[str | None, choice(USER_KINDS, CHOOSE_KIND)]
Description = Annotated[str, required_text(5000, ENTER_DESCRIPTION)]
DescriptionUpdate = Annotated[str | None, required_text(5000, ENTER_DESCRIPTION)]
OccurredAt = Annotated[
    datetime | None, BeforeValidator(_required_datetime), AfterValidator(_to_local_naive)
]
Website = Annotated[str | None, optional_text(300, WEBSITE_PATTERN, ENTER_WEBSITE)]
Industry = Annotated[str | None, optional_text(100)]
Notes = Annotated[str | None, optional_text(5000)]
Email = Annotated[str | None, optional_text(254, EMAIL_PATTERN, ENTER_EMAIL)]
Phone = Annotated[str | None, optional_text(50)]
JobTitle = Annotated[str | None, optional_text(150)]
LocalDateTime = Annotated[datetime, PlainSerializer(_serialize_local, return_type=str)]


# --- Requests -------------------------------------------------------------------
# Update models have every field optional; only the fields sent are changed.


class OrganizationCreate(BaseModel):
    name: Name
    website: Website = None
    industry: Industry = None
    notes: Notes = None


class OrganizationUpdate(BaseModel):
    name: NameUpdate = None
    website: Website = None
    industry: Industry = None
    notes: Notes = None


class ContactCreate(BaseModel):
    name: Name
    email: Email = None
    phone: Phone = None
    job_title: JobTitle = None
    organization_id: LinkId = None
    status: Status = "lead"


class ContactUpdate(BaseModel):
    name: NameUpdate = None
    email: Email = None
    phone: Phone = None
    job_title: JobTitle = None
    organization_id: LinkId = None
    status: StatusUpdate = None


class DealCreate(BaseModel):
    name: Name
    organization_id: LinkId = None
    main_contact_id: ContactLinkId = None
    stage: Stage
    value_cents: ValueCents
    probability: Probability = None
    close_date: OptionalDate = None


class DealUpdate(BaseModel):
    name: NameUpdate = None
    organization_id: LinkId = None
    main_contact_id: ContactLinkId = None
    stage: StageUpdate = None
    value_cents: ValueCentsUpdate = None
    probability: ProbabilityUpdate = None
    close_date: OptionalDate = None


class MoveRequest(BaseModel):
    stage: Stage
    position: Annotated[int, whole_number(ENTER_POSITION, minimum=0)]


class ActivityCreate(BaseModel):
    kind: Kind
    contact_id: Annotated[int | None, whole_number(CHOOSE_CONTACT, minimum=1, allow_none=True)] = (
        None
    )
    deal_id: Annotated[int | None, whole_number(CHOOSE_DEAL, minimum=1, allow_none=True)] = None
    description: Description
    occurred_at: OccurredAt = None
    follow_up_date: OptionalDate = None
    follow_up_done: bool = False


class ActivityUpdate(BaseModel):
    kind: KindUpdate = None
    description: DescriptionUpdate = None
    occurred_at: OccurredAt = None
    follow_up_date: OptionalDate = None
    follow_up_done: bool | None = None


# --- Responses ------------------------------------------------------------------


class Ref(BaseModel):
    id: int
    name: str


class PersonRef(BaseModel):
    """Who added or changed a record: their Supabase user id and the name shown for them."""

    id: str
    name: str


class Me(BaseModel):
    """The person signed in, for GET /api/me."""

    id: str
    name: str
    email: str
    initials: str


class Organization(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    created_at: LocalDateTime
    updated_at: LocalDateTime
    created_by: PersonRef | None
    updated_by: PersonRef | None


class OrganizationListItem(Organization):
    contact_count: int
    open_deal_count: int
    open_value_cents: int


class ContactSummary(BaseModel):
    id: int
    name: str
    job_title: str | None
    status: str


class DealSummary(BaseModel):
    id: int
    name: str
    stage: str
    value_cents: int
    probability: int
    close_date: date | None
    is_late: bool


class OrganizationDetail(OrganizationListItem):
    won_value_cents: int
    contacts: list[ContactSummary]
    deals: list[DealSummary]


class Contact(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: str
    created_at: LocalDateTime
    updated_at: LocalDateTime
    created_by: PersonRef | None
    updated_by: PersonRef | None


class ContactDetail(Contact):
    organization: Ref | None
    deals: list[DealSummary]


class Deal(BaseModel):
    id: int
    name: str
    organization_id: int | None
    organization_name: str | None
    main_contact_id: int | None
    main_contact_name: str | None
    stage: str
    value_cents: int
    probability: int
    expected_cents: int
    close_date: date | None
    closed_at: date | None
    board_position: int
    is_late: bool
    created_at: LocalDateTime
    updated_at: LocalDateTime
    created_by: PersonRef | None
    updated_by: PersonRef | None


class Activity(BaseModel):
    id: int
    kind: str
    is_system: bool
    contact_id: int | None
    deal_id: int | None
    contact: Ref | None
    deal: Ref | None
    description: str
    occurred_at: LocalDateTime
    follow_up_date: date | None
    follow_up_done: bool
    created_at: LocalDateTime
    updated_at: LocalDateTime
    created_by: PersonRef | None
    updated_by: PersonRef | None


class Totals(BaseModel):
    count: int
    value_cents: int
    expected_cents: int


class ColumnTotals(Totals):
    stage: str


class PipelineColumn(ColumnTotals):
    cards: list[Deal]


class Pipeline(BaseModel):
    today: date
    totals: Totals
    columns: list[PipelineColumn]


class MoveResult(BaseModel):
    deal: Deal
    totals: Totals
    columns: list[ColumnTotals]


class OrganizationImpact(BaseModel):
    contacts: int
    deals: int


class ContactImpact(BaseModel):
    activities: int
    deals: int


class DealImpact(BaseModel):
    activities: int


class Headline(BaseModel):
    open_pipeline_cents: int
    open_deal_count: int
    expected_cents: int
    expected_share: float | None
    won_this_month_cents: int
    won_this_month_count: int
    won_last_month_cents: int
    win_rate: float | None
    won_count: int
    lost_count: int


class Month(BaseModel):
    month: date
    revenue_cents: int
    deals_won: int


class FunnelRow(BaseModel):
    stage: str
    value_cents: int
    share: float | None


class StageBlock(BaseModel):
    stage: str
    value_cents: int
    count: int
    share: float | None
    expected_cents: int


class FollowUps(BaseModel):
    overdue: list[Activity]
    upcoming: list[Activity]


class Dashboard(BaseModel):
    today: date
    headline: Headline
    months: list[Month]
    funnel: list[FunnelRow]
    pipeline_by_stage: list[StageBlock]
    recent_activity: list[Activity]
    follow_ups: FollowUps
