"""The FastAPI app: routers under /api, startup, and error handling."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from accountable import db
from accountable.schemas import ValidationFailed, validation_errors


def prepare_database() -> None:
    """Create or update the tables. A brand-new database gets the sample data (SEED-1)."""
    path = db.db_path()
    is_new = not path.exists() or path.stat().st_size == 0
    db.migrate()
    if is_new:
        from accountable import seed

        with db.get_engine().begin() as conn:
            seed.load(conn)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    prepare_database()
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)


@app.exception_handler(RequestValidationError)
async def _request_validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(status_code=422, content={"errors": validation_errors(exc.errors())})


@app.exception_handler(ValidationFailed)
async def _validation_failed(_request: Request, exc: ValidationFailed) -> JSONResponse:
    return JSONResponse(status_code=422, content={"errors": exc.errors})


@app.get("/api/health")
def health() -> dict:
    return {"ok": True}


def _include_routers() -> None:
    from accountable.routers import activities, contacts, dashboard, deals, organizations

    for module in (organizations, contacts, deals, activities, dashboard):
        app.include_router(module.router, prefix="/api")


_include_routers()
