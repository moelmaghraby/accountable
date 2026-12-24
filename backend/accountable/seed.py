"""Sample data (SEED-1 to SEED-5) and the `python -m accountable.seed` command.

Everything is built from the hand-written lists below with a fixed random seed, and
every date is an offset from clock.today(), so the data is the same each time for a
given day and never looks stale. Names are made up.
"""

import argparse
import random
import sys
from datetime import date, datetime, time, timedelta
from pathlib import Path

from sqlalchemy import (
    Connection,
    Executable,
    String,
    delete,
    func,
    insert,
    literal,
    select,
    update,
)
from sqlalchemy.engine import URL, make_url

from accountable import clock, db, rules, settings
from accountable.db import RECORD_TABLES, activities, contacts, deals, organizations

SEED = 20261202

# The database npm run dev:local uses (RUN-5).
LOCAL_DATABASE = Path("data") / "accountable.db"
REPO_ROOT = Path(__file__).resolve().parents[2]

ORGANIZATIONS = [
    ("Brightwater Analytics", "Software", "brightwater-analytics.com"),
    ("Halcyon Health Partners", "Healthcare", "halcyonhealth.example"),
    ("Ironbridge Fabrication", "Manufacturing", "ironbridgefab.com"),
    ("Larkspur Home Goods", "Retail", "larkspurhome.com"),
    ("Meridian Freight", "Logistics", "meridianfreight.example"),
    ("Copperleaf Capital", "Finance", "copperleafcapital.com"),
    ("Tallgrass Learning", "Education", "tallgrasslearning.org"),
    ("Redstone Builders", "Construction", "redstonebuilders.example"),
    ("Bluefin Software Labs", "Software", "bluefinlabs.io"),
    ("Pinecrest Medical Supply", "Healthcare", "pinecrestmedical.com"),
    ("Silverline Logistics", "Logistics", "silverline-logistics.com"),
    ("Oakhaven Outfitters", "Retail", None),
]

ORG_NOTES = [
    "Prefers a quarterly business review.",
    "Procurement runs through a central team.",
    "Busy season is September to November.",
    None,
    None,
]

# For the large set, organizations are built from these.
NAME_PARTS = [
    "Amber",
    "Birchwood",
    "Cedar",
    "Driftwood",
    "Ember",
    "Fernhill",
    "Granite",
    "Harbor",
    "Indigo",
    "Juniper",
    "Kestrel",
    "Lumen",
    "Maplewood",
    "Nimbus",
    "Orchard",
    "Quarry",
    "Ridgeway",
    "Sable",
    "Thistle",
    "Upland",
    "Valemont",
    "Willow",
    "Yarrow",
    "Zephyr",
    "Ashford",
    "Bramble",
    "Clearwater",
    "Dunmore",
    "Eastgate",
    "Foxglove",
    "Glenrock",
    "Hollow Oak",
    "Ivywood",
    "Kingsley",
    "Lowell",
    "Moorland",
    "Northfield",
    "Old Mill",
]
INDUSTRY_SUFFIXES = {
    "Software": "Systems",
    "Healthcare": "Health",
    "Manufacturing": "Works",
    "Retail": "Market",
    "Logistics": "Freight",
    "Finance": "Finance",
    "Education": "Academy",
    "Construction": "Construction",
}

