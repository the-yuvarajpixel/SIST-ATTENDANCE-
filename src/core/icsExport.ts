import type { TimetableSlot, Weekday } from './types';

export interface IcsExportOptions {
  /** Calendar display name */
  calendarName?: string;
  /** Optional semester start date (YYYY-MM-DD). Only creates RRULE recurrence when both start & end are valid. */
  semesterStartDate?: string;
  /** Optional semester end date (YYYY-MM-DD). Only creates RRULE recurrence when both start & end are valid. */
  semesterEndDate?: string;
  /** Reference date used when exporting single upcoming occurrences without semester bounds */
  referenceDate?: Date;
}

const WEEKDAY_TO_JS: Record<Weekday, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const WEEKDAY_TO_ICAL: Record<Weekday, string> = {
  Mon: 'MO',
  Tue: 'TU',
  Wed: 'WE',
  Thu: 'TH',
  Fri: 'FR',
  Sat: 'SA',
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatIcsLocalDateTime(year: number, month: number, day: number, hhmm: string): string {
  const [hRaw, mRaw] = hhmm.split(':').map(Number);
  const h = Number.isFinite(hRaw) ? Math.max(0, Math.min(23, Math.trunc(hRaw))) : 9;
  const m = Number.isFinite(mRaw) ? Math.max(0, Math.min(59, Math.trunc(mRaw))) : 0;
  return `${year}${pad2(month)}${pad2(day)}T${pad2(h)}${pad2(m)}00`;
}

function formatIcsUtcStamp(date: Date): string {
  return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}T${pad2(
    date.getUTCHours()
  )}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`;
}

function parseIsoDateParts(iso: string | undefined): { y: number; m: number; d: number } | null {
  if (!iso || !ISO_DATE_RE.test(iso.trim())) return null;
  const [y, m, d] = iso.trim().split('-').map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (
    probe.getUTCFullYear() !== y ||
    probe.getUTCMonth() !== m - 1 ||
    probe.getUTCDate() !== d
  ) {
    return null;
  }
  return { y, m, d };
}

function findFirstDateForWeekday(
  anchor: { y: number; m: number; d: number },
  weekday: Weekday
): { y: number; m: number; d: number } {
  const targetDow = WEEKDAY_TO_JS[weekday];
  const base = new Date(Date.UTC(anchor.y, anchor.m - 1, anchor.d));
  const currentDow = base.getUTCDay();
  const delta = (targetDow - currentDow + 7) % 7;
  base.setUTCDate(base.getUTCDate() + delta);
  return {
    y: base.getUTCFullYear(),
    m: base.getUTCMonth() + 1,
    d: base.getUTCDate(),
  };
}

/**
 * Returns the current date/time components in the Asia/Kolkata (IST, UTC+5:30) timezone.
 */
export function getAsiaKolkataNowParts(now: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  weekday: Weekday | null;
  hours: number;
  minutes: number;
  totalMinutes: number;
  formattedDate: string;
} {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const year = Number(get('year')) || now.getUTCFullYear();
  const month = Number(get('month')) || now.getUTCMonth() + 1;
  const day = Number(get('day')) || now.getUTCDate();
  const hours = Number(get('hour')) % 24;
  const minutes = Number(get('minute')) || 0;
  const wkRaw = get('weekday').slice(0, 3);
  const weekday: Weekday | null =
    wkRaw === 'Mon' ||
    wkRaw === 'Tue' ||
    wkRaw === 'Wed' ||
    wkRaw === 'Thu' ||
    wkRaw === 'Fri' ||
    wkRaw === 'Sat'
      ? wkRaw
      : null;

  const formattedDate = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(now);

  return {
    year,
    month,
    day,
    weekday,
    hours,
    minutes,
    totalMinutes: hours * 60 + minutes,
    formattedDate,
  };
}

/**
 * Generates an RFC 5545 compliant ICS calendar file for the student's timetable in Asia/Kolkata.
 * Only attaches weekly RRULE recurrence when BOTH semesterStartDate and semesterEndDate are
 * explicitly supplied and valid (with end >= start).
 */
export function generateTimetableIcs(
  slots: TimetableSlot[],
  options: IcsExportOptions = {}
): { ics: string; eventCount: number; hasRecurrence: boolean } {
  const calName = options.calendarName?.trim() || 'SIST Student Portal Timetable';
  const refDate = options.referenceDate ?? new Date();
  const dtStamp = formatIcsUtcStamp(refDate);

  const startParts = parseIsoDateParts(options.semesterStartDate);
  const endParts = parseIsoDateParts(options.semesterEndDate);
  const hasRecurrence = Boolean(
    startParts &&
      endParts &&
      Date.UTC(endParts.y, endParts.m - 1, endParts.d) >=
        Date.UTC(startParts.y, startParts.m - 1, startParts.d)
  );

  const istNow = getAsiaKolkataNowParts(refDate);
  const anchor = startParts ?? { y: istNow.year, m: istNow.month, d: istNow.day };
  const untilUtc =
    hasRecurrence && endParts
      ? `${endParts.y}${pad2(endParts.m)}${pad2(endParts.d)}T182959Z`
      : null;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SIST Student Portal//Timetable Export//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calName)}`,
    'X-WR-TIMEZONE:Asia/Kolkata',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Kolkata',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0530',
    'TZOFFSETTO:+0530',
    'TZNAME:IST',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];

  let eventCount = 0;

  for (const slot of slots) {
    if (!slot.day || !slot.startTime || !slot.endTime || !slot.courseName) continue;
    const firstDate = findFirstDateForWeekday(anchor, slot.day);
    const dtStart = formatIcsLocalDateTime(firstDate.y, firstDate.m, firstDate.d, slot.startTime);
    const dtEnd = formatIcsLocalDateTime(firstDate.y, firstDate.m, firstDate.d, slot.endTime);
    const summary = `${slot.courseName} (${slot.courseCode})`;
    const description = [
      `Course Code: ${slot.courseCode}`,
      `Type: ${slot.kind}`,
      slot.faculty ? `Faculty: ${slot.faculty}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    const safeUid = `${slot.id.replace(/[^A-Za-z0-9_-]/g, '')}-${slot.day}@sist-student-portal`;

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${safeUid}`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART;TZID=Asia/Kolkata:${dtStart}`);
    lines.push(`DTEND;TZID=Asia/Kolkata:${dtEnd}`);
    if (hasRecurrence && untilUtc) {
      lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${WEEKDAY_TO_ICAL[slot.day]};UNTIL=${untilUtc}`);
    }
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    if (slot.room) {
      lines.push(`LOCATION:${escapeIcsText(slot.room)}`);
    }
    lines.push(`DESCRIPTION:${escapeIcsText(description)}`);
    lines.push('END:VEVENT');
    eventCount += 1;
  }

  lines.push('END:VCALENDAR');
  return {
    ics: `${lines.join('\r\n')}\r\n`,
    eventCount,
    hasRecurrence,
  };
}
