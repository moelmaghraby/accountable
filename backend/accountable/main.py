"""The FastAPI app: routers under /api behind the sign-in check, startup, error handling,
and the built frontend when there is one (RUN-6)."""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from accountable import db, settings
from accountable.auth import current_person
from accountable.schemas import ValidationFailed, validation_errors

FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
EVERY_METHOD = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings.check()
    db.prepare()
    yield


def _handle_errors(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def _request_validation_error(_request: Request, exc: RequestValidationError):
        return JSONResponse(status_code=422, content={"errors": validation_errors(exc.errors())})

    @app.exception_handler(ValidationFailed)
    async def _validation_failed(_request: Request, exc: ValidationFailed) -> JSONResponse:
        return JSONResponse(status_code=422, content={"errors": exc.errors})


def health() -> dict:
    return {"ok": True}


def api_not_found() -> None:
    raise HTTPException(status_code=404, detail="Not Found")


def _include_api(app: FastAPI) -> None:
    from accountable.routers import activities, contacts, dashboard, deals, me, organizations

    app.add_api_route("/api/health", health, methods=["GET"])
    # The check goes on each router, so a route added to one can't miss it (RULE-16).
    for module in (organizations, contacts, deals, activities, dashboard, me):
        app.include_router(module.router, prefix="/api", dependencies=[Depends(current_person)])
    # After every real route: any other /api address is a JSON 404, never the page.
    for path in ("/api", "/api/{path:path}"):
        app.add_api_route(path, api_not_found, methods=EVERY_METHOD, include_in_schema=False)


def create_app(frontend_dist: Path = FRONTEND_DIST) -> FastAPI:
    # No interactive docs: every address outside /api belongs to the frontend.
    app = FastAPI(
        title="Accountable", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None
    )
    _handle_errors(app)
    _include_api(app)
    if (frontend_dist / "index.html").is_file():
        # Checked only after every route above: the built files, and index.html for
        # any other address, so the frontend's own routes work on a refresh.
        app.frontend("/", directory=frontend_dist, fallback="index.html", check_dir=True)
    return app


app = create_app()
