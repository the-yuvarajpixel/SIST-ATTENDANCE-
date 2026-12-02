import type { GradeLetter, ResultsPayload, SemesterResult } from './types';

/**
 * Sathyabama Institute of Science and Technology (Regulations 2019 & 2023)
 * official letter grade scale and grade points.
 */
export type SistGradeLetter =
  | 'A++'
  | 'A+'
  | 'B++'
  | 'B+'
  | 'C'
  | 'RA'
  | 'AAA'
  | 'W'
  | 'ABS';

export const SIST_GRADE_POINTS: Record<SistGradeLetter, number> = {
  'A++': 10,
  'A+': 9,
  'B++': 8,
  'B+': 7,
  C: 6,
  RA: 0,
  AAA: 0,
  W: 0,
  ABS: 0,
};

export const SIST_ORDERED_GRADES: SistGradeLetter[] = [
  'A++',
  'A+',
  'B++',
  'B+',
  'C',
  'RA',
  'AAA',
  'W',
  'ABS',
];

export const SIST_PASSING_GRADES: ReadonlySet<SistGradeLetter> = new Set([
  'A++',
  'A+',
  'B++',
  'B+',
  'C',
]);

export const SIST_FAIL_OR_EXCLUDED_GRADES: ReadonlySet<SistGradeLetter> = new Set([
  'RA',
  'AAA',
  'W',
  'ABS',
]);

export type SistResultStatus =
  | 'PASS'
  | 'RA'
  | 'AAA'
  | 'W'
  | 'ABS'
  | 'AUDIT_PASS'
  | 'AUDIT_FAIL'
  | 'PENDING';

export function gradeToResultStatus(grade: SistGradeLetter): SistResultStatus {
  switch (grade) {
    case 'RA':
    case 'AAA':
    case 'W':
    case 'ABS':
      return grade;
    default:
      return 'PASS';
  }
}

export interface SistCourseResult {
  courseCode: string;
  courseName: string;
  semester: number;
  credits: number;
  internalMarks: number | null;
  externalMarks: number | null;
  totalMarks: number | null;
  letterGrade: SistGradeLetter;
  gradePoints: number;
  resultStatus: SistResultStatus;
  /** True when grade comes directly from official ERP transcript rather than estimation */
  isOfficialGrade?: boolean;
  /** Mandatory 0-credit audit courses are tracked separately and excluded from CGPA */
  isAudit?: boolean;
  auditAttendancePct?: number | null;
  auditLmsAssignmentPct?: number | null;
  /** 1 for first attempt, >1 if cleared in a subsequent arrear attempt */
  attemptNumber?: number;
}

export interface SistSemesterGpaResult {
  semester: number;
  termLabel: string;
  courses: SistCourseResult[];
  clearedCredits: number;
  totalCreditPoints: number;
  /** Exact unrounded GPA, or null when clearedCredits === 0 */
  gpa: number | null;
  formattedGpa: string;
  clearedCount: number;
  pendingArrearCount: number;
  auditPassedCount: number;
  auditFailedCount: number;
}

export interface SistCgpaResult {
  /** Exact unrounded CGPA, or null when cumulativeClearedCredits === 0 */
  cgpa: number | null;
  formattedCgpa: string;
  cumulativeClearedCredits: number;
  cumulativeCreditPoints: number;
  totalClearedCourses: number;
  pendingArrears: SistCourseResult[];
  pendingArrearCount: number;
  clearedArrearCodes: string[];
  hadAnyArrearHistory: boolean;
  semestersCompleted: number;
  auditCourses: SistAuditCourseStatus[];
  semesterBreakdown: SistSemesterGpaResult[];
}

export interface SistAuditCourseStatus {
  courseCode: string;
  courseName: string;
  semester: number;
  attendancePct: number | null;
  lmsAssignmentPct: number | null;
  attendanceMet: boolean;
  lmsMet: boolean;
  passed: boolean;
  statusLabel: 'Cleared' | 'Requirement Pending';
}

export interface SistFutureSemesterCredit {
  semester: number;
  credits: number;
}

