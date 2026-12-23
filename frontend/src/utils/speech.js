export const LANG_TO_BCP47 = {
  en: "en-US",
  kn: "kn-IN",
  hi: "hi-IN",
};

export function cleanTextForSpeech(text) {
  if (!text) return "";
  return text
    .replace(/[*#_~`>•\-]/g, " ")
    .replace(/\[NEEDS_NATIVE_REVIEW\]/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function knToPhoneticRoman(text) {
  const vowels = {
    ಅ: "a", ಆ: "aa", ಇ: "i", ಈ: "ee", ಉ: "u", ಊ: "oo", ಋ: "ru",
    ಎ: "e", ಏ: "ee", ಐ: "ai", ಒ: "o", ಓ: "oo", ಔ: "au", ಅಂ: "am", ಅಃ: "aha",
  };
  const cons = {
    ಕ: "ka", ಖ: "kha", ಗ: "ga", ಘ: "gha", ಙ: "nga",
    ಚ: "cha", ಛ: "chha", ಜ: "ja", ಝ: "jha", ಞ: "nya",
    ಟ: "ta", ಠ: "tha", ಡ: "da", ಢ: "dha", ಣ: "na",
    ತ: "ta", ಥ: "tha", ದ: "da", ಧ: "dha", ನ: "na",
    ಪ: "pa", ಫ: "pha", ಬ: "ba", ಭ: "bha", ಮ: "ma",
    ಯ: "ya", ರ: "ra", ಲ: "la", ವ: "va", ಶ: "sha", ಷ: "sha", ಸ: "sa", ಹ: "ha", ಳ: "la",
  };
  const matras = {
    "ಾ": "aa", "ಿ": "i", "ೀ": "ee", "ು": "u", "ೂ": "oo", "ೃ": "ru",
    "ೆ": "e", "ೇ": "ee", "ೈ": "ai", "ೊ": "o", "ೋ": "oo", "ೌ": "au", "ಂ": "m", "ಃ": "h",
  };

  const res = [];
  let i = 0;
  const n = text.length;

  while (i < n) {
    const c = text[i];
    if (vowels[c]) {
      res.push(vowels[c]);
    } else if (cons[c]) {
      const base = cons[c].slice(0, -1);
      if (i + 1 < n && text[i + 1] === "್") {
        res.push(base);
        i += 1;
      } else if (i + 1 < n && matras[text[i + 1]]) {
        res.push(base + matras[text[i + 1]]);
        i += 1;
      } else {
        res.push(cons[c]);
      }
    } else if (c === "ಂ") {
      res.push("m");
    } else if (c === "ಃ") {
      res.push("h");
    } else {
      res.push(c);
    }
    i += 1;
  }
  return res.join("");
}

export function findMatchingVoice(targetLang) {
  if (!("speechSynthesis" in window)) return { voice: null, isNative: false };
  const voices = window.speechSynthesis.getVoices() || [];
  if (voices.length === 0) return { voice: null, isNative: false };

  const bcp47 = targetLang === "kn" ? "kn-in" : targetLang === "hi" ? "hi-in" : "en-us";
  const prefix = targetLang === "kn" ? "kn" : targetLang === "hi" ? "hi" : "en";
  const nameKeyword = targetLang === "kn" ? "kannada" : targetLang === "hi" ? "hindi" : "english";
  const norm = (str) => (str || "").toLowerCase().replace(/_/g, "-");

  let v = voices.find((item) => norm(item.lang) === bcp47);
  if (v) return { voice: v, isNative: true };

  v = voices.find((item) => norm(item.lang).startsWith(prefix));
  if (v) return { voice: v, isNative: true };

  v = voices.find((item) => norm(item.name).includes(nameKeyword));
  if (v) return { voice: v, isNative: true };

  if (targetLang === "kn" || targetLang === "hi") {
    v = voices.find((item) => norm(item.lang) === "en-in");
    if (v) return { voice: v, isNative: false };
  }

  v = voices.find((item) => item.default) || voices[0] || null;
  return { voice: v, isNative: false };
}

export function playUtteranceSafe(utterance) {
  if (!("speechSynthesis" in window)) return;
  window._amActiveUtterance = utterance;

  try {
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
  } catch {}

  try {
    window.speechSynthesis.cancel();
  } catch {}

  setTimeout(() => {
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.warn("Speech playback error:", err);
    }
  }, 45);
}

/**
 * Web Audio API PCM WAV recorder that preserves the actual hardware sample rate
 * so browsers that ignore { sampleRate: 16000 } never produce speed-warped WAVs.
 */
export class AudioWavRecorder {
  constructor() {
    this.audioCtx = null;
    this.mediaStream = null;
    this.processor = null;
    this.buffers = [];
    this.sampleRate = 16000;
  }

  async start() {
    this.buffers = [];
    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        sampleRate: 16000,
        echoCancellation: true,
        noiseSuppression: true,
      },
    });

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    this.audioCtx = new AudioContextClass({ sampleRate: 16000 });
    this.sampleRate = this.audioCtx.sampleRate || 16000;

    const source = this.audioCtx.createMediaStreamSource(this.mediaStream);
    this.processor = this.audioCtx.createScriptProcessor(4096, 1, 1);
    this.processor.onaudioprocess = (e) => {
      const data = e.inputBuffer.getChannelData(0);
      this.buffers.push(new Float32Array(data));
    };

    source.connect(this.processor);
    this.processor.connect(this.audioCtx.destination);
  }

  async stop() {
    const sampleRate = this.audioCtx?.sampleRate || this.sampleRate || 16000;

    if (this.processor) {
      try { this.processor.disconnect(); } catch {}
      this.processor.onaudioprocess = null;
      this.processor = null;
    }
    if (this.mediaStream) {
      try {
        this.mediaStream.getTracks().forEach((track) => track.stop());
      } catch {}
      this.mediaStream = null;
    }
    if (this.audioCtx && this.audioCtx.state !== "closed") {
      try { await this.audioCtx.close(); } catch {}
      this.audioCtx = null;
    }

    const totalLen = this.buffers.reduce((acc, b) => acc + b.length, 0);
    const merged = new Float32Array(totalLen);
    let offset = 0;
    for (const b of this.buffers) {
      merged.set(b, offset);
      offset += b.length;
    }

    return this._encodeWavBlob(merged, sampleRate);
  }

  _encodeWavBlob(samples, sampleRate) {
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);

    const writeStr = (off, str) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(off + i, str.charCodeAt(i));
      }
    };

    writeStr(0, "RIFF");
    view.setUint32(4, 36 + samples.length * 2, true);
    writeStr(8, "WAVE");

    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);

    writeStr(36, "data");
    view.setUint32(40, samples.length * 2, true);

    let idx = 44;
    for (let i = 0; i < samples.length; i++) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(idx, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      idx += 2;
    }

    return new Blob([view], { type: "audio/wav" });
  }
}
