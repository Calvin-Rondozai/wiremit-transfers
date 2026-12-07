from flask import Flask

app = Flask(__name__)


@app.get("/")
def home():
    return "Wiremit transfers service is running"