import psycopg
from flask import Flask

from app.db import get_connection

app = Flask(__name__)


@app.get("/")
def home():
    return "Wiremit transfers service is running"


@app.get("/health")
def health():
    try:
        with get_connection() as conn:
            conn.execute("SELECT 1")
    except psycopg.Error:
        return {"status": "error", "message": "Database unreachable"}, 503
    return {"status": "ok"}
