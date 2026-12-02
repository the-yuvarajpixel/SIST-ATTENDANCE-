import test from 'node:test';
import assert from 'node:assert/strict';
import { generateTimetableIcs, getAsiaKolkataNowParts } from './icsExport';
import type { TimetableSlot } from './types';

const SAMPLE_SLOTS: TimetableSlot[] = [
  {
    id: 'slot-1',
    day: 'Mon',
    startTime: '09:00',
    endTime: '09:50',
    courseCode: 'SCSA1601',
    courseName: 'Compiler Design',
    room: 'CSE-304',
    faculty: 'Dr. R. Karthik',
    kind: 'Lecture',
  },
  {
    id: 'slot-2',
    day: 'Wed',
    startTime: '11:00',
    endTime: '12:40',
    courseCode: 'SCSA2601',
    courseName: 'Compiler Design Lab',
    room: 'Lab-2',
    faculty: 'Dr. R. Karthik',
    kind: 'Lab',
  },
];

test('generateTimetableIcs produces valid RFC 5545 calendar without RRULE when semester dates are unknown', () => {
  const { ics, eventCount, hasRecurrence } = generateTimetableIcs(SAMPLE_SLOTS, {
    referenceDate: new Date('2026-08-03T04:00:00Z'), // Monday in Asia/Kolkata
  });

  assert.equal(eventCount, 2);
  assert.equal(hasRecurrence, false);
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('TZID:Asia/Kolkata'));
  assert.ok(ics.includes('SUMMARY:Compiler Design (SCSA1601)'));
  assert.ok(ics.includes('LOCATION:CSE-304'));
  assert.ok(!ics.includes('RRULE:'), 'Must NOT generate recurring events without known validity dates');
  assert.ok(ics.includes('END:VCALENDAR'));
});

test('generateTimetableIcs includes weekly RRULE ONLY when valid semester start & end dates are supplied', () => {
  const { ics, eventCount, hasRecurrence } = generateTimetableIcs(SAMPLE_SLOTS, {
    semesterStartDate: '2026-07-15',
    semesterEndDate: '2026-11-20',
  });

  assert.equal(eventCount, 2);
  assert.equal(hasRecurrence, true);
  assert.ok(ics.includes('RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20261120T182959Z'));
  assert.ok(ics.includes('RRULE:FREQ=WEEKLY;BYDAY=WE;UNTIL=20261120T182959Z'));
});

test('getAsiaKolkataNowParts converts UTC timestamp accurately to IST (UTC+5:30)', () => {
  // 2026-08-03T03:30:00Z === Monday 09:00 IST
  const parts = getAsiaKolkataNowParts(new Date('2026-08-03T03:30:00Z'));
  assert.equal(parts.weekday, 'Mon');
  assert.equal(parts.hours, 9);
  assert.equal(parts.minutes, 0);
  assert.equal(parts.totalMinutes, 540);
});
