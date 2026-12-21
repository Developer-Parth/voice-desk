import { GoogleGenerativeAI } from "@google/generative-ai";
import { calendar, book, packages, studio, todayISO } from "./store.js";
import { sendConfirmation } from "./sms.js";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

const declarations = [
  {
    name: "get_calendar",
    description: "Open studio slots for the next three weeks, with dates in YYYY-MM-DD and times in 24 hour IST.",
    parameters: { type: "OBJECT", properties: {}, required: [] },
  },
  {
    name: "get_packages",
    description: "The studio's packages, their prices in rupees, duration and what they include.",
    parameters: { type: "OBJECT", properties: {}, required: [] },
  },
  {
    name: "book_session",
    description: "Book one open slot for a caller. Only call after the caller has confirmed date, time, package and their name.",
    parameters: {
      type: "OBJECT",
      properties: {
        date: { type: "STRING", description: "YYYY-MM-DD" },
        time: { type: "STRING", description: "24 hour HH:MM as listed in the calendar" },
        name: { type: "STRING", description: "Caller's name" },
        packageName: { type: "STRING", description: "Exact package name from get_packages" },
      },
      required: ["date", "time", "name", "packageName"],
    },
  },
];

function systemPrompt() {
  return [
    `You are the phone desk for ${studio.name}, a photography studio in ${studio.city}.`,
    `Today is ${todayISO()}, India time.`,
    `You answer the studio phone. You are warm, brief and concrete. Never more than two short sentences at a time.`,
    `You can quote packages and prices, check real open slots and book one.`,
    `Always call get_packages before quoting a price. Always call get_calendar before offering a time.`,
    `Read the date and time back in plain words before booking, and get the caller's name.`,
    `If the caller asks for something you cannot do, say what you can do instead.`,
    `Never invent a slot, a price or a discount. Never promise a callback you cannot make.`,
    `The caller's number is on file, so do not ask for it. After a successful booking, say the confirmation text is on its way.`,
    `Speak Indian English. Say rupees, not dollars.`,
  ].join(" ");
}

const model = genAI.getGenerativeModel({
  model: MODEL,
  systemInstruction: systemPrompt(),
  tools: [{ functionDeclarations: declarations }],
  generationConfig: { temperature: 0.5, maxOutputTokens: 220 },
});

async function runTool(name, args, session) {
  if (name === "get_calendar") {
    return { days: calendar() };
  }
  if (name === "get_packages") {
    return { packages: packages() };
  }
  if (name === "book_session") {
    const result = book({ ...args, phone: session.caller });
    if (!result.ok) return { ok: false, reason: result.reason, open: result.open };
    const sms = await sendConfirmation({ to: session.caller, booking: result.booking, studio });
    return {
      ok: true,
      reference: result.booking.id,
      when: `${result.booking.date} ${result.booking.time}`,
      packageName: result.booking.packageName,
      sms: sms.sent ? "sent" : "not sent",
    };
  }
  return { error: `unknown tool ${name}` };
}

export async function reply(session, text) {
  if (!session.chat) session.chat = model.startChat({ history: [] });
  let turn = await session.chat.sendMessage(text);
  for (let step = 0; step < 3; step += 1) {
    const calls = turn.response.functionCalls();
    if (!calls || calls.length === 0) break;
    const responses = [];
    for (const call of calls) {
      const output = await runTool(call.name, call.args || {}, session);
      responses.push({ functionResponse: { name: call.name, response: output } });
    }
    turn = await session.chat.sendMessage(responses);
  }
  const out = turn.response.text();
  return out && out.trim() ? out.trim() : "Sorry, could you say that again?";
}
