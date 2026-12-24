"""The signed-in person, for the menu (MENU-1)."""

from fastapi import APIRouter

from accountable.auth import CurrentPerson
from accountable.schemas import Me

router = APIRouter(tags=["me"])


@router.get("/me", response_model=Me)
def get_me(person: CurrentPerson) -> Me:
    return Me(id=person.id, name=person.name, email=person.email, initials=person.initials)
