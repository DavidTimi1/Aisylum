export interface CalendarDeadlineEvent {
  id: string;
  title: string;
  dueDateISO: string; // YYYY-MM-DD
  actionRequired: string;
  verbatimQuote?: string;
}

function formatICSDate(isoDateStr: string): string {
  // Parse YYYY-MM-DD or fallback to 7 days from now
  const match = isoDateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[1]}${match[2]}${match[3]}T090000`;
  }
  const parsed = new Date(isoDateStr);
  if (!Number.isNaN(parsed.getTime())) {
    const yyyy = parsed.getFullYear();
    const mm = String(parsed.getMonth() + 1).padStart(2, "0");
    const dd = String(parsed.getDate()).padStart(2, "0");
    return `${yyyy}${mm}${dd}T090000`;
  }
  const fallback = new Date(Date.now() + 7 * 86400 * 1000);
  const yyyy = fallback.getFullYear();
  const mm = String(fallback.getMonth() + 1).padStart(2, "0");
  const dd = String(fallback.getDate()).padStart(2, "0");
  return `${yyyy}${mm}${dd}T090000`;
}

function escapeICSText(str: string): string {
  return str
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

export function generateICSContent(events: CalendarDeadlineEvent[]): string {
  const nowStamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");

  const vevents = events.map((ev, index) => {
    const dtStart = formatICSDate(ev.dueDateISO);
    const dtEnd = dtStart.replace(/T090000$/, "T100000");
    const description = ev.verbatimQuote
      ? `${ev.actionRequired}\n\nSource sentence from letter: "${ev.verbatimQuote}"\n\nGenerated locally by Aisylum (Verify with issuing office).`
      : `${ev.actionRequired}\n\nGenerated locally by Aisylum (Verify with issuing office).`;

    return [
      "BEGIN:VEVENT",
      `UID:aisylum-${Date.now()}-${index}@local.device`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${escapeICSText(ev.title)}`,
      `DESCRIPTION:${escapeICSText(description)}`,
      "STATUS:CONFIRMED",
      "BEGIN:VALARM",
      "TRIGGER:-PT72H",
      "ACTION:DISPLAY",
      `DESCRIPTION:3-Day Reminder: ${escapeICSText(ev.title)}`,
      "END:VALARM",
      "BEGIN:VALARM",
      "TRIGGER:-PT24H",
      "ACTION:DISPLAY",
      `DESCRIPTION:Tomorrow: ${escapeICSText(ev.title)}`,
      "END:VALARM",
      "END:VEVENT",
    ].join("\r\n");
  });

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Aisylum//Local Offline Calendar Export//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...vevents,
    "END:VCALENDAR",
  ].join("\r\n");
}

export function downloadICSFile(
  events: CalendarDeadlineEvent[],
  filename = "aisylum-deadlines.ics"
): void {
  const content = generateICSContent(events);
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

