import os
import json
from flask import Flask, request, jsonify, render_template, send_from_directory, session
from flask_cors import CORS
from groq import Groq

app = Flask(__name__, 
            static_folder='static', 
            template_folder='templates')
app.secret_key = os.urandom(24)
CORS(app)

# ---- API Key ----
GROQ_API_KEY = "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"
if not GROQ_API_KEY:
    try:
        with open("set.json", "r") as f:
            settings = json.load(f)
            GROQ_API_KEY = settings[0]["GROQ_API_KEY"]
        print("📁 Using API key from set.json")
    except FileNotFoundError:
        print("❌ ERROR: GROQ_API_KEY not set and set.json missing.")
        exit(1)

client = Groq(api_key=GROQ_API_KEY)

# ---- Routes ----
@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/chat", methods=["POST"])
def chat():
    data = request.get_json()
    if not data or "message" not in data:
        return jsonify({"error": "Missing message"}), 400

    user_msg = data["message"].strip()
    if not user_msg:
        return jsonify({"error": "Empty message"}), 400

    model = data.get("model", "llama-3.3-70b-versatile")

    if "history" not in session:
        session["history"] = []

    history = session["history"]
    history.append({"role": "user", "content": user_msg})

    if len(history) > 20:
        history = history[-20:]

    try:
        response = client.chat.completions.create(
            model=model,
            messages=history,
        )
        assistant_msg = response.choices[0].message.content
        history.append({"role": "assistant", "content": assistant_msg})
        session["history"] = history

        return jsonify({"response": assistant_msg})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/api/clear", methods=["POST"])
def clear_history():
    session.pop("history", None)
    return jsonify({"status": "cleared"})

@app.route("/health")
def health():
    return jsonify({"status": "healthy"})

if __name__ == "__main__":
    print("=" * 50)
    print("🚀 NospaAI Server (with Memory & Model Selection)")
    print("=" * 50)
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=False)
