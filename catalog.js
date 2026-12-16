// The question catalog: the course's past exams and how a discussion's `ref` is named.
// Shared by the site (app.js) and the email notice (api/notify.js), so both name a question the same way.

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export const MOEDS = ["א", "ב", "ג"];
// The course's past exams, from the exam files in the Macro2027 repo: for each year and moed, its questions in order.
// A number n means questions numbered 1..n; a list gives each question's title where the exam numbers them differently.
// To add a new exam, add a line here (e.g. 2027: { "א": 7 }).
export const EXAMS = {
  2026: { "א": 7, "ב": 7, "ג": 7 },
  2025: { "א": 7, "ב": 7 },
  2024: { "א": 7, "ב": 7 },
  2023: {
    "א": ["חלק ריאלי · שאלה 1", "חלק ריאלי · שאלה 2", "חלק ריאלי · שאלה 3", "חלק ריאלי · שאלה 4", "חלק ריאלי · שאלה 5",
          "חלק מוניטרי · שאלה 1 (פיליפס)", "חלק מוניטרי · שאלה 2 (טיילור)", "חלק מוניטרי · שאלה 3", "חלק מוניטרי · שאלה 4"],
    "ב": ["חלק ריאלי · שאלה 1", "חלק ריאלי · שאלה 2", "חלק ריאלי · שאלה 3", "חלק ריאלי · שאלה 4", "חלק ריאלי · שאלה 5", "חלק ריאלי · שאלה 6",
          "חלק מוניטרי · שאלה 1 (פיליפס)", "חלק מוניטרי · שאלה 2 (טיילור)", "חלק מוניטרי · שאלה 3", "חלק מוניטרי · שאלה 4"],
  },
  2022: {
    "א": ["שאלה 1", "שאלה 2 · אמריקאיות", "הביקוש לכסף והבנק המרכזי", "מטבעות וירטואליים והיצע הכסף", "עקומת פיליפס", "מודל NKM"],
    "ב": ["שאלה 1", "שאלה 2 · אמריקאיות", "כסף והבנק המרכזי", "עקומת פיליפס", "מודל NKM"],
  },
  2021: {
    "א": ["שאלה 1", "שאלות אמריקאיות", "כסף והבנק המרכזי", "עקומת פיליפס", "מודל NKM"],
    "ב": ["שאלה 1", "שאלות אמריקאיות", "כסף והבנק המרכזי", "עקומת פיליפס", "מודל NKM"],
  },
  2020: { "א": 6, "ב": 6 },
  2019: { "א": 6, "ב": 6 },
  2018: { "א": 6, "ב": 5 },
};
export const EXAM_YEARS = Object.keys(EXAMS).map(Number).sort((a, b) => b - a);
export const examMoeds = year => EXAMS[year] ? MOEDS.filter(m => m in EXAMS[year]) : [];
export function examQuestions(year, moed) {
  const e = EXAMS[year] && EXAMS[year][moed];
  if (e == null) return null;
  return typeof e === "number" ? range(1, e).map(n => "שאלה " + n) : e;
}
export const qLabel = (year, moed, q) => { const qs = examQuestions(year, moed); return (qs && qs[q - 1]) || "שאלה " + q; };

export function refLabel(r) {
  if (!r) return "";
  if (r.type === "exam") return `מבחן ${r.year} · מועד ${r.moed}׳ · ${qLabel(r.year, r.moed, r.q)}`;
  if (r.type === "lc") return `מרכז למידה ${r.num} · שאלה ${r.q}`;
  if (r.type === "ex") return `תרגיל ${r.num} · שאלה ${r.q}`;
  return "שאלה כללית";
}
