export function formatDate(dateIso) {
  return new Date(dateIso).toLocaleDateString();
}

export function formatDateTime(dateIso) {
  return new Date(dateIso).toLocaleString();
}

export function combineDateAndTime(dateIso, timeValue = "00:00") {
  if (!dateIso) return null;
  const datePart = String(dateIso).slice(0, 10);
  const timePart = String(timeValue || "00:00").slice(0, 5) || "00:00";
  const combined = new Date(`${datePart}T${timePart}`);
  return Number.isNaN(combined.getTime()) ? null : combined;
}

export function formatRelativeMinutes(totalMinutes) {
  if (!Number.isFinite(totalMinutes)) return "now";
  if (totalMinutes < 1) return "now";
  if (totalMinutes < 60) return `in ${Math.round(totalMinutes)}m`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = Math.round(totalMinutes % 60);
  return mins ? `in ${hours}h ${mins}m` : `in ${hours}h`;
}

export function clampNumber(value, min, max, fallback) {
  const num = Number(value);
  if (Number.isNaN(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function parseCustomScale(raw) {
  return String(raw)
    .split(",")
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((entry) => {
      const [grade, range, points] = entry.split(":").map((part) => part.trim());
      const [min, max] = String(range || "")
        .split("-")
        .map((part) => Number(part));
      return {
        grade,
        min,
        max,
        points: Number(points),
      };
    })
    .filter((row) => row.grade && Number.isFinite(row.min) && Number.isFinite(row.max) && Number.isFinite(row.points));
}

export function findScaleRowByScore(score, rows) {
  if (!Number.isFinite(score)) return null;
  return rows.find((row) => score >= row.min && score <= row.max) || null;
}

export function findScaleRowByGrade(grade, rows) {
  return rows.find((row) => row.grade === grade) || null;
}

export function getRowMidScore(row) {
  return (Number(row.min) + Number(row.max)) / 2;
}

export function getWeekStart(date, offsetWeeks = 0) {
  const base = new Date(date);
  const day = base.getDay();
  const diff = (day === 0 ? -6 : 1) - day;
  base.setDate(base.getDate() + diff + offsetWeeks * 7);
  base.setHours(0, 0, 0, 0);
  return base;
}

export function formatWeekLabel(weekStart) {
  const end = new Date(weekStart);
  end.setDate(end.getDate() + 6);
  return `${weekStart.toLocaleDateString(undefined, { month: "short", day: "numeric" })} - ${end.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
}
