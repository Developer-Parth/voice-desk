import twilio from "twilio";

const client =
  process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN
    ? twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN)
    : null;

export async function sendConfirmation({ to, booking, studio }) {
  if (!client || !process.env.TWILIO_NUMBER || !to) {
    return { sent: false, reason: "twilio not configured" };
  }
  const when = new Date(`${booking.date}T${booking.time}:00+05:30`).toLocaleString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  const body = `${studio.name}: your ${booking.packageName} is booked for ${when}. Ref ${booking.id}. Reply on this number to change it.`;
  try {
    const message = await client.messages.create({ from: process.env.TWILIO_NUMBER, to, body });
    return { sent: true, sid: message.sid };
  } catch (error) {
    return { sent: false, reason: error.message };
  }
}
