# voice-desk

**A phone number that answers, sells and books.** Call it, talk like a person, and walk away with a slot and a confirmation text.

![node](https://img.shields.io/badge/node-20-3c873a)
![twilio](https://img.shields.io/badge/twilio-conversation%20relay-f22f46)
![gemini](https://img.shields.io/badge/gemini-function%20calling-4285f4)
![deploy](https://img.shields.io/badge/deploy-render-46e3b7)

Built for the Twilio Voice AI Hackathon, Track 1.

## What it does

A photography studio misses calls all day. This is the line that picks up instead.

- Answers with the studio's name and asks what the caller needs
- Quotes real packages and prices, never an invented one
- Checks the actual open slots for the next three weeks
- Reads the date and time back, takes a name, books the slot
- Sends the caller a confirmation SMS with a reference number
- Survives interruptions: if the caller talks over it, it stops and listens

## How a call moves

```
caller dials the Twilio number
        |
        v
POST /twiml  ->  <ConversationRelay> opens a websocket to /ws
        |
        v
speech to text  ->  transcript (caller, last)  ->  Gemini with tools
        |                                              |
        |                       get_packages / get_calendar / book_session
        |                                              |
        v                                              v
text tokens back to Twilio  <-  spoken answer  <-  slot booked + SMS sent
```

## Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Voice | Twilio Conversation Relay | one websocket, no media plumbing |
| Speech | Twilio managed STT and TTS | keeps the server to text |
| Brain | Gemini with function calling | tool calls over a plain chat loop |
| State | a JSON file | a studio has five slots a day, not a database problem |
| Host | Render | long lived websocket, free tier |

## Run it

```bash
npm install
cp .env.example .env
npm start
```

Fill `.env`:

| Key | What it is |
| --- | --- |
| `PUBLIC_HOST` | the host Render gives you, without `https://` |
| `GEMINI_API_KEY` | free key from Google AI Studio |
| `TWILIO_ACCOUNT_SID` | from the Twilio console |
| `TWILIO_AUTH_TOKEN` | from the Twilio console |
| `TWILIO_NUMBER` | the number the studio answers on |

Then point the number's voice webhook at `https://PUBLIC_HOST/twiml`, method POST, and call it.

`GET /health` shows the next open day and its slots, so you can check the calendar without a phone.

## Demo script

1. Call the number, ask "what do you charge for a couple shoot?"
2. Ask for Saturday evening.
3. Give a name, hear the booking read back.
4. The confirmation SMS lands on the caller's phone with a reference.
5. Call again and ask for the same slot: it is gone.

## Layout

```
server.js    express, twiml, the conversation relay websocket
agent.js     gemini chat loop, tool declarations, tool execution
store.js     packages, slot calendar, bookings
sms.js       the confirmation text
studio.json  the studio: name, hours, packages, slot times
data/        bookings, written at runtime
```
