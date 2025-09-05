
import express from "express";

const app = express();
app.use(express.json());

// ====== ENV ======
const TOKEN = process.env.WHATSAPP_TOKEN;          // from Meta: permanent access token
const PHONE_ID = process.env.WHATSAPP_PHONE_ID;    // from Meta: WhatsApp Phone Number ID
const VERIFY_TOKEN = process.env.VERIFY_TOKEN;     // any string you choose (must match dashboard)

// ====== CONFIG YOU CAN EDIT ======
const HUMAN_HANDOVER_HOURS = [9, 21]; // Dubai time 09:00–21:00
const BOOKING_LINK = process.env.BOOKING_LINK || "https://example.com/book";

// Simple knowledge base (edit bot_kb.json instead of this file)
import fs from "fs";
let KB = { en: [], ar: [] };
try {
  const data = fs.readFileSync("./bot_kb.json", "utf8");
  KB = JSON.parse(data);
} catch (e) {
  console.warn("Could not read bot_kb.json, using defaults", e.message);
  KB = {
    en: [
      {
        intent: "greeting",
        triggers: ["hi","hello","hey"],
        reply: "Hi! I’m your assistant. You can ask about services, insurance, hours, or type 'book' to schedule."
      },
      {
        intent: "services",
        triggers: ["services","what do you do","price","prices","treatments"],
        reply: "We offer: Chatbots, Voice Agents, App Development. Want to book now?",
        interactive: {
          type: "button",
          buttons: [
            { id: "book_now", title: "Book" },
            { id: "talk_human", title: "Talk to Staff" }
          ]
        }
      },
      {
        intent: "book",
        triggers: ["book","booking","appointment","schedule"],
        reply: "Tap to book now:",
        interactive: {
          type: "button",
          buttons: [
            { id: "book_now", title: "Book Appointment" },
            { id: "talk_human", title: "Talk to Staff" }
          ]
        }
      },
      {
        intent: "hours",
        triggers: ["hours","timing","open","close","opening time","closing time"],
        reply: "Hours: Sat–Thu 9am–9pm; Fri 2pm–9pm. Last appointment 30 mins before closing."
      },
      {
        intent: "location",
        triggers: ["location","address","where are you","map","maps"],
        reply: "Al Wasl Rd, Jumeirah 2, Dubai. Free parking onsite."
      },
      {
        intent: "fallback",
        triggers: [],
        reply: "I didn’t catch that. Try: services / hours / location / book. Type 'agent' to talk to a human."
      }
    ],
    ar: [
      {
        intent: "greeting",
        triggers: ["مرحبا","هلا","السلام عليكم"],
        reply: "أهلاً! اسأل عن الخدمات، التأمين، ساعات العمل، أو اكتب 'احجز'."
      },
      {
        intent: "book",
        triggers: ["احجز","حجز","موعد","جدول"],
        reply: "اضغط للحجز الآن:",
        interactive: {
          type: "button",
          buttons: [
            { id: "book_now", title: "احجز موعد" },
            { id: "talk_human", title: "تحدث مع موظف" }
          ]
        }
      }
    ]
  };
}

