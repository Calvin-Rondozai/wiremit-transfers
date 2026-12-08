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


def test_wrong_recipient():
    body = {"customerId": 1, "recipientId": 3, "amount": 100}
    assert app.test_client().post("/transfers", json=body).status_code == 400


def test_get_transfer():
    transfer_id = new_transfer(100).get_json()["id"]
    client = app.test_client()
    assert client.get(f"/transfers/{transfer_id}").status_code == 200
    assert client.get("/transfers/999999").status_code == 404


def test_list_newest_first_with_filter():
    newest = new_transfer(100).get_json()["id"]
    response = app.test_client().get("/customers/1/transfers?status=PENDING")
    rows = response.get_json()
    assert rows[0]["id"] == newest
    assert all(row["status"] == "PENDING" for row in rows)