export interface SistTargetCgpaPlan {
  targetCgpa: number;
  completedCredits: number;
  cumulativeCreditPoints: number;
  futureCredits: number;
  /** Exact unrounded required average future GPA, or null if futureCredits <= 0 */
  requiredGpa: number | null;
  formattedRequiredGpa: string;
  /** Exact unrounded maximum achievable CGPA with 10.00 in all future credits */
  maximumCgpa: number | null;
  formattedMaximumCgpa: string;
  achievable: boolean;
  alreadySecured: boolean;
  message: string;
}

export type DegreeClassificationTier =
  | 'First Class with Exemplary'
  | 'First Class with Distinction'
  | 'First Class'
  | 'Second Class'
  | 'Not Yet Eligible';

export interface DegreeClassificationCheck {
  label: string;
  met: boolean;
  detail: string;
}

export interface SistDegreeClassificationResult {
  tier: DegreeClassificationTier;
  cgpa: number | null;
  formattedCgpa: string;
  semestersTaken: number;
  clearedInFirstAttempt: boolean;
  allCoursesCleared: boolean;
  summary: string;
  checks: DegreeClassificationCheck[];
}

export function isSistPassingGrade(grade: SistGradeLetter): boolean {
  return SIST_PASSING_GRADES.has(grade);
}

export function isSistArrearOrExcludedGrade(grade: SistGradeLetter): boolean {
  return SIST_FAIL_OR_EXCLUDED_GRADES.has(grade);
}

/**
 * Maps an official Sathyabama letter grade (or legacy portal GradeLetter) to SistGradeLetter.
 */
export function normalizeToSistGrade(raw: string | GradeLetter | SistGradeLetter): SistGradeLetter {
  const cleaned = String(raw).trim().toUpperCase().replace(/\s+/g, '');
  if (cleaned === 'A++' || cleaned === 'O') return 'A++';
  if (cleaned === 'A+') return 'A+';
  if (cleaned === 'B++' || cleaned === 'A') return 'B++';
  if (cleaned === 'B+') return 'B+';
  if (cleaned === 'C' || cleaned === 'B') return 'C';
  if (cleaned === 'AAA') return 'AAA';
  if (cleaned === 'W' || cleaned === 'WITHDRAWN') return 'W';
  if (cleaned === 'ABS' || cleaned === 'AB' || cleaned === 'ABSENT') return 'ABS';
  return 'RA';
}

export function formatGpa2dp(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return 'N/A';
  return value.toFixed(2);
}

/**
 * Evaluates a course grade from raw marks under Sathyabama Regulations 2019/2023.
 * Requires BOTH:
 * 1) Minimum 50% of total course marks (totalMarks >= 50)
 * 2) Minimum 30% of maximum end-semester examination marks
 * Official ERP grades always take priority over estimated grades.
 */
export function resolveCourseGradeWithPassRules(params: {
  officialGrade?: SistGradeLetter | null;
  internalMarks: number | null;
  eseRawMarks: number | null;
  eseMaxMarks?: number;
  externalConvertedMarks?: number | null;
}): {
  letterGrade: SistGradeLetter;
  gradePoints: number;
  resultStatus: SistResultStatus;
  totalMarks: number | null;
  usedOfficialGrade: boolean;
  failedEseMinimum: boolean;
  failedTotalMinimum: boolean;
} {
  const eseMax = params.eseMaxMarks && params.eseMaxMarks > 0 ? params.eseMaxMarks : 100;

  let externalConverted: number | null = params.externalConvertedMarks ?? null;
  if (externalConverted === null && params.eseRawMarks !== null) {
    externalConverted = eseMax === 100 ? params.eseRawMarks * 0.5 : params.eseRawMarks;
  }

  const totalMarks =
    params.internalMarks !== null && externalConverted !== null
      ? params.internalMarks + externalConverted
      : null;

  const esePercent =
    params.eseRawMarks !== null && eseMax > 0 ? (params.eseRawMarks / eseMax) * 100 : null;
  const failedEseMinimum = esePercent !== null && esePercent < 30;
  const failedTotalMinimum = totalMarks !== null && totalMarks < 50;

  // Official ERP grade always takes priority over calculated estimate
  if (params.officialGrade) {
    const g = params.officialGrade;
    const status: SistResultStatus = gradeToResultStatus(g);
    return {
      letterGrade: g,
      gradePoints: SIST_GRADE_POINTS[g],
      resultStatus: status,
      totalMarks,
      usedOfficialGrade: true,
      failedEseMinimum,
      failedTotalMinimum,
    };
  }

  if (totalMarks === null || esePercent === null) {
    return {
      letterGrade: 'RA',
      gradePoints: 0,
      resultStatus: 'PENDING',
      totalMarks,
      usedOfficialGrade: false,
      failedEseMinimum,
      failedTotalMinimum,
    };
  }

  if (failedEseMinimum || failedTotalMinimum) {
    return {
      letterGrade: 'RA',
      gradePoints: 0,
      resultStatus: 'RA',
      totalMarks,
      usedOfficialGrade: false,
      failedEseMinimum,
      failedTotalMinimum,
    };
  }

  let letterGrade: SistGradeLetter;
  if (totalMarks >= 90) letterGrade = 'A++';
  else if (totalMarks >= 80) letterGrade = 'A+';
  else if (totalMarks >= 70) letterGrade = 'B++';
  else if (totalMarks >= 60) letterGrade = 'B+';
  else letterGrade = 'C';

  return {
    letterGrade,
    gradePoints: SIST_GRADE_POINTS[letterGrade],
    resultStatus: 'PASS',
    totalMarks,
    usedOfficialGrade: false,
    failedEseMinimum: false,
    failedTotalMinimum: false,
  };
}

