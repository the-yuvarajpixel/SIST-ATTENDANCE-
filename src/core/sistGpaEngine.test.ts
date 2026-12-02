import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SIST_GRADE_POINTS,
  calculateSistCgpa,
  calculateSistSemesterGpa,
  calculateSistTargetCgpa,
  evaluateAuditCourse,
  evaluateSistDegreeClassification,
  gradeToResultStatus,
  resolveCourseGradeWithPassRules,
  type SistCourseResult,
} from './sistGpaEngine';

function makeCourse(overrides: Partial<SistCourseResult>): SistCourseResult {
  const grade = overrides.letterGrade ?? 'A+';
  return {
    courseCode: overrides.courseCode ?? 'SCSA1101',
    courseName: overrides.courseName ?? 'Sample Subject',
    semester: overrides.semester ?? 1,
    credits: overrides.credits ?? 3,
    internalMarks: overrides.internalMarks ?? 42,
    externalMarks: overrides.externalMarks ?? 42,
    totalMarks: overrides.totalMarks ?? 84,
    letterGrade: grade,
    gradePoints: SIST_GRADE_POINTS[grade],
    resultStatus: overrides.resultStatus ?? gradeToResultStatus(grade),
    isOfficialGrade: overrides.isOfficialGrade ?? true,
    isAudit: overrides.isAudit ?? false,
    auditAttendancePct: overrides.auditAttendancePct,
    auditLmsAssignmentPct: overrides.auditLmsAssignmentPct,
    attemptNumber: overrides.attemptNumber ?? 1,
  };
}

test('Sathyabama Regulations 2019 & 2023 grade point mapping matches exact specification', () => {
  assert.equal(SIST_GRADE_POINTS['A++'], 10);
  assert.equal(SIST_GRADE_POINTS['A+'], 9);
  assert.equal(SIST_GRADE_POINTS['B++'], 8);
  assert.equal(SIST_GRADE_POINTS['B+'], 7);
  assert.equal(SIST_GRADE_POINTS['C'], 6);
  assert.equal(SIST_GRADE_POINTS['RA'], 0);
  assert.equal(SIST_GRADE_POINTS['AAA'], 0);
  assert.equal(SIST_GRADE_POINTS['W'], 0);
  assert.equal(SIST_GRADE_POINTS['ABS'], 0);
});

test('Validation 1: Three 3-credit subjects graded A++, A+ and B++ produce exact GPA 9.00', () => {
  const res = calculateSistSemesterGpa([
    makeCourse({ courseCode: 'CS101', credits: 3, letterGrade: 'A++' }),
    makeCourse({ courseCode: 'CS102', credits: 3, letterGrade: 'A+' }),
    makeCourse({ courseCode: 'CS103', credits: 3, letterGrade: 'B++' }),
  ]);

  assert.equal(res.clearedCredits, 9);
  assert.equal(res.totalCreditPoints, 81);
  assert.equal(res.gpa, 9);
  assert.equal(res.formattedGpa, '9.00');
  assert.equal(res.pendingArrearCount, 0);
});

test('Validation 2: A 3-credit A++ subject and a 3-credit RA subject produce GPA 10.00 with one pending arrear', () => {
  const res = calculateSistSemesterGpa([
    makeCourse({ courseCode: 'CS101', credits: 3, letterGrade: 'A++' }),
    makeCourse({ courseCode: 'CS102', credits: 3, letterGrade: 'RA' }),
  ]);

  assert.equal(res.clearedCredits, 3);
  assert.equal(res.totalCreditPoints, 30);
  assert.equal(res.gpa, 10);
  assert.equal(res.formattedGpa, '10.00');
  assert.equal(res.pendingArrearCount, 1);
});

