/* Voice Study Companion - all voice work happens here in the browser.
 *
 * Speech recognition: Web Speech API (SpeechRecognition / webkit prefix).
 * Spoken answers: speechSynthesis, language-matched voice.
 * Answer engine: a fixed, bundled knowledge base of common technical
 * concepts with keyword matching in three languages. It does NOT generate
 * answers to arbitrary questions - out-of-scope questions get an honest
 * "I don't know this one yet" reply in the chosen language.
 */

"use strict";

const LOCALES = {
  en: { recog: "en-IN", speech: "en-IN", label: "English" },
  te: { recog: "te-IN", speech: "te-IN", label: "తెలుగు" },
  hi: { recog: "hi-IN", speech: "hi-IN", label: "हिन्दी" },
};

const UI = {
  en: {
    tagline: "Ask your technical doubts by voice, in your own language.",
    micIdle: "Tap and speak your doubt",
    micListening: "Listening... speak now",
    heardNothing: "I did not catch that. Please try again, a little louder.",
    unknown: "I do not know this one yet. Try one of the topics below, like transformer or Ohm's law.",
    youSaid: "You said",
    quizStart: "Starting the quiz. I will ask five questions. Answer by voice after each one.",
    quizQuestionPrefix: "Question",
    quizRight: "Correct!",
    quizWrong: "Not quite.",
    quizScore: "Your score",
    quizDone: "Quiz finished.",
    quizListen: "Listening for your answer...",
    noSupport: "This browser has no speech recognition. Please use Chrome or Edge on desktop or Android.",
    topicsIntro: "Topics I know",
  },
  te: {
    tagline: "మీ సాంకేతిక సందేహాలను మీ స్వంత భాషలో, గళంతో అడగండి.",
    micIdle: "టాప్ చేసి మీ సందేహాన్ని మాట్లాడండి",
    micListening: "వింటున్నాను... ఇప్పుడు మాట్లాడండి",
    heardNothing: "నాకు వినిపించలేదు. దయచేసి కొంచెం గట్టిగా మళ్ళీ ప్రయత్నించండి.",
    unknown: "ఇది నాకు ఇంకా తెలియదు. క్రింది అంశాల్లో ఒకటి ప్రయత్నించండి, ఉదాహరణకు ట్రాన్స్‌ఫార్మర్ లేదా ఓమ్ నియమం.",
    youSaid: "మీరు అన్నది",
    quizStart: "క్విజ్ ప్రారంభిస్తున్నాను. ఐదు ప్రశ్నలు అడుతాను. ప్రతి ప్రశ్న తర్వాత గళంతో సమాధానం చెప్పండి.",
    quizQuestionPrefix: "ప్రశ్న",
    quizRight: "సరైనది!",
    quizWrong: "అది సరికాదు.",
    quizScore: "మీ స్కోరు",
    quizDone: "క్విజ్ పూర్తయింది.",
    quizListen: "మీ సమాధానం కోసం వింటున్నాను...",
    noSupport: "ఈ బ్రౌజర్‌లో స్పీచ్ రెకగ్నిషన్ లేదు. దయచేసి డెస్క్‌టాప్ లేదా ఆండ్రాయిడ్‌లో Chrome లేదా Edge వాడండి.",
    topicsIntro: "నాకు తెలిసిన అంశాలు",
  },
  hi: {
    tagline: "अपने तकनीकी सवाल अपनी भाषा में, आवाज़ से पूछें।",
    micIdle: "टैप करें और अपना सवाल बोलें",
    micListening: "सुन रहा हूँ... अब बोलिए",
    heardNothing: "मुझे सुनाई नहीं दिया। कृपया थोड़ा ऊँचा दोबारा कहें।",
    unknown: "यह मुझे अभी नहीं आता। नीचे दिए विषयों में से एक पूछें, जैसे ट्रांसफॉर्मर या ओम का नियम।",
    youSaid: "आपने कहा",
    quizStart: "क्विज़ शुरू कर रहा हूँ। मैं पाँच सवाल पूछूँगा। हर सवाल के बाद आवाज़ से जवाब दें।",
    quizQuestionPrefix: "सवाल",
    quizRight: "सही!",
    quizWrong: "यह सही नहीं है।",
    quizScore: "आपका स्कोर",
    quizDone: "क्विज़ खत्म।",
    quizListen: "आपके जवाब का इंतज़ार...",
    noSupport: "इस ब्राउज़र में स्पीच रिकग्निशन नहीं है। कृपया डेस्कटॉप या Android पर Chrome या Edge इस्तेमाल करें।",
    topicsIntro: "मुझे आने वाले विषय",
  },
};