FIRST_NAMES = [
    "Maria",
    "James",
    "Priya",
    "Daniel",
    "Aisha",
    "Thomas",
    "Chen",
    "Olivia",
    "Marcus",
    "Sofia",
    "Ethan",
    "Hannah",
    "Samuel",
    "Leila",
    "Owen",
    "Grace",
    "Rafael",
    "Nora",
    "Isaac",
    "Mei",
    "Jonah",
    "Clara",
    "Victor",
    "Amara",
    "Lucas",
    "Ruth",
    "Andre",
    "Freya",
    "Kofi",
    "Elena",
    "Henry",
    "Yara",
    "Felix",
    "Ingrid",
    "Diego",
    "Tessa",
    "Omar",
    "Lena",
    "Caleb",
    "Naomi",
]
LAST_NAMES = [
    "Lopez",
    "Whitaker",
    "Shah",
    "Okafor",
    "Brennan",
    "Kowalski",
    "Nakamura",
    "Fischer",
    "Delgado",
    "Murray",
    "Haddad",
    "Lindqvist",
    "Ferreira",
    "Osei",
    "Callahan",
    "Varga",
    "Moreau",
    "Petrov",
    "Abbott",
    "Sato",
    "Reyes",
    "Gallagher",
    "Novak",
    "Mensah",
    "Holloway",
    "Ricci",
    "Kaur",
    "Bianchi",
    "Duarte",
    "Eriksen",
    "Hughes",
    "Ito",
    "Jansen",
    "Keane",
    "Larsen",
    "Mahler",
    "Nyberg",
    "Quinn",
    "Rowe",
    "Stein",
]
JOB_TITLES = [
    "Head of Operations",
    "Procurement Manager",
    "IT Director",
    "Finance Director",
    "Operations Manager",
    "Chief Executive",
    "Office Manager",
    "Purchasing Lead",
    "Facilities Manager",
    "VP of Sales",
    "Supply Chain Manager",
    "Practice Manager",
    "Store Manager",
    "Logistics Coordinator",
    "Chief Financial Officer",
    "Training Lead",
]
DEAL_THINGS = [
    "annual license renewal",
    "fleet tracking rollout",
    "warehouse scanners",
    "support contract",
    "onboarding package",
    "analytics upgrade",
    "new site fit-out",
    "staff training program",
    "payroll integration",
    "inventory system",
    "customer portal",
    "security review",
    "maintenance plan",
    "expansion phase 2",
    "data migration",
    "pilot project",
    "hardware refresh",
    "consulting retainer",
    "reporting dashboard",
    "cloud backup plan",
]
DESCRIPTIONS = {
    "call": [
        "Intro call to understand their needs",
        "Called to go through the proposal",
        "Discussed pricing and timeline",
        "Checked in on the trial",
        "Call about contract terms",
        "Follow-up call after the demo",
        "Walked through the rollout plan",
        "Quick call to confirm next steps",
    ],
    "email": [
        "Sent the proposal",
        "Emailed pricing options",
        "Shared two case studies",
        "Sent the contract for review",
        "Emailed a summary of our call",
        "Sent the onboarding checklist",
        "Answered questions about support hours",
        "Sent a revised quote",
    ],
    "note": [
        "Prefers email over phone",
        "Budget approved for next quarter",
        "Decision expected after their board meeting",
        "Asked for references from similar customers",
        "A competitor is also pitching",
        "Needs sign-off from finance",
        "Interested in a multi-year deal",
        "Met at the regional trade show",
    ],
}
KINDS = ("call", "email", "note")
OPEN_COUNTS = {"new": 6, "qualified": 6, "proposal": 5, "negotiation": 5}


def _at(day: date, hour: int, minute: int = 0) -> datetime:
    return datetime.combine(day, time(hour, minute))


def _phone(rng: random.Random) -> str:
    return f"+1 {rng.randint(201, 989)} {rng.randint(200, 999)} {rng.randint(1000, 9999)}"


def _email(name: str, website: str | None, rng: random.Random) -> str | None:
    if website is None or rng.random() < 0.1:
        return None
    first, last = name.lower().split(" ", 1)
    domain = website.split("/")[0]
    return f"{first}.{last.replace(' ', '')}@{domain}"