test('Validation 3: Zero cleared credits display N/A for both GPA and CGPA', () => {
  const sem = calculateSistSemesterGpa([
    makeCourse({ courseCode: 'CS101', credits: 3, letterGrade: 'RA' }),
    makeCourse({ courseCode: 'CS102', credits: 4, letterGrade: 'AAA' }),
    makeCourse({ courseCode: 'AU101', credits: 0, isAudit: true, auditAttendancePct: 90, auditLmsAssignmentPct: 80 }),
  ]);
  assert.equal(sem.gpa, null);
  assert.equal(sem.formattedGpa, 'N/A');
  assert.equal(sem.clearedCredits, 0);

  const cgpa = calculateSistCgpa([
    makeCourse({ courseCode: 'CS101', semester: 1, credits: 3, letterGrade: 'W' }),
    makeCourse({ courseCode: 'CS102', semester: 1, credits: 3, letterGrade: 'ABS' }),
  ]);
  assert.equal(cgpa.cgpa, null);
  assert.equal(cgpa.formattedCgpa, 'N/A');
  assert.equal(cgpa.cumulativeClearedCredits, 0);
  assert.equal(cgpa.pendingArrearCount, 2);
});

test('Validation 4 & 5: Failed courses excluded from CGPA denominator, CGPA is credit-weighted (not mean of GPAs), and cleared arrears are counted strictly once', () => {
  const courses: SistCourseResult[] = [
    // Semester 1: 4cr A++ (40), 3cr RA (excluded), 0cr Audit (excluded)
    makeCourse({ courseCode: 'CS101', semester: 1, credits: 4, letterGrade: 'A++' }),
    makeCourse({ courseCode: 'CS102', semester: 1, credits: 3, letterGrade: 'RA', attemptNumber: 1 }),
    makeCourse({
      courseCode: 'AU101',
      semester: 1,
      credits: 0,
      isAudit: true,
      auditAttendancePct: 85,
      auditLmsAssignmentPct: 70,
    }),
    // Semester 2: 2cr C (12), clears CS102 (3cr B++ = 24), plus 3cr AAA (pending)
    makeCourse({ courseCode: 'CS201', semester: 2, credits: 2, letterGrade: 'C' }),
    makeCourse({ courseCode: 'CS102', semester: 2, credits: 3, letterGrade: 'B++', attemptNumber: 2 }),
    makeCourse({ courseCode: 'CS202', semester: 2, credits: 3, letterGrade: 'AAA', attemptNumber: 1 }),
  ];

  const cgpa = calculateSistCgpa(courses);
  // Cleared courses: CS101 (4cr * 10 = 40), CS201 (2cr * 6 = 12), CS102 (3cr * 8 = 24)
  // Total cleared credits = 9 (CS102 counted ONCE; CS202 AAA excluded; AU101 excluded)
  // Total credit points = 76 -> exact CGPA = 76 / 9 = 8.4444... -> "8.44"
  // (Notice Sem1 GPA = 10.00, Sem2 GPA = (12+24)/5 = 7.20 -> arithmetic avg would wrongly be 8.60!)
  assert.equal(cgpa.cumulativeClearedCredits, 9);
  assert.equal(cgpa.cumulativeCreditPoints, 76);
  assert.equal(cgpa.formattedCgpa, '8.44');
  assert.equal(cgpa.pendingArrearCount, 1);
  assert.equal(cgpa.pendingArrears[0].courseCode, 'CS202');
  assert.deepEqual(cgpa.clearedArrearCodes, ['CS102']);
  assert.equal(cgpa.hadAnyArrearHistory, true);
  assert.equal(cgpa.auditCourses.length, 1);
  assert.equal(cgpa.auditCourses[0].passed, true);
});

test('Validation 6: Target CGPA planner computes exact unrounded formulas and identifies impossible targets', () => {
  // 8.50 CGPA across 100 credits => cumulativeCreditPoints = 850
  // Target 9.00 over 40 future credits => requiredGPA = (9.00 * 140 - 850) / 40 = 410 / 40 = 10.25 -> impossible!
  const impossible = calculateSistTargetCgpa({
    cumulativeCreditPoints: 850,
    completedCredits: 100,
    futureCredits: 40,
    targetCgpa: 9.0,
  });
  assert.equal(impossible.achievable, false);
  assert.equal(impossible.formattedRequiredGpa, '10.25');
  assert.equal(impossible.formattedMaximumCgpa, '8.93');
  assert.equal(impossible.message, 'Target not achievable with the selected credits.');

  // Achievable target: 8.50 over 100 cr, target 8.80 over 40 future cr
  // requiredGPA = (8.80 * 140 - 850) / 40 = (1232 - 850) / 40 = 382 / 40 = 9.55
  const achievable = calculateSistTargetCgpa({
    cumulativeCreditPoints: 850,
    completedCredits: 100,
    futureCredits: 40,
    targetCgpa: 8.8,
  });
  assert.equal(achievable.achievable, true);
  assert.equal(achievable.formattedRequiredGpa, '9.55');
  assert.equal(achievable.formattedMaximumCgpa, '8.93');
});

