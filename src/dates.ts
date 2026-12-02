const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** "Today", "Yesterday", "Tomorrow", or a short date like "Dec 2" (year added when not this year). */
export function dayLabel(date: Date, now = new Date()): string {
  const offset = (n: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + n);
    return dayKey(d);
  };
  const key = dayKey(date);
  if (key === offset(0)) return "Today";
  if (key === offset(-1)) return "Yesterday";
  if (key === offset(1)) return "Tomorrow";
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

export function timeLabel(date: Date): string {
  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

/** Value for <input type="datetime-local"> in the viewer's time zone. */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
