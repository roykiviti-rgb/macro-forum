// Emails the course mailbox when a new discussion is opened in the forum.
//
// The site calls POST /api/notify with {id} right after it creates a discussion, with the user's
// Firebase ID token in the Authorization header. The checks are done by Firestore itself, using that token:
//   1. It creates notified/{id}. firestore.rules allow this only for the discussion's own author,
//      and only once, so each discussion sends at most one email, and only its author can trigger it.
//   2. It reads discussions/{id} (an invalid token can't), and builds the email from what is stored there,
//      never from what the browser sent.
// The email goes out through Resend (resend.com). Settings (Vercel → Project → Settings → Environment Variables), see the README:
//   RESEND_API_KEY (required), NOTIFY_TO, SITE_URL (optional).
// On Resend's free plan without a domain of your own, mail can go only to the address the Resend account was opened with.

import { firebaseConfig } from "../firebase-config.js";
import { MOEDS, refLabel } from "../catalog.js";

const DOCS = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`;
const ID = /^[A-Za-z0-9_-]{1,100}$/;

// Firestore REST values → plain JS
function val(v) {
  if (!v || typeof v !== "object") return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(val);
  if ("mapValue" in v) return fields(v.mapValue.fields);
  return null;
}
function fields(f) { const o = {}; for (const [k, v] of Object.entries(f || {})) o[k] = val(v); return o; }

// the same check the site and firestore.rules make; anything else counts as a general question
function cleanRef(r) {
  const int = x => Number.isInteger(x) && x >= 1 && x <= 3000;
  if (!r || typeof r !== "object") return { type: "general" };
  if (r.type === "exam" && int(r.year) && MOEDS.includes(r.moed) && int(r.q)) return { type: "exam", year: r.year, moed: r.moed, q: r.q };
  if ((r.type === "lc" || r.type === "ex") && int(r.num) && int(r.q)) return { type: r.type, num: r.num, q: r.q };
  return { type: "general" };
}

const oneLine = (s, n) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const excerpt = (s, n) => { s = String(s || "").trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const when = new Intl.DateTimeFormat("he-IL", { timeZone: "Asia/Jerusalem", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function buildEmail(id, d) {
  const site = (process.env.SITE_URL || "https://macro-forum.vercel.app").replace(/\/+$/, "");
  const link = `${site}/#d-${id}`;
  const label = refLabel(cleanRef(d.ref));
  const subject = oneLine(d.subject, 140);
  const body = excerpt(d.body, 700);
  const imgs = Array.isArray(d.images) ? d.images.length : 0;
  const rows = [
    ["שאלה", label],
    ["נושא", subject],
    ["נכתב על ידי", oneLine(d.authorName, 100) || "—"],
    ["מתי", typeof d.createdAt === "number" ? when.format(d.createdAt) : when.format(Date.now())],
  ];
  const imgLine = imgs ? (imgs === 1 ? "יש בדיון תמונה אחת." : `יש בדיון ${imgs} תמונות.`) : "";
  const text = [
    "נפתח דיון חדש בפורום השאלות של הקורס.",
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    body,
    ...(imgLine ? ["", imgLine] : []),
    "",
    `לדיון: ${link}`,
  ].join("\n");
  const html = `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;text-align:right">
<p>נפתח דיון חדש בפורום השאלות של הקורס.</p>
<table style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="padding:2px 0 2px 12px;color:#666;white-space:nowrap">${esc(k)}</td><td style="padding:2px 0"><b>${esc(v)}</b></td></tr>`).join("")}</table>
<div style="margin:14px 0;padding:10px 14px;background:#f4f4f4;border-radius:6px;white-space:pre-wrap">${esc(body)}</div>
${imgLine ? `<p style="color:#666">${esc(imgLine)}</p>` : ""}
<p><a href="${esc(link)}">לדיון בפורום</a></p>
</div>`;
  return { subject: `שאלה חדשה בפורום: ${label} · ${subject}`, text, html };
}

export default async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: "method" }); }
  const key = process.env.RESEND_API_KEY;
  if (!key) return res.status(503).json({ error: "not configured" });

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
  const id = body && body.id;
  const auth = String(req.headers.authorization || "");
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (typeof id !== "string" || !ID.test(id)) return res.status(400).json({ error: "id" });
  if (!token || token.length > 4096) return res.status(401).json({ error: "auth" });
  const headers = { Authorization: "Bearer " + token, "Content-Type": "application/json" };

  // 1. claim the discussion: Firestore lets only its author do this, and only once
  const claim = await fetch(`${DOCS}/notified?documentId=${id}`, { method: "POST", headers, body: JSON.stringify({ fields: { at: { integerValue: String(Date.now()) } } }) });
  if (!claim.ok) return res.status(claim.status === 409 ? 200 : 403).json({ sent: false });

  // 2. read the discussion as stored
  const got = await fetch(`${DOCS}/discussions/${id}`, { headers });
  if (!got.ok) return res.status(502).json({ sent: false });
  const d = fields((await got.json()).fields);

  // 3. send
  const mail = buildEmail(id, d);
  const to = (process.env.NOTIFY_TO || "macroatutors@gmail.com").split(",").map(s => s.trim()).filter(Boolean);
  const from = process.env.NOTIFY_FROM || "פורום שאלות מאקרו <onboarding@resend.dev>";
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, ...mail }),
    });
    if (!r.ok) throw new Error(r.status + " " + (await r.text()).slice(0, 300));
  } catch (e) {
    console.error("notify: sending failed", id, e && e.message);
    return res.status(502).json({ sent: false });
  }
  return res.status(200).json({ sent: true });
}