test('Pass rules require BOTH >= 50% total AND >= 30% ESE, and official ERP grades take priority', () => {
  // Internal 45 + ESE 20 (converted 10) = 55 total (>= 50), BUT ESE 20% < 30% -> RA
  const failedEse = resolveCourseGradeWithPassRules({
    internalMarks: 45,
    eseRawMarks: 20,
    eseMaxMarks: 100,
  });
  assert.equal(failedEse.letterGrade, 'RA');
  assert.equal(failedEse.failedEseMinimum, true);
  assert.equal(failedEse.gradePoints, 0);

  // Official ERP grade takes priority over calculated estimate
  const officialOverride = resolveCourseGradeWithPassRules({
    officialGrade: 'B++',
    internalMarks: 45,
    eseRawMarks: 95,
    eseMaxMarks: 100,
  });
  assert.equal(officialOverride.letterGrade, 'B++');
  assert.equal(officialOverride.usedOfficialGrade, true);

  // Audit course requires both >= 80% attendance and >= 50% LMS assignment
  const auditFail = evaluateAuditCourse(
    makeCourse({ credits: 0, isAudit: true, auditAttendancePct: 78, auditLmsAssignmentPct: 80, resultStatus: 'PENDING' })
  );
  assert.equal(auditFail.passed, false);
  const auditPass = evaluateAuditCourse(
    makeCourse({ credits: 0, isAudit: true, auditAttendancePct: 80, auditLmsAssignmentPct: 50, resultStatus: 'PENDING' })
  );
  assert.equal(auditPass.passed, true);
});

test('Degree classification verifies all conditions and never awards Exemplary/Distinction on CGPA alone', () => {
  // CGPA 9.25 with first attempt <= 8 sems -> First Class with Exemplary
  const exemplary = evaluateSistDegreeClassification({
    cgpa: 9.25,
    completedCredits: 160,
    pendingArrearCount: 0,
    hadAnyArrearHistory: false,
    semestersTaken: 8,
  });
  assert.equal(exemplary.tier, 'First Class with Exemplary');

  // CGPA 9.25 BUT had an arrear history -> CANNOT award Exemplary or Distinction; drops to First Class
  const withArrearHistory = evaluateSistDegreeClassification({
    cgpa: 9.25,
    completedCredits: 160,
    pendingArrearCount: 0,
    hadAnyArrearHistory: true,
    semestersTaken: 8,
  });
  assert.equal(withArrearHistory.tier, 'First Class');

  // CGPA 8.10 with first attempt <= 8 sems -> First Class with Distinction
  const distinction = evaluateSistDegreeClassification({
    cgpa: 8.1,
    completedCredits: 160,
    pendingArrearCount: 0,
    hadAnyArrearHistory: false,
    semestersTaken: 8,
  });
  assert.equal(distinction.tier, 'First Class with Distinction');

  // CGPA 7.00 taking 10 semesters (exceeds 8, within 12) -> Second Class
  const secondClass = evaluateSistDegreeClassification({
    cgpa: 7.0,
    completedCredits: 160,
    pendingArrearCount: 0,
    hadAnyArrearHistory: true,
    semestersTaken: 10,
  });
  assert.equal(secondClass.tier, 'Second Class');

  // Pending arrear blocks classification regardless of high CGPA
  const pending = evaluateSistDegreeClassification({
    cgpa: 9.4,
    completedCredits: 120,
    pendingArrearCount: 1,
    hadAnyArrearHistory: true,
    semestersTaken: 6,
  });
  assert.equal(pending.tier, 'Not Yet Eligible');
});
