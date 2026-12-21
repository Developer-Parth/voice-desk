import express from "express";
import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { reply } from "./agent.js";
import { calendar, studio } from "./store.js";

const app = express();
app.use(express.urlencoded({ extended: false }));

const host = process.env.PUBLIC_HOST || "localhost:8080";

function xml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

app.get("/", (_req, res) => {
  res.type("text/plain").send("voice-desk is up");
});

app.get("/health", (_req, res) => {
  const days = calendar();
  res.json({ ok: true, openDays: days.length, next: days[0] || null });
});

app.post("/twiml", (req, res) => {
  const caller = req.body.From || "";
  const greeting = `Thanks for calling ${studio.name}. This is the studio line. Are you calling about a shoot?`;
  res.type("text/xml").send(
    `<?xml version="1.0" encoding="UTF-8"?>` +
      `<Response><Connect>` +
      `<ConversationRelay url="wss://${xml(host)}/ws" welcomeGreeting="${xml(greeting)}" ttsProvider="Google" voice="en-IN-Wavenet-D" language="en-IN" transcriptionProvider="Deepgram" speechModel="nova-3-general" interruptByDtmf="true">` +
      `<Parameter name="caller" value="${xml(caller)}"/>` +
      `</ConversationRelay></Connect></Response>`
  );
});

const server = createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });

function speak(ws, session, text) {
  const parts = text.match(/[^.!?]+[.!?]?/g) || [text];
  parts.forEach((part, index) => {
    if (session.aborted || ws.readyState !== ws.OPEN) return;
    ws.send(JSON.stringify({ type: "text", token: part.trim() + " ", last: index === parts.length - 1 }));
  });
}

wss.on("connection", (ws) => {
  const session = { chat: null, caller: "", aborted: false };

  ws.on("message", async (raw) => {
    let message;
    try {
      message = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (message.type === "setup") {
      session.caller = message.customParameters?.caller || message.from || "";
      return;
    }
    if (message.type === "interrupt") {
      session.aborted = true;
      return;
    }
    if (message.type !== "transcript" || message.role !== "caller" || !message.last) return;

    const heard = (message.text || "").trim();
    if (!heard) return;
    session.aborted = false;

    try {
      const answer = await reply(session, heard);
      speak(ws, session, answer);
    } catch (error) {
      console.error("turn failed", error.message);
      speak(ws, session, "Sorry, the line dropped that. Could you say it once more?");
    }
  });

  ws.on("close", () => {
    session.chat = null;
  });
});

const port = process.env.PORT || 8080;
server.listen(port, () => {
  console.log(`voice-desk listening on ${port}, relay at wss://${host}/ws`);
});