const state = {
  lang: "en",
  knowledge: [],
  recognizing: false,
  quizActive: false,
};

const $ = (id) => document.getElementById(id);

/* ---------- knowledge ---------- */

async function loadKnowledge() {
  // works behind the Python server (/api/knowledge) and on plain static
// hosting such as GitHub Pages (knowledge.json beside index.html)
  let res = await fetch("/api/knowledge").catch(() => null);
  if (!res || !res.ok) res = await fetch("knowledge.json");
  state.knowledge = await res.json();
  renderTopicChips();
}

function conceptTitle(item) {
  const kw = item.keywords.find((k) => /^[a-z ']+$/i.test(k));
  return kw ? kw.replace(/\b\w/g, (c) => c.toUpperCase()) : item.id;
}

function renderTopicChips() {
  const box = $("topic-chips");
  box.innerHTML = "";
  const intro = document.createElement("span");
  intro.className = "hint";
  intro.textContent = UI[state.lang].topicsIntro + ": ";
  box.appendChild(intro);
  for (const item of state.knowledge) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.textContent = conceptTitle(item);
    chip.addEventListener("click", () => answerConcept(item));
    box.appendChild(chip);
  }
}

function findConcept(transcript) {
  const text = transcript.toLowerCase();
  let best = null;
  let bestHits = 0;
  for (const item of state.knowledge) {
    const hits = item.keywords.filter((k) => text.includes(k.toLowerCase())).length;
    if (hits > bestHits) {
      best = item;
      bestHits = hits;
    }
  }
  return best;
}

/* ---------- speech output ---------- */

function pickVoice(locale) {
  const voices = window.speechSynthesis ? speechSynthesis.getVoices() : [];
  const langPrefix = locale.split("-")[0];
  return (
    voices.find((v) => v.lang === locale) ||
    voices.find((v) => v.lang && v.lang.startsWith(langPrefix)) ||
    null
  );
}

function speak(text, { onend } = {}) {
  return new Promise((resolve) => {
    if (!window.speechSynthesis) {
      resolve();
      return;
    }
    speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const locale = LOCALES[state.lang].speech;
    utter.lang = locale;
    const voice = pickVoice(locale);
    if (voice) utter.voice = voice;
    utter.rate = 0.95;
    utter.onend = () => {
      if (onend) onend();
      resolve();
    };
    utter.onerror = () => resolve();
    speechSynthesis.speak(utter);
  });
}

/* ---------- speech input ---------- */

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

function listenOnce() {
  return new Promise((resolve) => {
    if (!Recognition) {
      resolve(null);
      return;
    }
    const rec = new Recognition();
    rec.lang = LOCALES[state.lang].recog;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    let settled = false;
    const done = (value) => {
      if (!settled) {
        settled = true;
        state.recognizing = false;
        paintMic();
        resolve(value);
      }
    };
    rec.onresult = (event) => done(event.results[0][0].transcript);
    rec.onerror = () => done(null);
    rec.onend = () => done(null);
    state.recognizing = true;
    paintMic();
    rec.start();
  });
}

/* ---------- ask-a-doubt flow ---------- */

function answerConcept(item) {
  const answerBox = $("answer-box");
  const title = conceptTitle(item);
  const text = item.explanation[state.lang] || item.explanation.en;
  answerBox.innerHTML = "";
  const head = document.createElement("p");
  head.className = "topic-name";
  head.textContent = title;
  const body = document.createElement("p");
  body.textContent = text;
  answerBox.appendChild(head);
  answerBox.appendChild(body);
  speak(text);
}

async function handleDoubt() {
  if (state.recognizing || state.quizActive) return;
  const transcript = await listenOnce();
  const heard = $("heard-text");
  if (!transcript) {
    heard.textContent = UI[state.lang].heardNothing;
    speak(UI[state.lang].heardNothing);
    return;
  }
  heard.textContent = UI[state.lang].youSaid + ': "' + transcript + '"';
  const item = findConcept(transcript);
  if (item) {
    answerConcept(item);
  } else {
    const msg = UI[state.lang].unknown;
    $("answer-box").textContent = msg;
    speak(msg);
  }
}

/* ---------- quiz flow ---------- */

function scoreAnswer(item, transcript) {
  const text = transcript.toLowerCase();
  return item.answer_keywords.some((k) => text.includes(k.toLowerCase()));
}

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function addQuizLine(html, cls) {
  const li = document.createElement("li");
  if (cls) li.className = cls;
  li.innerHTML = html;
  $("quiz-log").appendChild(li);
}

async function runQuiz() {
  if (state.quizActive) return;
  const t = UI[state.lang];
  state.quizActive = true;
  $("quiz-btn").disabled = true;
  $("quiz-log").innerHTML = "";
  $("quiz-score").textContent = "";

  await speak(t.quizStart);
  const picked = shuffle(state.knowledge).slice(0, 5);
  let score = 0;

  for (let i = 0; i < picked.length; i++) {
    const item = picked[i];
    const q = item.quiz_question[state.lang] || item.quiz_question.en;
    addQuizLine("<b>" + t.quizQuestionPrefix + " " + (i + 1) + ":</b> " + q);
    await speak(t.quizQuestionPrefix + " " + (i + 1) + ". " + q);
    $("heard-text").textContent = t.quizListen;
    const answer = await listenOnce();
    $("heard-text").textContent = "";
    if (answer && scoreAnswer(item, answer)) {
      score++;
      addQuizLine(t.quizRight + " (" + answer + ")", "right");
      await speak(t.quizRight);
    } else {
      const said = answer || "...";
      addQuizLine(t.quizWrong + " (" + said + ")", "wrong");
      const correct = item.explanation[state.lang] || item.explanation.en;
      await speak(t.quizWrong + " " + correct);
    }
  }

  const scoreText = t.quizScore + ": " + score + " / 5";
  $("quiz-score").textContent = scoreText;
  await speak(t.quizDone + " " + scoreText);
  state.quizActive = false;
  $("quiz-btn").disabled = false;
}

/* ---------- UI wiring ---------- */

function paintMic() {
  const btn = $("mic-btn");
  btn.classList.toggle("listening", state.recognizing);
  $("mic-label").textContent = state.recognizing
    ? UI[state.lang].micListening
    : UI[state.lang].micIdle;
}

function setLanguage(lang) {
  state.lang = lang;
  document.querySelectorAll(".lang-btn").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.lang === lang));
  });
  $("tagline").textContent = UI[lang].tagline;
  $("heard-text").textContent = "";
  $("answer-box").innerHTML = "";
  $("quiz-log").innerHTML = "";
  $("quiz-score").textContent = "";
  paintMic();
  renderTopicChips();
}

function checkSupport() {
  const hint = $("speech-support-hint");
  if (!Recognition) {
    hint.textContent = UI.en.noSupport;
    $("mic-btn").disabled = true;
    $("quiz-btn").disabled = true;
    return;
  }
  hint.textContent = "";
  if (window.speechSynthesis) {
    speechSynthesis.getVoices(); // warm up voice list on some browsers
  }
}

function init() {
  document.querySelectorAll(".lang-btn").forEach((b) =>
    b.addEventListener("click", () => setLanguage(b.dataset.lang))
  );
  $("mic-btn").addEventListener("click", handleDoubt);
  $("quiz-btn").addEventListener("click", runQuiz);
  checkSupport();
  setLanguage("en");
  loadKnowledge();
}

document.addEventListener("DOMContentLoaded", init);