class Builder:
    """Collects rows, then inserts them in bulk."""

    def __init__(self, today: date):
        self.today = today
        self.rng = random.Random(SEED)
        self.orgs: list[dict] = []
        self.contacts: list[dict] = []
        self.deals: list[dict] = []
        self.activities: list[dict] = []
        self.deal_names: set[str] = set()

    # --- records ---

    def add_org(self, name: str, industry: str, website: str | None) -> dict:
        created = _at(self.today - timedelta(days=self.rng.randint(200, 400)), 9)
        org = {
            "id": len(self.orgs) + 1,
            "name": name,
            "industry": industry,
            "website": website,
            "notes": self.rng.choice(ORG_NOTES),
            "created_at": created,
            "updated_at": created,
        }
        self.orgs.append(org)
        return org

    def add_contact(self, name: str, org: dict | None, status: str) -> dict:
        created = _at(self.today - timedelta(days=self.rng.randint(120, 380)), 10)
        contact = {
            "id": len(self.contacts) + 1,
            "name": name,
            "email": _email(name, org["website"] if org else None, self.rng),
            "phone": _phone(self.rng) if self.rng.random() < 0.8 else None,
            "job_title": self.rng.choice(JOB_TITLES),
            "organization_id": org["id"] if org else None,
            "status": status,
            "created_at": created,
            "updated_at": created,
        }
        self.contacts.append(contact)
        return contact

    def add_deal(
        self, contact: dict, stage: str, value_cents: int, close_date: date | None
    ) -> dict:
        org = self.orgs[contact["organization_id"] - 1] if contact["organization_id"] else None
        short = org["name"].split(" ")[0] if org else contact["name"].split(" ")[1]
        created = _at(self.today - timedelta(days=self.rng.randint(30, 400)), 11)
        name = f"{short} {self.rng.choice(DEAL_THINGS)}"
        for _ in range(20):  # keep names distinct where the lists allow it
            if name not in self.deal_names:
                break
            name = f"{short} {self.rng.choice(DEAL_THINGS)}"
        self.deal_names.add(name)
        deal = {
            "id": len(self.deals) + 1,
            "name": name,
            "organization_id": contact["organization_id"],
            "main_contact_id": contact["id"],
            "stage": stage,
            "value_cents": value_cents,
            "probability": rules.usual_probability(stage),
            "close_date": close_date,
            "closed_at": close_date if stage in rules.CLOSED_STAGES else None,
            "board_position": 0,
            "created_at": created,
            "updated_at": created,
        }
        if deal["closed_at"] is not None:
            deal["created_at"] = min(
                deal["created_at"], _at(deal["closed_at"] - timedelta(days=30), 11)
            )
        self.deals.append(deal)
        return deal

    def add_activity(
        self,
        kind: str,
        description: str,
        occurred_at: datetime,
        *,
        contact=None,
        deal=None,
        follow_up_date: date | None = None,
        done: bool = False,
    ) -> dict:
        activity = {
            "kind": kind,
            "contact_id": contact["id"] if contact else None,
            "deal_id": deal["id"] if deal else None,
            "description": description,
            "occurred_at": occurred_at,
            "follow_up_date": follow_up_date,
            "follow_up_done": done,
            "created_at": occurred_at,
            "updated_at": occurred_at,
        }
        self.activities.append(activity)
        return activity

    def user_activity(self, occurred_at: datetime, **kwargs) -> dict:
        kind = self.rng.choice(KINDS)
        return self.add_activity(kind, self.rng.choice(DESCRIPTIONS[kind]), occurred_at, **kwargs)

    # --- history ---

    def stage_history(self, deal: dict) -> None:
        """The last stage move of a deal past New."""
        stage = deal["stage"]
        if stage == "new":
            return
        if stage == "won":
            previous = "negotiation"
        elif stage == "lost":
            previous = self.rng.choice(rules.OPEN_STAGES[1:])
        else:
            previous = rules.OPEN_STAGES[rules.OPEN_STAGES.index(stage) - 1]
        if deal["closed_at"] is not None:
            moved = self._closing_time(deal["closed_at"])
        else:
            moved = _at(
                self.today - timedelta(days=self.rng.randint(1, 30)), self.rng.randint(9, 16)
            )
        description = f"Moved from {rules.STAGE_LABELS[previous]} to {rules.STAGE_LABELS[stage]}"
        self.add_activity("stage_change", description, moved, deal=deal)

    def _closing_time(self, day: date) -> datetime:
        # Today's events are early, so they're never in the future.
        return _at(day, 0, 5) if day >= self.today else _at(day, 15, 30)

    def board_positions(self) -> None:
        """Open columns by close date (undated last); Won and Lost newest first."""
        for stage in rules.STAGES:
            column = [d for d in self.deals if d["stage"] == stage]
            if stage in rules.CLOSED_STAGES:
                column.sort(key=lambda d: (d["closed_at"], d["id"]), reverse=True)
            else:
                column.sort(
                    key=lambda d: (d["close_date"] is None, d["close_date"] or date.max, d["id"])
                )
            for position, deal in enumerate(column):
                deal["board_position"] = position

    def insert(self, conn: Connection) -> None:
        conn.execute(insert(organizations), self.orgs)
        conn.execute(insert(contacts), self.contacts)
        conn.execute(insert(deals), self.deals)
        if self.activities:
            conn.execute(insert(activities), self.activities)