/**
 * Evaluates a mandatory 0-credit audit course separately without including it in CGPA.
 * Requires >= 80% attendance and >= 50% LMS assignment marks.
 */
export function evaluateAuditCourse(course: SistCourseResult): SistAuditCourseStatus {
  const att =
    typeof course.auditAttendancePct === 'number' && Number.isFinite(course.auditAttendancePct)
      ? Math.max(0, Math.min(100, course.auditAttendancePct))
      : null;
  const lms =
    typeof course.auditLmsAssignmentPct === 'number' && Number.isFinite(course.auditLmsAssignmentPct)
      ? Math.max(0, Math.min(100, course.auditLmsAssignmentPct))
      : null;

  const attendanceMet = att !== null && att >= 80;
  const lmsMet = lms !== null && lms >= 50;
  const passed =
    course.resultStatus === 'AUDIT_PASS' || (attendanceMet && lmsMet);

  return {
    courseCode: course.courseCode,
    courseName: course.courseName,
    semester: course.semester,
    attendancePct: att,
    lmsAssignmentPct: lms,
    attendanceMet,
    lmsMet,
    passed,
    statusLabel: passed ? 'Cleared' : 'Requirement Pending',
  };
}

/**
 * Exact Semester GPA Calculation (Sathyabama Regulations 2019 & 2023):
 * - Filters ONLY cleared subjects with positive credits (excludes RA, AAA, W, ABS, and 0-credit audit courses).
 * - totalCredits = sum of cleared course credits
 * - totalCreditPoints = sum of (course credits * grade points)
 * - GPA = totalCreditPoints / totalCredits (full internal precision; N/A when totalCredits === 0)
 */
export function calculateSistSemesterGpa(
  courses: SistCourseResult[],
  semesterNumber = 1,
  termLabel = `Semester ${semesterNumber}`
): SistSemesterGpaResult {
  let clearedCredits = 0;
  let totalCreditPoints = 0;
  let clearedCount = 0;
  let pendingArrearCount = 0;
  let auditPassedCount = 0;
  let auditFailedCount = 0;

  for (const course of courses) {
    const isAudit = Boolean(course.isAudit) || course.credits <= 0;
    if (isAudit) {
      const auditStatus = evaluateAuditCourse(course);
      if (auditStatus.passed) auditPassedCount += 1;
      else auditFailedCount += 1;
      continue;
    }

    if (isSistPassingGrade(course.letterGrade)) {
      const gp = SIST_GRADE_POINTS[course.letterGrade];
      clearedCredits += course.credits;
      totalCreditPoints += course.credits * gp;
      clearedCount += 1;
    } else if (isSistArrearOrExcludedGrade(course.letterGrade)) {
      pendingArrearCount += 1;
    }
  }

  const gpa = clearedCredits > 0 ? totalCreditPoints / clearedCredits : null;

  return {
    semester: semesterNumber,
    termLabel,
    courses,
    clearedCredits,
    totalCreditPoints,
    gpa,
    formattedGpa: formatGpa2dp(gpa),
    clearedCount,
    pendingArrearCount,
    auditPassedCount,
    auditFailedCount,
  };
}