// ====== Helpers ======
async function sendText(to, text) {
  return fetch(`https://graph.facebook.com/v20.0/${PHONE_ID}/messages`, {
    method: "POST",
    headers: { "Authorization": `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body: text } })
  });
}

async function sendButtons(to, body, buttons) {
  return fetch(`https://graph.facebook.com/v20.0/${PHONE_ID}/messages`, {
    method: "POST",
    headers: { "Authorization": `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "interactive",
      interactive: {
        type: "button",
        body: { text: body },
        action: { buttons: buttons.map(b => ({ type: "reply", reply: { id: b.id, title: b.title } })) }
      }
    })
  });
}

function detectLang(text) {
  if (!text) return "en";
  const t = text.toLowerCase();
  if (t.includes("عربي")) return "ar";
  if (t.includes("english")) return "en";
  if (/[ء-ي]/.test(text)) return "ar";
  return "en";
}

function matchIntent(text, lang) {
  const kb = KB[lang] || KB["en"];
  const t = (text || "").toLowerCase();

  // escalation keywords
  const esc = lang === "ar" ? ["موظف","بشري","اتصل"] : ["agent","human","staff","call me"];
  if (esc.some(w => t.includes(w))) return { intent: "__human__", data: null };

  // digit quick menu (optional example for services)
  if (/^\s*[1-9]\s*$/.test(t)) {
    const map = ["Chatbots","Voice Agents","App Development"];
    const idx = parseInt(t) - 1;
    if (map[idx]) return { intent: "__svc__", data: map[idx] };
  }

  for (const item of kb) {
    if ((item.triggers || []).some(w => t.includes(w.toLowerCase()))) return { intent: item.intent, data: item };
  }
  return null;
}

function inHumanHours(date = new Date()) {
  const hourUTC = date.getUTCHours();
  const hourDXB = (hourUTC + 4 + 24) % 24; // Asia/Dubai
  return hourDXB >= HUMAN_HANDOVER_HOURS[0] && hourDXB < HUMAN_HANDOVER_HOURS[1];
}

// ====== Webhooks ======
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

app.post("/webhook", async (req, res) => {
  try {
    const entry = req.body.entry?.[0];
    const changes = entry?.changes?.[0];
    const value = changes?.value;
    const message = value?.messages?.[0];
    if (!message) return res.sendStatus(200);

    const from = message.from;

    // Button replies
    const button = message?.interactive?.button_reply;
    if (button?.id) {
      if (button.id === "book_now") {
        await sendText(from, `Great—book here: ${BOOKING_LINK}\nOr reply with your name, service, and preferred time.`);
      } else if (button.id === "talk_human") {
        if (inHumanHours()) {
          await sendText(from, "Connecting you to a coordinator now. Please share your name and preferred time.");
        } else {
          await sendText(from, "Thanks! A coordinator will reply at 9:00 AM Dubai time.");
        }
      }
      return res.sendStatus(200);
    }

    // Media acknowledgements
    if (message.image || message.document) {
      await sendText(from, "Received. Our team will review it shortly.");
      return res.sendStatus(200);
    }

    // Text handling
    const text = message.text?.body || "";
    const lang = detectLang(text);
    const match = matchIntent(text, lang);

    if (match?.intent === "__human__") {
      if (inHumanHours()) {
        await sendText(from, lang === "ar" ? "جارٍ تحويلك لموظف." : "Connecting you to a care coordinator now.");
      } else {
        await sendText(from, lang === "ar" ? "سنرد في تمام 9 صباحًا بتوقيت دبي." : "We’ll reply at 9:00 AM Dubai time.");
      }
      return res.sendStatus(200);
    }

    if (match?.intent === "__svc__") {
      await sendButtons(from, `Great—${match.data}. Would you like to book?`, [
        { id: "book_now", title: lang === "ar" ? "احجز موعد" : "Book Appointment" },
        { id: "talk_human", title: lang === "ar" ? "تحدث مع موظف" : "Talk to Staff" }
      ]);
      return res.sendStatus(200);
    }

    if (match?.data?.interactive) {
      await sendButtons(from, match.data.reply, match.data.interactive.buttons);
      return res.sendStatus(200);
    }
    if (match?.data?.reply) {
      await sendText(from, match.data.reply);
      return res.sendStatus(200);
    }

    // fallback
    const fallback = lang === "ar"       ? "لم أفهم ذلك. اكتب: الخدمات / ساعات العمل / الموقع — أو اكتب 'موظف' للتحدث مع شخص."       : "I didn’t catch that. Try: services / hours / location — or type 'agent' to talk to a human.";
    await sendText(from, fallback);
    res.sendStatus(200);
  } catch (e) {
    console.error(e);
    res.sendStatus(200);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("WhatsApp bot running on port " + PORT));
