"""Routes for people, PINs and who's playing."""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from pydantic.alias_generators import to_camel

from .. import db, profiles
from ..sessions import COOKIE, Conn, CurrentProfile, current_profile, require_parent

router = APIRouter(prefix="/api")

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=30)]
Avatar = Annotated[str, StringConstraints(pattern=r"^[a-z-]{1,20}$")]
Pin = Annotated[str, StringConstraints(pattern=r"^[0-9]{4,8}$")]


class Model(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel, populate_by_name=True, extra="forbid", from_attributes=True
    )


class ProfileOut(Model):
    id: str
    name: str
    avatar: str
    is_parent: bool
    left_handed: bool
    daily_goal_min: int
    has_pin: bool


class NewProfile(Model):
    name: Name
    avatar: Avatar
    pin: Pin | None = None


class ProfileChanges(Model):
    # The defaults only mark a field as left out; null itself is refused.
    name: Name = ""
    avatar: Avatar = ""
    left_handed: bool = False
    daily_goal_min: Annotated[int, Field(ge=5, le=120)] = 15


class PinChange(Model):
    pin: Pin | None


class SignIn(Model):
    profile_id: str
    pin: str | None = None


def _own_or_parent(me: profiles.Profile, id: str) -> None:
    if me.id != id and not me.is_parent:
        raise HTTPException(403, "Ask a parent to do this.")


@router.get("/profiles", response_model=list[ProfileOut])
def list_profiles(conn: Conn):
    return profiles.list_all(conn)


@router.post("/profiles", response_model=ProfileOut, status_code=201)
def add_profile(new: NewProfile, request: Request, conn: Conn):
    with db.transaction(conn):
        first = not profiles.list_all(conn)
        if not first:
            require_parent(current_profile(request, conn))
        person = profiles.create(conn, new.name, new.avatar, is_parent=first)
        if new.pin is not None:
            profiles.set_pin(conn, person.id, new.pin)
        return profiles.get(conn, person.id)


@router.patch("/profiles/{id}", response_model=ProfileOut)
def change_profile(id: str, changes: ProfileChanges, conn: Conn, me: CurrentProfile):
    _own_or_parent(me, id)
    return profiles.update(conn, id, **changes.model_dump(exclude_unset=True))


@router.put("/profiles/{id}/pin", response_model=ProfileOut)
def change_pin(id: str, change: PinChange, conn: Conn, me: CurrentProfile):
    _own_or_parent(me, id)
    profiles.set_pin(conn, id, change.pin)
    return profiles.get(conn, id)


@router.delete("/profiles/{id}", status_code=204)
def remove_profile(id: str, conn: Conn, me: CurrentProfile):
    require_parent(me)
    profiles.delete(conn, id)


@router.post("/session", response_model=ProfileOut)
def sign_in(who: SignIn, request: Request, response: Response, conn: Conn):
    sessions = request.app.state.sessions
    person = profiles.get(conn, who.profile_id)
    if sessions.must_wait(person.id):
        raise HTTPException(429, "Too many tries. Wait 30 seconds, then try again.")
    right = profiles.check_pin(conn, person.id, who.pin)
    sessions.pin_result(person.id, right)
    if not right:
        raise HTTPException(401, "That PIN isn't right. Try again.")
    sessions.end(request.cookies.get(COOKIE))
    response.set_cookie(COOKIE, sessions.start(person.id), httponly=True, samesite="strict")
    return person


@router.get("/session", response_model=ProfileOut)
def who_is_playing(me: CurrentProfile):
    return me


@router.delete("/session", status_code=204)
def switch_person(request: Request, response: Response):
    request.app.state.sessions.end(request.cookies.get(COOKIE))
    response.delete_cookie(COOKIE)