/**
 * Exact Cumulative CGPA Calculation across all semesters:
 * - Combines all cleared credit-bearing courses across all semesters.
 * - CGPA = cumulativeCreditPoints / cumulativeClearedCredits (NEVER arithmetic mean of semester GPAs).
 * - Excludes RA, AAA, W, ABS, and zero-credit audit courses from BOTH numerator and denominator.
 * - Deduplicates by courseCode so when an arrear is cleared in a later semester, ONLY the newly earned
 *   passing grade and credits are counted ONCE (never double-counted).
 */
export function calculateSistCgpa(
  allCourses: SistCourseResult[],
  termLabelsBySemester: Record<number, string> = {}
): SistCgpaResult {
  // Group raw courses by semester for independent semester-wise GPA cards
  const bySem = new Map<number, SistCourseResult[]>();
  for (const c of allCourses) {
    const sem = Math.max(1, Math.trunc(c.semester));
    const list = bySem.get(sem) ?? [];
    list.push(c);
    bySem.set(sem, list);
  }

  const sortedSemNums = [...bySem.keys()].sort((a, b) => a - b);
  const semesterBreakdown = sortedSemNums.map((sem) =>
    calculateSistSemesterGpa(
      bySem.get(sem) ?? [],
      sem,
      termLabelsBySemester[sem] ?? `Semester ${sem}`
    )
  );

  // Separate audit courses cleanly
  const auditCourses: SistAuditCourseStatus[] = [];
  const creditCoursesByCode = new Map<string, SistCourseResult[]>();

  const chronologicalCourses = [...allCourses].sort((a, b) => {
    if (a.semester !== b.semester) return a.semester - b.semester;
    return (a.attemptNumber ?? 1) - (b.attemptNumber ?? 1);
  });

  for (const course of chronologicalCourses) {
    const isAudit = Boolean(course.isAudit) || course.credits <= 0;
    if (isAudit) {
      auditCourses.push(evaluateAuditCourse(course));
      continue;
    }
    const key = course.courseCode.trim().toUpperCase();
    const history = creditCoursesByCode.get(key) ?? [];
    history.push(course);
    creditCoursesByCode.set(key, history);
  }

  let cumulativeClearedCredits = 0;
  let cumulativeCreditPoints = 0;
  let totalClearedCourses = 0;
  const pendingArrears: SistCourseResult[] = [];
  const clearedArrearCodes: string[] = [];
  let hadAnyArrearHistory = false;

  for (const [code, attempts] of creditCoursesByCode.entries()) {
    const hadFailAttempt = attempts.some(
      (a) => isSistArrearOrExcludedGrade(a.letterGrade) || (a.attemptNumber ?? 1) > 1
    );
    if (hadFailAttempt) {
      hadAnyArrearHistory = true;
    }

    // Find the latest passing attempt (if cleared)
    const passingAttempts = attempts.filter((a) => isSistPassingGrade(a.letterGrade));
    if (passingAttempts.length > 0) {
      // Count newly earned cleared grade and credits strictly ONCE
      const finalPassed = passingAttempts[passingAttempts.length - 1];
      const gp = SIST_GRADE_POINTS[finalPassed.letterGrade];
      cumulativeClearedCredits += finalPassed.credits;
      cumulativeCreditPoints += finalPassed.credits * gp;
      totalClearedCourses += 1;
      if (hadFailAttempt) {
        clearedArrearCodes.push(code);
      }
    } else {
      // Still an active pending arrear — excluded from CGPA numerator & denominator
      const latestFailed = attempts[attempts.length - 1];
      if (isSistArrearOrExcludedGrade(latestFailed.letterGrade)) {
        pendingArrears.push(latestFailed);
      }
    }
  }

  const cgpa =
    cumulativeClearedCredits > 0
      ? cumulativeCreditPoints / cumulativeClearedCredits
      : null;

  return {
    cgpa,
    formattedCgpa: formatGpa2dp(cgpa),
    cumulativeClearedCredits,
    cumulativeCreditPoints,
    totalClearedCourses,
    pendingArrears,
    pendingArrearCount: pendingArrears.length,
    clearedArrearCodes,
    hadAnyArrearHistory,
    semestersCompleted: sortedSemNums.length,
    auditCourses,
    semesterBreakdown,
  };
}

