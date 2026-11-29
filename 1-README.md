# Voice Study Companion

A voice-first study companion for polytechnic and first-generation college
students in India who study technical subjects (electrical engineering,
computer networks, programming basics) from English textbooks while thinking
in Telugu, Hindi or another mother tongue.

The student picks a language, **speaks a doubt** (for example "what is a
transformer"), and the app **replies by voice in the same language** with a
simple explanation. A **spoken quiz** mode asks five questions out loud,
listens to the answers, and gives instant feedback and a score.

Round 2 build for the Wispr x Scaler Hackathon ("Build for Bharat").

## Run it

```bash
docker compose up
```

Then open http://localhost:3000 in Chrome or Edge (desktop or Android).

That is the only step. There are **no environment variables and no API
keys** - voice recognition and speech synthesis run in the browser through
the Web Speech API, and the explanations ship inside the app.

## What it does

- **Language pick**: English, Telugu, Hindi.
- **Ask a doubt**: tap the mic, speak a question. The app matches it against
  a bundled knowledge base of common technical concepts (transformer, Ohm's
  law, resistor, capacitor, AC/DC, computer networks, OSI model, IP address,
  database, algorithm, operating system, electric motor) and speaks a short
  explanation in the chosen language.
- **Spoken quiz**: five spoken questions per round, voice answers, keyword
  scoring, instant spoken feedback and a final score.
- **Honest fallback**: questions outside the bundled topics get a clear "I
  don't know this one yet" reply instead of a made-up answer.

## How it works

| Piece | Where it runs | Notes |
| --- | --- | --- |
| Speech-to-text | Browser `SpeechRecognition` (`te-IN`, `hi-IN`, `en-IN`) | Needs Chrome/Edge and an internet connection on most platforms |
| Answer matching | Browser JavaScript over `knowledge.json` | Keyword matching, fully offline once loaded |
| Text-to-speech | Browser `speechSynthesis`, language-matched voice | Voice availability depends on the device; Chrome ships `hi-IN` and `te-IN` voices on most installs |
| Web server | Python 3 standard library (`server.py`) | Serves the page and the knowledge JSON, nothing else |

## Honest limitations

- The app answers from a **fixed set of bundled topics**. It is a working
  prototype of the core flow (voice in -> explanation out -> spoken quiz),
  not a general AI tutor.
- Speech recognition for Telugu and Hindi requires a browser that supports
  those locales (Chrome on Android/desktop works; Safari does not support
  the recognition API used here).
- Spoken output uses the device's installed voices; if a Telugu voice is
  missing, Chrome's built-in voices cover it on most systems.

## Project layout

```
server.py            zero-dependency Python web server (port 3000)
knowledge.json       bundled concepts: keywords + explanations in en/te/hi
index.html           single-page app
app.js               voice logic, matching, quiz (all client-side)
style.css            styling
Dockerfile           python:3.12-slim, no pip installs
docker-compose.yml   exposes port 3000
```