def _won_dates(today: date, rng: random.Random, count: int) -> list[date]:
    """One deal won in each of the last 12 months, the rest in this month and last."""
    months = rules.month_starts(today)
    dates = []
    for index in range(count):
        month = months[-1 - index] if index < 12 else months[-1 - (index % 2)]
        if month.month == today.month and month.year == today.year:
            day = 1 + rng.randrange(max(today.day - 1, 1))  # before today, or today on the 1st
        else:
            day = 1 + rng.randrange(28)
        dates.append(month.replace(day=day))
    return dates


# Close-date offsets in days for the three late open deals, keyed by (stage, index in stage).
LATE_OFFSETS = {("qualified", 0): -12, ("proposal", 1): -5, ("negotiation", 2): -20}

# Follow-ups on open deals as (days from today, done): 5 due in the next 7 days,
# 3 overdue, 5 done, 2 later on.
FOLLOW_UP_PLAN = [
    (0, False),
    (1, False),
    (2, False),
    (4, False),
    (6, False),
    (-1, False),
    (-3, False),
    (-6, False),
    (-9, True),
    (-4, True),
    (-2, True),
    (1, True),
    (3, True),
    (12, False),
    (20, False),
]


def _deal_value(rng: random.Random) -> int:
    return rng.randrange(20, 160) * 500_00 // 2  # $5,000 to $40,000 in $250 steps


def _past_time(b: Builder, days_low: int, days_high: int) -> datetime:
    return _at(
        b.today - timedelta(days=b.rng.randint(days_low, days_high)),
        b.rng.randint(8, 17),
        b.rng.choice((0, 15, 30, 45)),
    )


def _add_standard_contacts(b: Builder) -> None:
    """40 contacts: 12 customers, 12 qualified, 16 leads, spread over the organizations."""
    statuses = ["customer"] * 12 + ["qualified"] * 12 + ["lead"] * 16
    for index, status in enumerate(statuses):
        name = f"{FIRST_NAMES[index]} {LAST_NAMES[(index * 7) % len(LAST_NAMES)]}"
        org = b.orgs[index % len(b.orgs)] if index < 38 else None  # two with no organization
        b.add_contact(name, org, status)


def _open_close_date(b: Builder, stage: str, index: int) -> date | None:
    offset = LATE_OFFSETS.get((stage, index))
    if offset is None:
        offset = b.rng.randint(5, 120)
    if stage == "new" and index >= 4:
        return None  # early deals without a date yet
    return b.today + timedelta(days=offset)


def _add_open_deals(b: Builder, open_contacts: list[dict]) -> None:
    """22 open deals. Three are late, in three stages."""
    contact_index = 0
    for stage, count in OPEN_COUNTS.items():
        for index in range(count):
            contact = open_contacts[contact_index % len(open_contacts)]
            contact_index += 1
            close = _open_close_date(b, stage, index)
            b.add_deal(contact, stage, _deal_value(b.rng), close)


def _add_won_deals(b: Builder, customers: list[dict]) -> None:
    """13 won deals, each with a customer as main contact."""
    for index, closed in enumerate(_won_dates(b.today, b.rng, 13)):
        b.add_deal(customers[index % len(customers)], "won", _deal_value(b.rng), closed)


def _add_lost_deals(b: Builder, qualified: list[dict]) -> None:
    """5 lost deals, two in the last 90 days."""
    for index, days_ago in enumerate((12, 50, 130, 220, 310)):
        contact = qualified[(index * 2 + 1) % len(qualified)]
        b.add_deal(contact, "lost", _deal_value(b.rng), b.today - timedelta(days=days_ago))


def _add_status_changes(b: Builder, customers: list[dict]) -> None:
    """A status change for each customer made by a deal won in the window."""
    window_start, _ = rules.month_window(b.today)
    for customer in customers:
        won = [
            d
            for d in b.deals
            if d["main_contact_id"] == customer["id"]
            and d["stage"] == "won"
            and d["closed_at"] >= window_start
        ]
        if won:
            first = min(won, key=lambda d: d["closed_at"])
            when = b._closing_time(first["closed_at"]) + timedelta(seconds=1)
            b.add_activity(
                "status_change", "Status changed from Qualified to Customer", when, contact=customer
            )