/**
 * Target CGPA Planner (exact unrounded credit-point formulas):
 * - requiredGPA = ((targetCGPA * (completedCredits + futureCredits)) - cumulativeCreditPoints) / futureCredits
 * - maximumCGPA = (cumulativeCreditPoints + (10 * futureCredits)) / (completedCredits + futureCredits)
 * - If requiredGPA > 10: displays "Target not achievable with the selected credits."
 */
export function calculateSistTargetCgpa(params: {
  cumulativeCreditPoints: number;
  completedCredits: number;
  futureCredits: number;
  targetCgpa: number;
}): SistTargetCgpaPlan {
  const completedCredits = Math.max(0, Number.isFinite(params.completedCredits) ? params.completedCredits : 0);
  const cumulativeCreditPoints = Math.max(
    0,
    Number.isFinite(params.cumulativeCreditPoints) ? params.cumulativeCreditPoints : 0
  );
  const futureCredits = Math.max(0, Number.isFinite(params.futureCredits) ? params.futureCredits : 0);
  const targetCgpa = Math.min(10, Math.max(0, Number.isFinite(params.targetCgpa) ? params.targetCgpa : 8));

  if (futureCredits <= 0) {
    const current = completedCredits > 0 ? cumulativeCreditPoints / completedCredits : null;
    return {
      targetCgpa,
      completedCredits,
      cumulativeCreditPoints,
      futureCredits: 0,
      requiredGpa: null,
      formattedRequiredGpa: 'N/A',
      maximumCgpa: current,
      formattedMaximumCgpa: formatGpa2dp(current),
      achievable: current !== null && current >= targetCgpa - 1e-9,
      alreadySecured: current !== null && current >= targetCgpa - 1e-9,
      message: 'Select at least one upcoming semester with positive credits to plan a target CGPA.',
    };
  }

  const totalCredits = completedCredits + futureCredits;
  const requiredGpa =
    (targetCgpa * totalCredits - cumulativeCreditPoints) / futureCredits;
  const maximumCgpa = (cumulativeCreditPoints + 10 * futureCredits) / totalCredits;

  // Floating-point safe check against 10.00 ceiling
  if (requiredGpa > 10 + 1e-9) {
    return {
      targetCgpa,
      completedCredits,
      cumulativeCreditPoints,
      futureCredits,
      requiredGpa,
      formattedRequiredGpa: requiredGpa.toFixed(2),
      maximumCgpa,
      formattedMaximumCgpa: maximumCgpa.toFixed(2),
      achievable: false,
      alreadySecured: false,
      message: 'Target not achievable with the selected credits.',
    };
  }

  if (requiredGpa <= 6 + 1e-9 && completedCredits > 0) {
    const clampedReq = Math.max(0, requiredGpa);
    return {
      targetCgpa,
      completedCredits,
      cumulativeCreditPoints,
      futureCredits,
      requiredGpa: clampedReq,
      formattedRequiredGpa: clampedReq.toFixed(2),
      maximumCgpa,
      formattedMaximumCgpa: maximumCgpa.toFixed(2),
      achievable: true,
      alreadySecured: clampedReq <= 6,
      message:
        clampedReq <= 0
          ? `Target ${targetCgpa.toFixed(2)} CGPA is already exceeded with your completed credits.`
          : `Requires ${clampedReq.toFixed(2)} average GPA across ${futureCredits} upcoming credits (minimum passing C grade is 6.00).`,
    };
  }

  return {
    targetCgpa,
    completedCredits,
    cumulativeCreditPoints,
    futureCredits,
    requiredGpa,
    formattedRequiredGpa: requiredGpa.toFixed(2),
    maximumCgpa,
    formattedMaximumCgpa: maximumCgpa.toFixed(2),
    achievable: true,
    alreadySecured: false,
    message: `You need an average GPA of ${requiredGpa.toFixed(2)} across ${futureCredits} upcoming credits to reach ${targetCgpa.toFixed(2)} CGPA.`,
  };
}

