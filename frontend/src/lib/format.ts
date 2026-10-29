const pad = (n: number) => String(n).padStart(2, "0");

/** dd.mm.yyyy[, hh:mm] — same in ky and ru; browsers render ky-KG month names inconsistently. */
export function formatDate(iso: string, withTime = true) {
  const d = new Date(iso);
  const date = `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
  return withTime ? `${date}, ${pad(d.getHours())}:${pad(d.getMinutes())}` : date;
}