def _deal_activity_time(b: Builder, deal: dict) -> datetime:
    if deal["closed_at"] is None:
        return _past_time(b, 1, 30)
    return _at(deal["closed_at"] - timedelta(days=b.rng.randint(2, 20)), b.rng.randint(9, 16))


def _add_user_activities(b: Builder) -> list[dict]:
    """74 user activities: one on every contact, a few more, and 30 on deals.

    Returns the ones on deals, open deals first.
    """
    for contact in b.contacts:
        b.user_activity(_past_time(b, 1, 60), contact=contact)
    for contact in b.rng.sample(b.contacts, 4):
        b.user_activity(_past_time(b, 1, 20), contact=contact)
    open_deals = [d for d in b.deals if d["stage"] in rules.OPEN_STAGES]
    closed_deals = [d for d in b.deals if d["stage"] in rules.CLOSED_STAGES]
    deal_targets = open_deals + b.rng.sample(closed_deals, 8)
    return [b.user_activity(_deal_activity_time(b, deal), deal=deal) for deal in deal_targets]


def _add_follow_ups(b: Builder, deal_activities: list[dict]) -> None:
    for activity, (offset, done) in zip(deal_activities, FOLLOW_UP_PLAN, strict=False):
        due = b.today + timedelta(days=offset)
        activity["follow_up_date"] = due
        activity["follow_up_done"] = done
        occurred = _at(
            min(due, b.today) - timedelta(days=b.rng.randint(3, 8)), b.rng.randint(9, 16)
        )
        activity.update(occurred_at=occurred, created_at=occurred, updated_at=occurred)


def build_standard(today: date) -> Builder:
    b = Builder(today)
    for name, industry, website in ORGANIZATIONS:
        b.add_org(name, industry, website)
    _add_standard_contacts(b)
    customers = [c for c in b.contacts if c["status"] == "customer"]
    qualified = [c for c in b.contacts if c["status"] == "qualified"]
    leads = [c for c in b.contacts if c["status"] == "lead" and c["organization_id"]]

    _add_open_deals(b, qualified + leads[:6] + customers[:4])
    _add_won_deals(b, customers)
    _add_lost_deals(b, qualified)
    b.board_positions()

    for deal in b.deals:
        b.stage_history(deal)  # the last stage move of each deal past New
    _add_status_changes(b, customers)
    _add_follow_ups(b, _add_user_activities(b))
    return b


