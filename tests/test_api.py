from app.app import app


def test_health():
    response = app.test_client().get("/health")
    assert response.status_code == 200
    assert response.get_json() == {"status": "ok"}


def new_transfer(amount):
    body = {"customerId": 1, "recipientId": 1, "amount": amount}
    return app.test_client().post("/transfers", json=body)


def test_create_transfer():
    response = new_transfer(100)
    assert response.status_code == 201
    assert response.get_json()["total"] == "103.00"


def test_invalid_amount():
    assert new_transfer(5).status_code == 400


def test_cancel_only_once():
    url = f"/transfers/{new_transfer(50).get_json()['id']}/cancel"
    assert app.test_client().patch(url).status_code == 200
    assert app.test_client().patch(url).status_code == 409