/**
 * Sathyabama Degree Classification Evaluator:
 * Never awards a final degree classification based on CGPA alone — verifies ALL required conditions:
 * - CGPA >= 9.0: First Class with Exemplary (first-attempt clearance + within 8 semesters + all cleared)
 * - CGPA >= 7.5: First Class with Distinction (first-attempt clearance + within 8 semesters + all cleared)
 * - CGPA >= 6.0: First Class (all courses cleared within 8 semesters)
 * - CGPA >= 5.0: Second Class (all courses cleared within 12 semesters)
 */
export function evaluateSistDegreeClassification(params: {
  cgpa: number | null;
  completedCredits: number;
  pendingArrearCount: number;
  hadAnyArrearHistory: boolean;
  semestersTaken: number;
  allAuditCoursesCleared?: boolean;
}): SistDegreeClassificationResult {
  const { cgpa, completedCredits, pendingArrearCount, hadAnyArrearHistory, semestersTaken } = params;
  const auditOk = params.allAuditCoursesCleared ?? true;
  const allCoursesCleared = completedCredits > 0 && pendingArrearCount === 0 && auditOk;
  const clearedInFirstAttempt = !hadAnyArrearHistory && pendingArrearCount === 0;
  const within8Semesters = semestersTaken > 0 && semestersTaken <= 8;
  const within12Semesters = semestersTaken > 0 && semestersTaken <= 12;

  const checks: DegreeClassificationCheck[] = [
    {
      label: 'Cleared credit-bearing courses',
      met: completedCredits > 0,
      detail:
        completedCredits > 0
          ? `${completedCredits} cleared credits recorded`
          : 'No cleared credits recorded yet',
    },
    {
      label: 'All courses cleared (zero pending arrears)',
      met: pendingArrearCount === 0 && auditOk,
      detail:
        pendingArrearCount > 0
          ? `${pendingArrearCount} pending ${pendingArrearCount === 1 ? 'arrear' : 'arrears'} remaining`
          : !auditOk
            ? 'Mandatory audit course requirement pending'
            : 'All attempted courses cleared',
    },
    {
      label: 'First-attempt clearance (for Exemplary / Distinction)',
      met: clearedInFirstAttempt,
      detail: clearedInFirstAttempt
        ? 'No arrear attempts on record'
        : 'Arrear attempt recorded — Exemplary and Distinction require first-attempt clearance',
    },
    {
      label: 'Duration limit (≤ 8 sems for First Class+, ≤ 12 sems for Second Class)',
      met: within8Semesters,
      detail:
        semestersTaken === 0
          ? 'No completed semesters yet'
          : within8Semesters
            ? `${semestersTaken} of 8 semesters used`
            : within12Semesters
              ? `${semestersTaken} semesters used (exceeds 8-semester First Class window; within 12-semester Second Class window)`
              : `${semestersTaken} semesters exceeds 12-semester maximum duration`,
    },
  ];

  if (cgpa === null || !allCoursesCleared) {
    return {
      tier: 'Not Yet Eligible',
      cgpa,
      formattedCgpa: formatGpa2dp(cgpa),
      semestersTaken,
      clearedInFirstAttempt,
      allCoursesCleared,
      summary:
        cgpa === null
          ? 'Complete credit-bearing courses to determine degree classification.'
          : 'Degree classification cannot be awarded while arrears or mandatory audit requirements remain pending.',
      checks,
    };
  }

  let tier: DegreeClassificationTier = 'Not Yet Eligible';
  let summary = 'Does not meet minimum 5.00 CGPA or duration conditions.';

  if (cgpa >= 9.0 - 1e-9 && clearedInFirstAttempt && within8Semesters) {
    tier = 'First Class with Exemplary';
    summary = 'Meets CGPA ≥ 9.00, first-attempt clearance, and completion within 8 semesters.';
  } else if (cgpa >= 7.5 - 1e-9 && clearedInFirstAttempt && within8Semesters) {
    tier = 'First Class with Distinction';
    summary = 'Meets CGPA ≥ 7.50, first-attempt clearance, and completion within 8 semesters.';
  } else if (cgpa >= 6.0 - 1e-9 && within8Semesters) {
    tier = 'First Class';
    summary =
      cgpa >= 7.5 - 1e-9 && !clearedInFirstAttempt
        ? 'CGPA is ≥ 7.50, but Distinction/Exemplary requires first-attempt clearance. Eligible for First Class within 8 semesters.'
        : 'Meets CGPA ≥ 6.00 with all courses cleared within 8 semesters.';
  } else if (cgpa >= 5.0 - 1e-9 && within12Semesters) {
    tier = 'Second Class';
    summary =
      cgpa >= 6.0 - 1e-9 && !within8Semesters
        ? 'CGPA is ≥ 6.00, but exceeded the 8-semester window. Eligible for Second Class within 12 semesters.'
        : 'Meets CGPA ≥ 5.00 with all courses cleared within 12 semesters.';
  }

  return {
    tier,
    cgpa,
    formattedCgpa: formatGpa2dp(cgpa),
    semestersTaken,
    clearedInFirstAttempt,
    allCoursesCleared,
    summary,
    checks,
  };
}

