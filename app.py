"""
Flask entry point.

This file deliberately stays small: it only handles HTTP. All Claude-specific
logic lives in `claude_client.py` so it can be tested or swapped without
touching the web layer.
"""

from flask import Flask, jsonify, render_template, request

from claude_client import analyze_notes

app = Flask(__name__)


@app.get("/")
def index():
    return render_template("index.html")


@app.post("/api/analyze")
def api_analyze():
    payload = request.get_json(silent=True) or {}
    notes = (payload.get("notes") or "").strip()

    if not notes:
        return jsonify({"error": "Notes cannot be empty."}), 400

    try:
        result = analyze_notes(notes)
    except Exception as exc:
        # Surface the failure to the UI rather than rendering Flask's debug page.
        return jsonify({"error": f"Claude request failed: {exc}"}), 500

    return jsonify(result)


if __name__ == "__main__":
    # debug=True enables auto-reload and the in-browser traceback page.
    # For anything beyond local development, run behind a real WSGI server
    # (gunicorn / waitress) with debug disabled.
    app.run(debug=True)
