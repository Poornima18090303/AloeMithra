import React, { useState, useRef, useEffect, useCallback } from "react";
import { chatMessage, transcribeAudio } from "../api/client";
import { useApp } from "../context/AppContext";
import { RobotMascotGraphic } from "../components/Illustrations";
import {
  LANG_TO_BCP47,
  cleanTextForSpeech,
  knToPhoneticRoman,
  findMatchingVoice,
  playUtteranceSafe,
  AudioWavRecorder,
} from "../utils/speech";
import ReactMarkdown from "react-markdown";
import toast from "react-hot-toast";

export default function Chatbot() {
  const { user, lang, t } = useApp();

  // Authentic welcome message in each language
  const getWelcomeContent = useCallback((targetLang) => {
    const l = targetLang || lang;
    if (l === "kn") {
      return (
        "ನಮಸ್ಕಾರ! ನಾನು **ಅಲೋಮಿತ್ರ AI** 🌱\n\n" +
        "ಅಲೋವೆರಾ ಸಸ್ಯದ ಆರೋಗ್ಯಕ್ಕಾಗಿ ನಾನು ನಿಮ್ಮ ವಿಶೇಷ ಕೃಷಿ ಸಹಾಯಕ. ಇಂದು ನಿಮ್ಮ ಸಸ್ಯಗಳ ಬಗ್ಗೆ ನಾನು ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?\n\n" +
        "**ನೀವು ನನ್ನನ್ನು ಕೇಳಬಹುದಾದ ಸಾಮಾನ್ಯ ವಿಷಯಗಳು:**\n" +
        "- 🍂 **ಅಲೋ ರಸ್ಟ್ (ತುಕ್ಕು ರೋಗ)** (ಕೆಂಪು/ಕಂದು ಬಣ್ಣದ ಗುಳ್ಳೆಗಳು)\n" +
        "- 🥀 **ಆಂಥ್ರಾಕ್ನೋಸ್** (ಕಪ್ಪು ತಗ್ಗು ಕಲೆಗಳು)\n" +
        "- 🍃 **ಎಲೆ ಚುಕ್ಕೆ ರೋಗ** (ಶಿಲೀಂಧ್ರ ಕಲೆಗಳು)\n" +
        "- ☀️ **ಸನ್‌ಬರ್ನ್ (ಬಿಸಿಲು ಗಾಯ)** (ಬಿಸಿಲು ಹಾನಿ — *ಶಿಲೀಂಧ್ರನಾಶಕ ಬಳಸಬೇಡಿ!*)\n" +
        "- 💧 **ನೀರುಣಿಸುವಿಕೆ ಮತ್ತು ಮಣ್ಣು** (ಉತ್ತಮ ನೀರು ಬಸಿದುಹೋಗುವಿಕೆ & ಆರೈಕೆ)"
      );
    }
    if (l === "hi") {
      return (
        "नमस्ते! मैं **एलोमित्रा AI** हूँ 🌱\n\n" +
        "मैं एलोवेरा पौधों के स्वास्थ्य के लिए आपका समर्पित कृषि सहायक हूँ। आज मैं आपके पौधों की क्या मदद कर सकता हूँ?\n\n" +
        "**सामान्य विषय जिनके बारे में आप पूछ सकते हैं:**\n" +
        "- 🍂 **एलो रस्ट (गेरुआ रोग)** (लाल/भूरे दानेदार उभार)\n" +
        "- 🥀 **एंथ्रेक्नोज़** (काले धब्बे)\n" +
        "- 🍃 **पत्ती का धब्बा रोग** (फफूंद या जीवाणु के धब्बे)\n" +
        "- ☀️ **सनबर्न (झुलसना)** (अत्यधिक धूप का तनाव — *फफूंदनाशक का उपयोग न करें!*)\n" +
        "- 💧 **पानी और मिट्टी** (उचित जल निकासी और मौसमी देखभाल)"
      );
    }
    return t(
      "chat_welcome_msg",
      "Hello! I am **AloeMithra AI** 🌱\n\n" +
      "I am your specialized agronomist for Aloe vera health. How can I assist your plants today?\n\n" +
      "**Common topics you can ask me:**\n" +
      "- 🍂 **Aloe Rust** (Reddish/brown raised pustules)\n" +
      "- 🥀 **Anthracnose** (Dark sunken spots with water-soaked margins)\n" +
      "- 🍃 **Leaf Spot** (Fungal/bacterial circular lesions)\n" +
      "- ☀️ **Sunburn** (UV scorch & environmental stress — *No fungicides!*)\n" +
      "- 💧 **Watering & Soil** (Proper drainage & seasonal care)"
    );
  }, [lang, t]);

  const [messages, setMessages] = useState([
    {
      role: "bot",
      isWelcome: true,
      content: getWelcomeContent(lang),
      replies: {
        en: getWelcomeContent("en"),
        kn: getWelcomeContent("kn"),
        hi: getWelcomeContent("hi"),
      },
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingStatus, setRecordingStatus] = useState("");

  const bottomRef = useRef(null);
  const wavRecorderRef = useRef(null);
  const recordingTimeoutRef = useRef(null);
  const speakingIdxRef = useRef(null);
  speakingIdxRef.current = speakingIdx;

  // Auto-scroll to bottom
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (wavRecorderRef.current) {
        wavRecorderRef.current.stop().catch(() => {});
      }
      if (recordingTimeoutRef.current) {
        clearTimeout(recordingTimeoutRef.current);
      }
    };
  }, []);

  // Pre-load voices on component mount
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const loadVoices = () => {
      window.speechSynthesis.getVoices();
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  // Text-to-Speech (Read Aloud)
  const speakMessage = useCallback(
    (text, idx, forcedLang) => {
      if (!("speechSynthesis" in window)) {
        toast.error("Text-to-speech not supported in this browser.");
        return;
      }

      const activeLang = forcedLang || lang;

      // If clicked on active message without forcedLang, stop it
      if (speakingIdxRef.current === idx && !forcedLang) {
        window._amActiveUtterance = null;
        try { window.speechSynthesis.cancel(); } catch {}
        setSpeakingIdx(null);
        return;
      }

      let textToSpeak = cleanTextForSpeech(text);
      if (!textToSpeak) return;

      const { voice, isNative } = findMatchingVoice(activeLang);

      // If speaking Kannada and system has no Kannada voice pack installed,
      // use clear phonetic syllables so Indian English voice speaks audibly
      if (activeLang === "kn" && !isNative) {
        textToSpeak = knToPhoneticRoman(textToSpeak);
      }

      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      const bcp47 = LANG_TO_BCP47[activeLang] || "en-US";
      utterance.rate = 0.92;

      if (voice) {
        utterance.voice = voice;
        // Set utterance.lang to voice.lang if not native so browser doesn't reject synthesis
        utterance.lang = isNative ? (voice.lang || bcp47) : (voice.lang || "en-IN");
      } else {
        utterance.lang = bcp47;
      }

      utterance.onstart = () => {
        setSpeakingIdx(idx);
      };
      utterance.onend = () => {
        window._amActiveUtterance = null;
        setSpeakingIdx(null);
      };
      utterance.onerror = (e) => {
        window._amActiveUtterance = null;
        setSpeakingIdx(null);
        if (e.error !== "interrupted" && e.error !== "canceled") {
          console.warn("Speech playback:", e.error);
        }
      };

      playUtteranceSafe(utterance);
    },
    [lang]
  );

  // Keep a stable ref to speakMessage for language-switch resumption
  const speakMessageRef = useRef(speakMessage);
  speakMessageRef.current = speakMessage;

  // Track previous language so language effect ONLY runs when lang actually changes
  const prevLangRef = useRef(lang);

  // CRITICAL REQUIREMENT:
  // When language changes from settings / navbar dropdown:
  // 1. Immediately update EVERY message in the chat feed to the newly selected language.
  // 2. If a message is currently playing via "Read Aloud", switch voice and continue reading in the new language!
  useEffect(() => {
    // Only execute when language actually changes!
    if (prevLangRef.current === lang) {
      return;
    }
    prevLangRef.current = lang;

    const currentlySpeaking = speakingIdxRef.current;

    // Stop previous voice
    window._amActiveUtterance = null;
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }

    // Immediately translate every message in the chat history
    setMessages((prev) =>
      prev.map((m) => {
        if (m.role === "bot") {
          if (m.isWelcome) {
            return {
              ...m,
              content: getWelcomeContent(lang),
            };
          }
          if (m.replies && m.replies[lang]) {
            return {
              ...m,
              content: m.replies[lang],
            };
          }
        }
        return m;
      })
    );

    // If it was reading aloud, immediately resume reading in the newly selected language!
    if (currentlySpeaking !== null) {
      setSpeakingIdx(null);
      const timer = setTimeout(() => {
        setMessages((latest) => {
          const targetMsg = latest[currentlySpeaking];
          if (targetMsg) {
            const newText = targetMsg.isWelcome
              ? getWelcomeContent(lang)
              : (targetMsg.replies && targetMsg.replies[lang]) || targetMsg.content;
            speakMessageRef.current(newText, currentlySpeaking, lang);
          }
          return latest;
        });
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [lang, getWelcomeContent]);

  // Copy message text
  const copyMessage = (text) => {
    navigator.clipboard.writeText(text);
    toast.success(t("chat_copied_toast", "Copied to clipboard!"));
  };

  // Send message to the botanical AI backend
  const send = async (text) => {
    const msg = text || input.trim();
    if (!msg) return;

    const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setInput("");
    setMessages((m) => [...m, { role: "user", content: msg, time: timeStr }]);
    setLoading(true);

    try {
      const { data } = await chatMessage(msg, lang);
      setMessages((m) => [
        ...m,
        {
          role: "bot",
          originalQuery: msg,
          content: data.reply,
          replies: data.replies || { [lang]: data.reply },
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } catch {
      toast.error(
        lang === "kn"
          ? "ಸಸ್ಯ ಆರೋಗ್ಯ ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ."
          : lang === "hi"
          ? "पादप स्वास्थ्य सर्वर से कनेक्ट नहीं हो सका।"
          : "Could not connect to the botanical AI server."
      );
    } finally {
      setLoading(false);
    }
  };

  // Stop recording and transcribe the captured voice
  const stopAndTranscribeAudio = async () => {
    if (!wavRecorderRef.current) return;
    if (recordingTimeoutRef.current) {
      clearTimeout(recordingTimeoutRef.current);
      recordingTimeoutRef.current = null;
    }

    setIsRecording(false);
    setRecordingStatus(
      lang === "kn"
        ? "⏳ ಧ್ವನಿ ಗುರುತಿಸಲಾಗುತ್ತಿದೆ..."
        : lang === "hi"
        ? "⏳ आवाज़ पहचानी जा रही है..."
        : "⏳ Transcribing speech..."
    );

    try {
      const wavBlob = await wavRecorderRef.current.stop();
      wavRecorderRef.current = null;

      if (!wavBlob || wavBlob.size < 1000) {
        setRecordingStatus("");
        toast(
          lang === "kn"
            ? "ಯಾವುದೇ ಧ್ವನಿ ಕೇಳಿಸಲಿಲ್ಲ. ಮತ್ತೆ ಮಾತನಾಡಿ."
            : lang === "hi"
            ? "कोई आवाज़ नहीं सुनाई दी। पुनः बोलें।"
            : "No speech detected. Please speak clearly into the mic.",
          { icon: "👂" }
        );
        return;
      }

      // Send recorded audio to backend speech recognition endpoint
      const { data } = await transcribeAudio(wavBlob, lang);

      setRecordingStatus("");
      if (data && data.transcript && data.transcript.trim()) {
        const spokenQuestion = data.transcript.trim();
        setInput(spokenQuestion);
        toast.success(
          lang === "kn"
            ? `ಧ್ವನಿ ಗ್ರಹಿಸಲಾಗಿದೆ: "${spokenQuestion}"`
            : lang === "hi"
            ? `आवाज़ प्राप्त हुई: "${spokenQuestion}"`
            : `Heard: "${spokenQuestion}"`
        );
        send(spokenQuestion);
      } else {
        toast(
          lang === "kn"
            ? "ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಮಾತನಾಡಿ."
            : lang === "hi"
            ? "आवाज़ स्पष्ट नहीं थी। कृपया पुनः बोलें।"
            : "Could not clearly understand the audio. Please try again.",
          { icon: "👂" }
        );
      }
    } catch (err) {
      setRecordingStatus("");
      console.error("Transcription error:", err);
      toast.error(
        lang === "kn"
          ? "ಧ್ವನಿ ಪ್ರಕ್ರಿಯೆಗೊಳಿಸುವಲ್ಲಿ ದೋಷವಾಗಿದೆ. ದಯವಿಟ್ಟು ಟೈಪ್ ಮಾಡಿ."
          : lang === "hi"
          ? "आवाज़ प्रोसेस करने में त्रुटि। कृपया टाइप करें।"
          : "Error processing voice audio. Please try typing."
      );
    }
  };

  // Toggle Microphone: High-Fidelity Audio Capture
  const toggleMic = async () => {
    // If currently recording, stop and process the voice!
    if (isRecording) {
      await stopAndTranscribeAudio();
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast.error("Microphone access is not supported in this browser.");
      return;
    }

    try {
      const recorder = new AudioWavRecorder();
      await recorder.start();
      wavRecorderRef.current = recorder;
      setIsRecording(true);

      setRecordingStatus(
        lang === "kn"
          ? "🎙️ ಧ್ವನಿ ಆಲಿಸಲಾಗುತ್ತಿದೆ... ಮುಗಿದ ಮೇಲೆ ಮೈಕ್ ಒತ್ತಿ"
          : lang === "hi"
          ? "🎙️ आवाज़ सुन रहा हूँ... समाप्त करने के लिए माइक दबाएं"
          : "🎙️ Listening... Click mic when done"
      );

      // Auto-stop after 10 seconds of speech if user doesn't press stop
      recordingTimeoutRef.current = setTimeout(() => {
        if (wavRecorderRef.current) {
          stopAndTranscribeAudio();
        }
      }, 10000);
    } catch (err) {
      setIsRecording(false);
      setRecordingStatus("");
      console.error("Mic start error:", err);
      toast.error(
        lang === "kn"
          ? "ಮೈಕ್ರೋಫೋನ್ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ಬ್ರೌಸರ್ URL ಬಾರ್‌ನಲ್ಲಿ ಮೈಕ್ ಅನುಮತಿಸಿ."
          : lang === "hi"
          ? "माइक्रोफ़ोन अनुमति अस्वीकृत। कृपया ब्राउज़र में माइक की अनुमति दें।"
          : "Microphone access denied. Please allow microphone access in your browser."
      );
    }
  };

  const handleClearChat = () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingIdx(null);
    setMessages([
      {
        role: "bot",
        isWelcome: true,
        content: getWelcomeContent(lang),
        replies: {
          en: getWelcomeContent("en"),
          kn: getWelcomeContent("kn"),
          hi: getWelcomeContent("hi"),
        },
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);
    toast.success(t("chat_clear_btn", "Chat cleared"));
  };

  // Localized quick discussion topics
  const getQuickTopics = () => {
    if (lang === "kn") {
      return [
        {
          label: "🍂 ತುಕ್ಕು ರೋಗದ ಲಕ್ಷಣ ಮತ್ತು ಪರಿಹಾರ",
          msg: "ಅಲೋ ರಸ್ಟ್ (ತುಕ್ಕು ರೋಗ) ಲಕ್ಷಣಗಳು ಮತ್ತು ಸಾವಯವ ಚಿಕಿತ್ಸೆ ತಿಳಿಸಿ.",
        },
        {
          label: "☀️ ಸನ್‌ಬರ್ನ್ (ಬಿಸಿಲು ಗಾಯ) ಸರಿಪಡಿಸುವುದು",
          msg: "ಅಲೋವೆರಾ ಎಲೆ ಬಿಸಿಲಿನಿಂದ ಕೆಂಪು ಕಂದು ಬಣ್ಣಕ್ಕೆ ತಿರುಗಿದೆ. ಸನ್‌ಬರ್ನ್ ಪರಿಹಾರ ತಿಳಿಸಿ.",
        },
        {
          label: "💧 ನೀರುಣಿಸುವ ವೇಳಾಪಟ್ಟಿ",
          msg: "ಅಲೋವೆರಾಗೆ ಎಷ್ಟು ದಿನಕ್ಕೊಮ್ಮೆ ನೀರು ಹಾಕಬೇಕು ಮತ್ತು ಬೇರು ಕೊಳೆಯುವುದನ್ನು ತಡೆಯುವುದು ಹೇಗೆ?",
        },
        {
          label: "🥀 ಆಂಥ್ರಾಕ್ನೋಸ್ ರೋಗ ನಿಯಂತ್ರಣ",
          msg: "ಆಂಥ್ರಾಕ್ನೋಸ್ ರೋಗದ ಕಪ್ಪು ಕಲೆಗಳು ಬಂದರೆ ಯಾವ ಕ್ರಮ ಕೈಗೊಳ್ಳಬೇಕು?",
        },
        {
          label: "🪴 ಉತ್ತಮ ಮಣ್ಣು ಮತ್ತು ಕುಂಡ",
          msg: "ಅಲೋವೆರಾ ಸಸ್ಯಕ್ಕೆ ಸೂಕ್ತವಾದ ಮಣ್ಣು ಮತ್ತು ಕುಂಡದ ವಿನ್ಯಾಸ ಯಾವುದು?",
        },
      ];
    }
    if (lang === "hi") {
      return [
        {
          label: "🍂 एलो रस्ट (जंग रोग) के लक्षण व उपचार",
          msg: "एलो रस्ट (जंग रोग) के लक्षण और जैविक उपचार बताएं।",
        },
        {
          label: "☀️ सनबर्न (धूप से नुकसान) ठीक करें",
          msg: "एलोवेरा पत्ती धूप से लाल या भूरी हो गई है। सनबर्न ठीक करने के उपाय बताएं।",
        },
        {
          label: "💧 पानी देने का सही नियम",
          msg: "एलोवेरा में कितने दिन बाद पानी देना चाहिए और जड़ सड़ने से कैसे बचाएं?",
        },
        {
          label: "🥀 एंथ्रेक्नोज़ रोग प्रबंधन",
          msg: "एलोवेरा में एंथ्रेक्नोज़ के काले धब्बे दिखने पर क्या उपचार करें?",
        },
        {
          label: "🪴 सही मिट्टी और गमले की पसंद",
          msg: "एलोवेरा के लिए सबसे अच्छी जल-निकासी मिट्टी और गमला कौन सा है?",
        },
      ];
    }
    return [
      {
        label: t("chat_chip_rust", "🍂 Aloe Rust Symptoms & Cure"),
        msg: "Tell me about Aloe Rust symptoms, cause, and organic treatment.",
      },
      {
        label: t("chat_chip_sunburn", "☀️ Sunburn Recovery Guide"),
        msg: "My Aloe Vera leaf has brown/red patches from direct sun. How do I fix sunburn?",
      },
      {
        label: t("chat_chip_watering", "💧 Proper Watering Schedule"),
        msg: "How often should I water my Aloe Vera plant, and how do I prevent root rot?",
      },
      {
        label: t("chat_chip_anthracnose", "🥀 Anthracnose Management"),
        msg: "What causes anthracnose spots on Aloe Vera leaves and how do I treat it?",
      },
      {
        label: t("chat_chip_soil", "🪴 Best Soil & Potting Mix"),
        msg: "What is the best soil mix and drainage container for Aloe Vera plants?",
      },
    ];
  };

  const quickTopics = getQuickTopics();
  const currentLangLabel = lang === "kn" ? "ಕನ್ನಡ" : lang === "hi" ? "हिन्दी" : "English";

  return (
    <div className="chat-pro-page">
      {/* Professional Header Banner */}
      <div className="chat-hero-banner">
        <div className="chat-hero-left">
          <div className="chat-avatar-frame">
            <RobotMascotGraphic size={48} />
          </div>
          <div className="chat-hero-title-group">
            <h2>
              <span>{t("chat_header_title", "AloeMithra AI Specialist")}</span>
              <span className="chat-status-pill">
                <span className="status-dot-pulse" />
                <span>{t("chat_online_status", "Online • AI Agronomist")}</span>
              </span>
            </h2>
            <p>
              {t(
                "chat_header_subtitle",
                "Instant scientific guidance for Aloe vera cultivation, disease prevention, and organic healing."
              )}
            </p>
          </div>
        </div>

        <div>
          <button
            type="button"
            className="btn-pill-secondary"
            onClick={handleClearChat}
            style={{
              padding: "0.45rem 1rem",
              fontSize: "0.8rem",
              borderColor: "rgba(255, 255, 255, 0.3)",
              color: "#ffffff",
              background: "rgba(0, 0, 0, 0.25)",
            }}
          >
            🧹 {t("chat_clear_btn", "Clear Chat")}
          </button>
        </div>
      </div>

      {/* Main Conversation Window Card */}
      <div className="chat-window-card">
        {/* Scrollable Message Feed */}
        <div className="chat-messages-scroll">
          {messages.map((m, idx) => (
            <div key={idx} className={`chat-row ${m.role}`}>
              <div className="msg-sender-avatar">
                {m.role === "bot" ? "🌱" : user?.username?.charAt(0).toUpperCase() || "👤"}
              </div>

              <div className="msg-bubble-content">
                <ReactMarkdown>{m.content}</ReactMarkdown>

                {m.role === "bot" && (
                  <div className="msg-bubble-actions">
                    <button
                      type="button"
                      className={`action-pill-btn ${speakingIdx === idx ? "active-speech" : ""}`}
                      onClick={() => speakMessage(m.content, idx)}
                      style={
                        speakingIdx === idx
                          ? { background: "#10b981", color: "#ffffff", borderColor: "#059669" }
                          : {}
                      }
                    >
                      {speakingIdx === idx ? (
                        <>
                          <span>⏹️</span>
                          <span>{t("chat_btn_stop", "Stop Speaking")}</span>
                        </>
                      ) : (
                        <>
                          <span>🔊</span>
                          <span>{t("chat_btn_read", "Read Aloud")}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      className="action-pill-btn"
                      onClick={() => copyMessage(m.content)}
                    >
                      <span>📋</span>
                      <span>{t("chat_btn_copy", "Copy Message")}</span>
                    </button>

                    {m.time && (
                      <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginLeft: "auto" }}>
                        {m.time}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Typing Indicator */}
          {loading && (
            <div className="chat-row bot">
              <div className="msg-sender-avatar">🌱</div>
              <div className="msg-bubble-content">
                <div className="typing-dots">
                  <div className="typing-dot" />
                  <div className="typing-dot" />
                  <div className="typing-dot" />
                </div>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Suggestion Chips */}
        <div className="chat-suggestions-area">
          <div className="chat-suggestions-title">
            {t("chat_quick_topics", "Quick Discussion Topics:")}
          </div>
          <div className="chat-chips-grid">
            {quickTopics.map((item, idx) => (
              <button
                key={idx}
                type="button"
                className="chat-suggest-chip"
                onClick={() => send(item.msg)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Floating Input Dock */}
        <div className="chat-dock-bar">
          <button
            type="button"
            className={`chat-mic-btn ${isRecording ? "recording" : ""}`}
            onClick={toggleMic}
            title={
              isRecording
                ? `Recording voice in ${currentLangLabel}... Click to stop and send`
                : `Click to speak in ${currentLangLabel}`
            }
          >
            {isRecording ? "🔴" : "🎙️"}
          </button>

          <input
            type="text"
            className="chat-dock-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !loading && send()}
            placeholder={
              recordingStatus ||
              t("chat_input_hint", "Ask anything about your Aloe vera plant...")
            }
            disabled={loading}
          />

          <button
            type="button"
            className="chat-send-btn"
            onClick={() => send()}
            disabled={loading || !input.trim()}
            title="Send Message"
          >
            ➤
          </button>
        </div>
      </div>

      {/* Scientific Research Disclaimer */}
      <p className="chat-footer-disclaimer">
        ⚠️ {t(
          "chat_disclaimer",
          "AloeMithra AI delivers vetted horticultural research guidance. For large commercial outbreaks, consult local agricultural extension specialists."
        )}
      </p>
    </div>
  );
}
