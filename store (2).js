import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");
const BOOKINGS = path.join(DATA_DIR, "bookings.json");
const studio = JSON.parse(fs.readFileSync(path.join(process.cwd(), "studio.json"), "utf8")).studio;

const DAYS = 21;

function readBookings() {
  try {
    return JSON.parse(fs.readFileSync(BOOKINGS, "utf8")).bookings;
  } catch {
    return [];
  }
}

function writeBookings(bookings) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(BOOKINGS, JSON.stringify({ bookings }, null, 2));
}

export function todayISO() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function istParts(date) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  });
  return fmt.formatToParts(date).reduce((acc, part) => ({ ...acc, [part.type]: part.value }), {});
}

function isoOf(date) {
  const parts = istParts(date);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function isSunday(iso) {
  const parts = istParts(new Date(`${iso}T12:00:00+05:30`));
  return parts.weekday === "Sun";
}

export function openSlots(date) {
  if (!date || isSunday(date)) return [];
  const booked = readBookings().filter((b) => b.date === date).map((b) => b.time);
  return studio.times.filter((t) => !booked.includes(t));
}

export function calendar() {
  const days = [];
  const now = Date.now();
  for (let i = 0; i < DAYS; i++) {
    const d = isoOf(new Date(now + i * 86400000));
    const slots = openSlots(d);
    if (!slots.length) continue;
    const weekday = new Date(`${d}T12:00:00+05:30`).toLocaleDateString("en-IN", {
      weekday: "long",
      timeZone: "Asia/Kolkata",
    });
    days.push({ date: d, weekday, slots });
  }
  return days;
}

export function book({ date, time, name, phone, packageName }) {
  const slots = openSlots(date);
  if (!slots.includes(time)) {
    return { ok: false, reason: "That slot is not open", open: slots };
  }
  const bookings = readBookings();
  const booking = {
    id: `PD${Date.now().toString(36).toUpperCase()}`,
    date,
    time,
    name,
    phone,
    packageName,
    createdAt: new Date().toISOString(),
  };
  bookings.push(booking);
  writeBookings(bookings);
  return { ok: true, booking, remaining: openSlots(date) };
}

export function packages() {
  return studio.packages;
}

export { studio };
