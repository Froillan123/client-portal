from datetime import datetime, timedelta, timezone
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import create_app
from app.services.worker import process_due_reminders


@pytest.fixture()
def test_ctx():
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app = create_app()
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        yield client, TestingSessionLocal


def test_auth_lifecycle(test_ctx):
    client, _ = test_ctx

    # Signup
    res = client.post(
        "/auth/signup",
        json={
            "email": "founder@agency.test",
            "password": "password123",
            "name": "Founder",
            "workspace_name": "Agency One",
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["user"]["email"] == "founder@agency.test"
    assert data["user"]["email_verified"] is False
    access_token = data["tokens"]["access_token"]
    refresh_token = data["tokens"]["refresh_token"]
    verify_token = data["verification_token"]

    # Verify email
    v_res = client.post("/auth/verify-email", json={"token": verify_token})
    assert v_res.status_code == 200

    me_res = client.get("/auth/me", headers={"Authorization": f"Bearer {access_token}"})
    assert me_res.status_code == 200
    assert me_res.json()["email_verified"] is True

    # Refresh token
    ref_res = client.post("/auth/refresh", json={"refresh_token": refresh_token})
    assert ref_res.status_code == 200
    assert "access_token" in ref_res.json()

    # Forgot & reset password
    fp_res = client.post("/auth/forgot-password", json={"email": "founder@agency.test"})
    assert fp_res.status_code == 200
    reset_token = fp_res.json()["reset_token"]
    rp_res = client.post(
        "/auth/reset-password",
        json={"token": reset_token, "new_password": "newpassword123"},
    )
    assert rp_res.status_code == 200

    # Login with new password
    login_res = client.post(
        "/auth/login",
        json={"email": "founder@agency.test", "password": "newpassword123"},
    )
    assert login_res.status_code == 200


def test_plan_limit_and_invoice_reminders(test_ctx):
    client, SessionLocal = test_ctx

    signup = client.post(
        "/auth/signup",
        json={"email": "owner@studio.test", "password": "password123", "name": "Owner"},
    ).json()
    headers = {
        "Authorization": f"Bearer {signup['tokens']['access_token']}",
        "X-Workspace-Id": signup["workspace_id"],
    }

    # Create 3 clients (Starter limit)
    client_ids = []
    for i in range(3):
        r = client.post(
            "/clients",
            headers=headers,
            json={"name": f"Client {i}", "email": f"c{i}@example.com", "company": "Co"},
        )
        assert r.status_code == 201
        client_ids.append(r.json()["id"])

    # 4th client hits 402 Payment Required
    r4 = client.post(
        "/clients",
        headers=headers,
        json={"name": "Client 4", "email": "c4@example.com"},
    )
    assert r4.status_code == 402

    # Create invoice with line items and a due reminder in the past
    now = datetime.now(timezone.utc)
    inv_res = client.post(
        "/invoices",
        headers=headers,
        json={
            "client_id": client_ids[0],
            "number": "INV-001",
            "status": "sent",
            "currency": "USD",
            "issue_date": (now - timedelta(days=10)).isoformat(),
            "due_date": (now - timedelta(days=1)).isoformat(),
            "items": [
                {"description": "Brand Sprint", "quantity": 2, "unit_price_cents": 50000},
                {"description": "QA", "quantity": 1, "unit_price_cents": 25000},
            ],
            "reminder_rules": [
                {"rule_offset_days": 0, "repeat_every_days": 3, "channel": "email"}
            ],
        },
    )
    assert inv_res.status_code == 201
    inv_data = inv_res.json()
    assert inv_data["total_cents"] == 125000

    # Process due reminders
    with SessionLocal() as db:
        processed = process_due_reminders(db, now=now)
        assert processed == 1

    rem_res = client.get("/reminders", headers=headers)
    assert rem_res.status_code == 200
    rems = rem_res.json()
    # One sent + one newly scheduled recurring reminder
    assert len(rems) == 2
    statuses = sorted(r["status"] for r in rems)
    assert statuses == ["pending", "sent"]
