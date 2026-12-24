"""Serving the built frontend from the backend, as npm start and Render do (RUN-6)."""

import pytest
from fastapi.testclient import TestClient

from accountable.main import create_app

PAGE = "<!doctype html><title>Accountable</title>"
SCRIPT = "console.log('Accountable')"
# What a browser sends when it opens an address.
OPENING_A_PAGE = {"Accept": "text/html,application/xhtml+xml,*/*;q=0.8"}


@pytest.fixture
def built(tmp_path, db_path, fixed_clock):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text(PAGE)
    (dist / "assets" / "index-abc123.js").write_text(SCRIPT)
    with TestClient(create_app(dist)) as client:
        yield client


@pytest.mark.parametrize("address", ["/", "/deals/7", "/no/such/page", "/docs"])
def test_every_address_outside_the_api_opens_the_app(built, address):
    response = built.get(address, headers=OPENING_A_PAGE)
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/html")
    assert response.text == PAGE


def test_built_files_are_served(built):
    response = built.get("/assets/index-abc123.js")
    assert response.status_code == 200
    assert response.text == SCRIPT


def test_a_missing_built_file_is_not_the_page(built):
    assert built.get("/assets/gone.js").status_code == 404


@pytest.mark.parametrize("method", ["GET", "POST", "DELETE"])
@pytest.mark.parametrize("address", ["/api", "/api/nope", "/api/deals/1/nope"])
def test_an_unknown_api_address_is_a_json_404_never_the_page(built, method, address):
    response = built.request(method, address, headers=OPENING_A_PAGE)
    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}


def test_the_api_still_answers_beside_the_page(built):
    assert built.get("/api/health").json() == {"ok": True}
    assert built.get("/api/me", headers=OPENING_A_PAGE).status_code == 401


def test_without_a_build_only_the_api_answers(tmp_path, db_path, fixed_clock):
    with TestClient(create_app(tmp_path / "not-built")) as client:
        assert client.get("/api/health").json() == {"ok": True}
        assert client.get("/", headers=OPENING_A_PAGE).status_code == 404
