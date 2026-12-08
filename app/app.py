from decimal import Decimal

import psycopg
from flask import Flask, request

from app.db import get_connection
from app.fees import calculate_fee

app = Flask(__name__)

STATUSES = ["PENDING", "PAID", "FAILED", "CANCELLED"]
COLUMNS = """id, customer_id AS "customerId", recipient_id AS "recipientId",
             amount, fee, total, status, created_at AS "createdAt" """


def to_json(row):
    # money goes out as text so no cents get lost
    for key in ["amount", "fee", "total"]:
        row[key] = str(row[key])
    row["createdAt"] = row["createdAt"].isoformat()
    return row


def error(message, code):
    return {"error": message}, code


def check_input(data):
    """Return a message if the input is wrong, or None if it is fine."""
    if not isinstance(data, dict):
        return "Send a JSON body"
    for key in ["customerId", "recipientId"]:
        if type(data.get(key)) is not int:
            return f"{key} must be a whole number"
    if type(data.get("amount")) not in (int, float):
        return "amount must be a number"
    amount = Decimal(str(data["amount"]))
    if not amount.is_finite() or amount < 10 or amount > 1000:
        return "amount must be between 10 and 1000"
    if amount.as_tuple().exponent < -2:
        return "amount can have at most 2 decimal places"
    return None


# ---- web page ----


@app.get("/")
def home():
    return app.send_static_file("index.html")


# these two fill the dropdowns on the page


@app.get("/customers")
def list_customers():
    with get_connection() as conn:
        return conn.execute("SELECT id, name FROM customers ORDER BY name").fetchall()


@app.get("/customers/<int:customer_id>/recipients")
def list_recipients(customer_id):
    with get_connection() as conn:
        return conn.execute(
            "SELECT id, name FROM recipients WHERE customer_id = %s ORDER BY name",
            (customer_id,),
        ).fetchall()


# ---- API ----


@app.get("/health")
def health():
    try:
        with get_connection() as conn:
            conn.execute("SELECT 1")
    except psycopg.Error:
        return error("Database unreachable", 503)
    return {"status": "ok"}


# shows the fee before the customer sends
@app.get("/fees")
def preview_fee():
    try:
        amount = float(request.args.get("amount", ""))
    except ValueError:
        return error("amount must be a number", 400)
    problem = check_input({"customerId": 0, "recipientId": 0, "amount": amount})
    if problem:
        return error(problem, 400)
    amount = Decimal(str(amount))
    fee = calculate_fee(amount)
    return {"fee": str(fee), "total": f"{amount + fee:.2f}"}


# every transfer, for the history page
@app.get("/transfers")
def all_transfers():
    status = request.args.get("status", "")
    search = request.args.get("search", "").strip()
    if status and status not in STATUSES:
        return error("status must be one of " + ", ".join(STATUSES), 400)
    with get_connection() as conn:
        rows = conn.execute(
            """SELECT t.id, t.amount, t.fee, t.total, t.status,
                      t.created_at AS "createdAt",
                      c.name AS "customerName", r.name AS "recipientName"
               FROM transfers t
               JOIN customers c ON c.id = t.customer_id
               JOIN recipients r ON r.id = t.recipient_id
               WHERE %(status)s IN ('', t.status) AND c.name ILIKE %(search)s
               ORDER BY t.created_at DESC, t.id DESC""",
            {"status": status, "search": f"%{search}%"},
        ).fetchall()
    return [to_json(row) for row in rows]


@app.post("/transfers")
def create_transfer():
    data = request.get_json(silent=True)
    problem = check_input(data)
    if problem:
        return error(problem, 400)

    amount = Decimal(str(data["amount"]))
    fee = calculate_fee(amount)

    with get_connection() as conn:
        customer = conn.execute(
            "SELECT id FROM customers WHERE id = %s", (data["customerId"],)
        ).fetchone()
        if not customer:
            return error("Customer not found", 400)

        recipient = conn.execute(
            "SELECT id FROM recipients WHERE id = %s AND customer_id = %s",
            (data["recipientId"], data["customerId"]),
        ).fetchone()
        if not recipient:
            return error("Recipient does not belong to this customer", 400)

        row = conn.execute(
            f"""INSERT INTO transfers (customer_id, recipient_id, amount, fee, total)
                VALUES (%s, %s, %s, %s, %s) RETURNING {COLUMNS}""",
            (data["customerId"], data["recipientId"], amount, fee, amount + fee),
        ).fetchone()
    return to_json(row), 201


@app.get("/transfers/<int:transfer_id>")
def get_transfer(transfer_id):
    with get_connection() as conn:
        row = conn.execute(
            f"SELECT {COLUMNS} FROM transfers WHERE id = %s", (transfer_id,)
        ).fetchone()
    if not row:
        return error("Transfer not found", 404)
    return to_json(row)


@app.patch("/transfers/<int:transfer_id>/cancel")
def cancel_transfer(transfer_id):
    with get_connection() as conn:
        # check and change in one step
        row = conn.execute(
            f"""UPDATE transfers SET status = 'CANCELLED'
                WHERE id = %s AND status = 'PENDING' RETURNING {COLUMNS}""",
            (transfer_id,),
        ).fetchone()
        if row:
            return to_json(row)
        exists = conn.execute(
            "SELECT id FROM transfers WHERE id = %s", (transfer_id,)
        ).fetchone()
    if not exists:
        return error("Transfer not found", 404)
    return error("Only PENDING transfers can be cancelled", 409)


@app.get("/customers/<int:customer_id>/transfers")
def list_transfers(customer_id):
    status = request.args.get("status")
    if status is not None and status not in STATUSES:
        return error("status must be one of " + ", ".join(STATUSES), 400)

    query = f"SELECT {COLUMNS} FROM transfers WHERE customer_id = %s"
    values = [customer_id]
    if status:
        query += " AND status = %s"
        values.append(status)
    query += " ORDER BY created_at DESC, id DESC"

    with get_connection() as conn:
        customer = conn.execute(
            "SELECT id FROM customers WHERE id = %s", (customer_id,)
        ).fetchone()
        if not customer:
            return error("Customer not found", 404)
        rows = conn.execute(query, values).fetchall()
    return [to_json(row) for row in rows]
