"""
Tests for AloeMithra assistant multilingual intent matching and Flask API endpoints.
"""

import io
import json
from PIL import Image

from core.assistant import generate_bot_reply
from api.app import app


def test_assistant_english_topics_not_hijacked_by_greetings():
    """English queries containing words like 'this', 'white', or 'how' must answer the topic, not greet."""
    rust = generate_bot_reply("Tell me about Aloe Rust symptoms, cause, and organic treatment.", lang="en")
    assert "Aloe Rust" in rust

    sunburn = generate_bot_reply("My Aloe Vera leaf has brown/red patches from direct sun. How do I fix sunburn?", lang="en")
    assert "Sunburn" in sunburn
    assert "NEVER use fungicides" in sunburn

    watering = generate_bot_reply("How often should I water my Aloe Vera plant, and how do I prevent root rot?", lang="en")
    assert "Watering" in watering

    anthr = generate_bot_reply("What causes anthracnose spots on Aloe Vera leaves and how do I treat it?", lang="en")
    assert "Anthracnose" in anthr

    hello_rust = generate_bot_reply("Hi! How do I treat rust on this aloe leaf?", lang="en")
    assert "Aloe Rust" in hello_rust

    greeting = generate_bot_reply("hi", lang="en")
    assert "AloeMithra" in greeting


def test_assistant_kannada_and_hindi_quick_queries():
    """All built-in Kannada and Hindi quick queries must route to the right topic."""
    kn_rust = generate_bot_reply("ಅಲೋ ರಸ್ಟ್ ರೋಗದ ಲಕ್ಷಣ ಮತ್ತು ಚಿಕಿತ್ಸೆ ತಿಳಿಸಿ.", lang="kn")
    assert "ತುಕ್ಕು ರೋಗ" in kn_rust

    kn_water = generate_bot_reply("ಅಲೋವೆರಾಗೆ ಎಷ್ಟು ದಿನಕ್ಕೊಮ್ಮೆ ನೀರು ಹಾಕಬೇಕು?", lang="kn")
    assert "ನೀರಾವರಿ" in kn_water

    hi_sun = generate_bot_reply("एलोवेरा पत्ती धूप से लाल हो गई है। उपाय बताएं।", lang="hi")
    assert "Sunburn" in hi_sun

    hi_anthr = generate_bot_reply("एलोवेरा में एंथ्रेक्नोज़ रोग का उपचार क्या है?", lang="hi")
    assert "एन्थ्रेकनोज" in hi_anthr


def test_flask_api_core_endpoints(monkeypatch, tmp_path):
    """Verify Flask API health, locales, knowledge, chat, auth, analyze, and history flows."""
    import core.db as db_mod

    test_db = tmp_path / "test_api.db"
    db_mod.init_db(test_db)

    # Point default DB calls to temp DB
    monkeypatch.setattr(db_mod, "DEFAULT_DB_PATH", test_db)

    # Stub ml_predict so test does not depend on TF/Keras model weights
    import api.app as api_mod
    monkeypatch.setattr(
        api_mod,
        "ml_predict",
        lambda _img: {
            "status": "confident",
            "confidence": 0.91,
            "label": "Sunburn",
            "second_label": "Healthy",
            "second_confidence": 0.06,
            "probabilities": {
                "Sunburn": 0.91,
                "Healthy": 0.06,
                "Aloe Rust": 0.01,
                "Anthracnose": 0.01,
                "Leaf Spot": 0.01,
            },
        },
    )

    client = app.test_client()

    assert client.get("/api/health").get_json() == {"status": "ok"}
    assert "en" in client.get("/api/locales").get_json()
    assert len(client.get("/api/knowledge").get_json()) == 5
    assert client.get("/api/knowledge/Sunburn").status_code == 200

    # Sign up
    signup = client.post(
        "/api/auth/signup",
        json={"username": "api_tester", "password": "secret123", "language": "en"},
    ).get_json()
    assert signup["success"] is True

    # Analyze with photo consent = false
    buf = io.BytesIO()
    Image.new("RGB", (64, 64), (34, 139, 34)).save(buf, format="JPEG")
    buf.seek(0)
    analyze_res = client.post(
        "/api/analyze",
        data={"image": (buf, "leaf.jpg"), "consent_photo": "false"},
        content_type="multipart/form-data",
    )
    assert analyze_res.status_code == 200
    payload = analyze_res.get_json()
    assert payload["status"] == "confident"
    assert payload["label"] == "Sunburn"

    # History recorded without thumbnail
    history = client.get("/api/history").get_json()
    assert len(history) == 1
    assert history[0]["condition"] == "Sunburn"
    assert history[0]["consent_photo_saved"] == 0
    assert history[0]["thumbnail"] is None

    # Chat endpoint
    chat = client.post("/api/chat", json={"message": "sunburn", "lang": "en"}).get_json()
    assert "Sunburn" in chat["reply"]
    assert set(chat["replies"].keys()) == {"en", "kn", "hi"}