def build_large(today: date) -> Builder:
    """About 50 organizations, 400 contacts, 1,000 deals and 5,000 activities (SEED-5)."""
    b = Builder(today)
    rng = b.rng
    for name, industry, website in ORGANIZATIONS:
        b.add_org(name, industry, website)
    industries = list(INDUSTRY_SUFFIXES)
    for index, part in enumerate(NAME_PARTS):
        industry = industries[index % len(industries)]
        name = f"{part} {INDUSTRY_SUFFIXES[industry]}"
        b.add_org(
            name,
            industry,
            f"{part.lower().replace(' ', '')}{INDUSTRY_SUFFIXES[industry].lower()}.example",
        )

    for index in range(400):
        first = FIRST_NAMES[index % len(FIRST_NAMES)]
        last = LAST_NAMES[(index // len(FIRST_NAMES) + index * 3) % len(LAST_NAMES)]
        status = (
            ("lead", "lead", "qualified", "qualified", "customer")[index % 5]
            if index % 7
            else "customer"
        )
        b.add_contact(f"{first} {last}", b.orgs[index % len(b.orgs)], status)
    customers = [c for c in b.contacts if c["status"] == "customer"]
    others = [c for c in b.contacts if c["status"] != "customer"]

    for index in range(1000):
        roll = index % 10
        if roll < 6:
            stage = rules.OPEN_STAGES[index % 4]
            contact = rng.choice(b.contacts)
            close = today + timedelta(days=rng.randint(-15, 150))
        elif roll < 9:
            stage = "won"
            contact = rng.choice(customers)
            close = today - timedelta(days=rng.randint(1, 364))
        else:
            stage = "lost"
            contact = rng.choice(others)
            close = today - timedelta(days=rng.randint(1, 364))
        b.add_deal(contact, stage, rng.randrange(4, 400) * 250_00, close)
    b.board_positions()

    for deal in b.deals:
        b.stage_history(deal)
    while len(b.activities) < 5000:
        when = _at(
            today - timedelta(days=rng.randint(1, 365)), rng.randint(8, 17), rng.choice((0, 30))
        )
        if rng.random() < 0.5:
            activity = b.user_activity(when, contact=rng.choice(b.contacts))
        else:
            activity = b.user_activity(when, deal=rng.choice(b.deals))
        if rng.random() < 0.06:
            activity["follow_up_date"] = today + timedelta(days=rng.randint(-10, 20))
            activity["follow_up_done"] = rng.random() < 0.4
    return b


def id_sequence_resets(dialect_name: str) -> list[Executable]:
    """The sample data sets its own ids, so Postgres's id sequences have to be moved past
    the highest one, or the next record added would get an id that's taken. SQLite works
    out the next id from the table itself."""
    if dialect_name != "postgresql":
        return []
    return [
        select(
            func.setval(
                # Table and column names are quoted_name, whose type literal() can't infer.
                func.pg_get_serial_sequence(literal(table.name, String), literal("id", String)),
                func.coalesce(func.max(table.c.id), 0) + 1,
                False,
            )
        )
        for table in RECORD_TABLES
    ]


def load(conn: Connection, large: bool = False) -> Builder:
    """Insert the sample data into empty tables. No one is recorded as adding it (WHO-2)."""
    today = clock.today()
    builder = build_large(today) if large else build_standard(today)
    builder.insert(conn)
    for statement in id_sequence_resets(conn.dialect.name):
        conn.execute(statement)
    return builder


def reset(conn: Connection, large: bool = False) -> Builder:
    """Delete every record and load the sample data, in the caller's one transaction.
    The people are kept (decision 20)."""
    # Unlink first, so the deletes don't depend on the order of the cascades.
    conn.execute(update(deals).values(main_contact_id=None, organization_id=None))
    for table in (activities, deals, contacts, organizations):
        conn.execute(delete(table))
    return load(conn, large)


def question(url: URL, local: bool) -> str:
    """Names the database being reset: its file, or its host, never its password (SEED-4)."""
    if local:
        where = LOCAL_DATABASE.as_posix()
    elif url.get_backend_name() == "sqlite":
        where = url.database
    else:
        where = f"the shared database at {url.host}, for everyone on the team,"
    return f"This deletes all the data in {where} and loads the sample data. Type yes to continue. "


def _confirmed(prompt: str) -> bool:
    try:
        answer = input(prompt)
    except EOFError:
        answer = ""
    return answer.strip().lower() == "yes"


def _parse(argv: list[str] | None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        prog="npm run seed", description="Reset Accountable to the sample data."
    )
    parser.add_argument("--yes", action="store_true", help="skip the question")
    parser.add_argument(
        "--large", action="store_true", help="load the large data set for speed checks"
    )
    parser.add_argument(
        "--local",
        action="store_true",
        help=f"reset {LOCAL_DATABASE.as_posix()}, the database npm run dev:local uses",
    )
    return parser.parse_args(argv)


def _database_url(local: bool) -> URL:
    if local:
        return make_url(f"sqlite:///{REPO_ROOT / LOCAL_DATABASE}")
    return settings.database_url()


def main(argv: list[str] | None = None) -> int:
    args = _parse(argv)
    try:
        url = _database_url(args.local)
    except settings.SettingsError as error:
        print(error, file=sys.stderr)
        return 1

    if not args.yes and not _confirmed(question(url, args.local)):
        print("Nothing was changed.")
        return 0

    with db.engine_for(url).begin() as conn:
        db.migrate(conn)
        builder = reset(conn, large=args.large)
    print(
        f"Loaded the {'large' if args.large else 'standard'} sample data: "
        f"{len(builder.orgs)} organizations, {len(builder.contacts)} contacts, "
        f"{len(builder.deals)} deals and {len(builder.activities)} activities."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
