import { normalizeAttendanceEndDate } from '../core/attendance';
import {
  validateAttendance,
  validateProfile,
  validateResults,
  validateTimetable,
} from '../core/schemas';
import type {
  AttendanceSubject,
  FeeRecord,
  ResultsPayload,
  StudentProfile,
  SubjectCaeMark,
  TimetableSlot,
} from '../core/types';
import type { StoredSession } from '../auth/session';
import {
  fetchLiveAttendance,
  fetchLiveProfile,
  fetchLiveResults,
  fetchLiveTimetable,
} from '../server/liveAdapters';
import {
  buildMockAttendance,
  buildMockProfile,
  buildMockResults,
  buildMockTimetable,
} from '../server/mockData';

/**
 * Proposed read-only demo fee ledger (clearly marked as proposed/demo until verified against an authorized ERP fees API).
 */
export function buildDemoFeeRecords(registerNumber: string): FeeRecord[] {
  const regSuffix = registerNumber.slice(-4) || '0482';
  return [
    {
      id: `fee-tuition-sem6-${regSuffix}`,
      description: 'Semester VI Tuition & Laboratory Fee',
      academicTerm: '2025–2026 Even Semester',
      amountInr: 122500,
      paidInr: 122500,
      outstandingInr: 0,
      status: 'Paid',
      dueDate: '2026-01-15',
      receiptRef: `SIST-REC-2026-${regSuffix}`,
    },
    {
      id: `fee-exam-sem6-${regSuffix}`,
      description: 'End Semester Examination Fee (6 Theory + 2 Lab)',
      academicTerm: '2025–2026 Even Semester',
      amountInr: 3600,
      paidInr: 0,
      outstandingInr: 3600,
      status: 'Pending',
      dueDate: '2026-04-20',
    },
    {
      id: `fee-bus-sem6-${regSuffix}`,
      description: 'Campus Transport / Amenities Maintenance',
      academicTerm: '2025–2026 Even Semester',
      amountInr: 18000,
      paidInr: 18000,
      outstandingInr: 0,
      status: 'Paid',
      dueDate: '2026-01-20',
      receiptRef: `SIST-TRN-2026-${regSuffix}`,
    },
  ];
}

export async function getErpStudentProfile(session: StoredSession): Promise<StudentProfile> {
  const raw =
    session.mode === 'live'
      ? await fetchLiveProfile(session)
      : buildMockProfile(session.registerNumber, session.name, session.erpRole ?? 'student');
  const validated = validateProfile(raw);
  return {
    ...validated,
    erpConnected: Boolean(session.erpToken),
    lmsConnected: Boolean(session.lmsToken),
  };
}

export async function getErpAttendance(
  session: StoredSession,
  endDate?: string
): Promise<AttendanceSubject[]> {
  const effectiveEndDate = normalizeAttendanceEndDate(endDate);
  const raw =
    session.mode === 'live'
      ? await fetchLiveAttendance(session, { endDate: effectiveEndDate })
      : buildMockAttendance(effectiveEndDate);
  return validateAttendance(raw);
}

export async function getErpTimetable(session: StoredSession): Promise<TimetableSlot[]> {
  const raw =
    session.mode === 'live' ? await fetchLiveTimetable(session) : buildMockTimetable();
  return validateTimetable(raw);
}

export async function getErpResults(session: StoredSession): Promise<ResultsPayload> {
  const raw = session.mode === 'live' ? await fetchLiveResults(session) : buildMockResults();
  return validateResults(raw);
}

export async function getErpMarks(session: StoredSession): Promise<{
  currentSemester: number;
  caeMarks: SubjectCaeMark[];
  results: ResultsPayload;
}> {
  const results = await getErpResults(session);
  return {
    currentSemester: results.currentSemester,
    caeMarks: results.caeMarks ?? [],
    results,
  };
}

export async function getErpFees(session: StoredSession): Promise<{
  fees: FeeRecord[];
  verifiedLiveEndpoint: boolean;
  notice: string;
}> {
  if (session.mode === 'live') {
    // No publicly verified live ERP fees API endpoint exists; never fabricate upstream endpoints or payment gateways.
    return {
      fees: [],
      verifiedLiveEndpoint: false,
      notice:
        'Read-only fees integration requires an officially verified Sathyabama ERP fees endpoint. Check erp.sathyabama.ac.in directly for official fee receipts and balances.',
    };
  }

  return {
    fees: buildDemoFeeRecords(session.registerNumber),
    verifiedLiveEndpoint: false,
    notice:
      'Demo Mode: Showing proposed read-only fee ledger fields. Official payments and receipts should always be verified on erp.sathyabama.ac.in.',
  };
}