function estimateMarksFromSistGrade(grade: SistGradeLetter): {
  internal: number;
  external: number;
  total: number;
} {
  switch (grade) {
    case 'A++':
      return { internal: 46, external: 46, total: 92 };
    case 'A+':
      return { internal: 42, external: 42, total: 84 };
    case 'B++':
      return { internal: 38, external: 37, total: 75 };
    case 'B+':
      return { internal: 33, external: 32, total: 65 };
    case 'C':
      return { internal: 28, external: 27, total: 55 };
    default:
      return { internal: 24, external: 12, total: 36 };
  }
}

/**
 * Adapts the portal's ERP ResultsPayload (demo or live) into Sathyabama 2019/2023 SistCourseResult[]
 * while preserving official ERP credits and grades and attaching sample mandatory audit tracking
 * in demo mode.
 */
export function buildSistCoursesFromPayload(
  payload: ResultsPayload | null,
  isLiveMode: boolean
): {
  courses: SistCourseResult[];
  termLabels: Record<number, string>;
} {
  if (!payload || payload.semesters.length === 0) {
    return { courses: [], termLabels: {} };
  }

  const courses: SistCourseResult[] = [];
  const termLabels: Record<number, string> = {};

  const sortedSemesters: SemesterResult[] = [...payload.semesters].sort(
    (a, b) => a.semester - b.semester
  );

  for (const sem of sortedSemesters) {
    termLabels[sem.semester] = sem.termLabel || `Semester ${sem.semester}`;
    for (const c of sem.courses) {
      const sistGrade = normalizeToSistGrade(c.grade);
      const est = estimateMarksFromSistGrade(sistGrade);
      courses.push({
        courseCode: c.courseCode,
        courseName: c.courseName,
        semester: sem.semester,
        credits: c.credits,
        internalMarks: isLiveMode ? null : est.internal,
        externalMarks: isLiveMode ? null : est.external,
        totalMarks: isLiveMode ? null : est.total,
        letterGrade: sistGrade,
        gradePoints: SIST_GRADE_POINTS[sistGrade],
        resultStatus: gradeToResultStatus(sistGrade),
        isOfficialGrade: true,
        isAudit: c.credits === 0,
        attemptNumber: 1,
      });
    }
  }

  // Include one realistic 0-credit mandatory audit course in Demo Mode to demonstrate separate tracking
  if (!isLiveMode && sortedSemesters.length > 0) {
    const latestSem = sortedSemesters[sortedSemesters.length - 1].semester;
    courses.push({
      courseCode: 'SAIC1101',
      courseName: 'Indian Constitution & Professional Ethics (Audit)',
      semester: latestSem,
      credits: 0,
      internalMarks: null,
      externalMarks: null,
      totalMarks: null,
      letterGrade: 'C',
      gradePoints: 0,
      resultStatus: 'AUDIT_PASS',
      isOfficialGrade: true,
      isAudit: true,
      auditAttendancePct: 86,
      auditLmsAssignmentPct: 78,
      attemptNumber: 1,
    });
  }

  return { courses, termLabels };
}
