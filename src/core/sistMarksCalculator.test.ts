import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAllTargetGradeRequirements,
  calculateCustomMarks,
  calculatePracticalMarks,
  calculateProjectMarks,
  calculateRequiredEseForGrade,
  calculateTheoryMarks,
  formatMarkValue,
  validateMarkInput,
} from './sistMarksCalculator';

test('Required Validation 1: CAE 1 = 42, CAE 2 = 38, Assignment = 90 produces internal marks of 41/50', () => {
  const res = calculateTheoryMarks({
    cae1: 42,
    cae2: 38,
    assignment: 90,
    eseMarks: null,
  });

  // 42 * 0.4 = 16.8, 38 * 0.4 = 15.2, 90 * 0.1 = 9.0 -> 41.0
  assert.equal(res.cae1Converted, 16.8);
  assert.equal(res.cae2Converted, 15.2);
  assert.equal(res.assignmentConverted, 9);
  assert.equal(res.internalMarks, 41);
  assert.equal(res.internalComplete, true);
  assert.equal(res.finalComplete, false);
  assert.equal(res.totalMarks, null);
  assert.equal(res.predictedGrade, null);
  assert.equal(res.statusLabel, 'Not Published');
  assert.equal(res.calculationMode, 'regulation-local');
});

test('Required Validation 2: Internal = 41, ESE = 80 produces 81/100 and grade A+', () => {
  const res = calculateTheoryMarks({
    cae1: 42,
    cae2: 38,
    assignment: 90,
    eseMarks: 80,
  });

  assert.equal(res.internalMarks, 41);
  assert.equal(res.externalMarks, 40);
  assert.equal(res.totalMarks, 81);
  assert.equal(res.predictedGrade, 'A+');
  assert.equal(res.predictedGradePoints, 9);
  assert.equal(res.statusLabel, 'Pass');
});

test('Required Validation 3: Internal = 41, ESE = 98 produces 90/100 and grade A++', () => {
  const res = calculateTheoryMarks({
    cae1: 42,
    cae2: 38,
    assignment: 90,
    eseMarks: 98,
  });

  assert.equal(res.internalMarks, 41);
  assert.equal(res.externalMarks, 49);
  assert.equal(res.totalMarks, 90);
  assert.equal(res.predictedGrade, 'A++');
  assert.equal(res.predictedGradePoints, 10);
  assert.equal(res.statusLabel, 'Pass');
});

test('Required Validation 4: Internal = 45, ESE = 20 produces RA despite combined total exceeding 50', () => {
  const res = calculateTheoryMarks({
    cae1: 45,
    cae2: 45,
    assignment: 90, // 18 + 18 + 9 = 45
    eseMarks: 20,   // converted = 10 -> total = 55 (> 50), but ESE < 30!
  });

  assert.equal(res.internalMarks, 45);
  assert.equal(res.externalMarks, 10);
  assert.equal(res.totalMarks, 55);
  assert.equal(res.failedEseMinimum, true);
  assert.equal(res.failedTotalMinimum, false);
  assert.equal(res.predictedGrade, 'RA');
  assert.equal(res.predictedGradePoints, 0);
  assert.equal(res.statusLabel, 'Arrear (RA)');
});

test('Pre-scaled ERP internal marks are never converted twice and official ERP grades take priority', () => {
  const res = calculateTheoryMarks({
    cae1: 42,
    cae2: 38,
    assignment: 90,
    eseMarks: 80,
    erpInternalMarks: 43,
    erpPreScaledInternal: true,
    officialGrade: 'B++',
  });

  assert.equal(res.usedPreScaledInternal, true);
  assert.equal(res.calculationMode, 'erp-provided');
  assert.equal(res.internalMarks, 43);
  assert.equal(res.totalMarks, 83);
  assert.equal(res.predictedGrade, 'A+');
  assert.equal(res.effectiveGrade, 'B++');
  assert.equal(res.effectiveGradePoints, 8);
  assert.equal(res.isOfficialGrade, true);
});

test('Theory marks engine supports configurable assessment maxima (cae1/max*20, cae2/max*20, assignment/max*10)', () => {
  const res = calculateTheoryMarks({
    cae1: 20,
    cae1Maximum: 25, // 20/25*20 = 16
    cae2: 22.5,
    cae2Maximum: 25, // 22.5/25*20 = 18
    assignment: 9,
    assignmentMaximum: 10, // 9/10*10 = 9
    eseMarks: 84, // *0.5 = 42
  });

  assert.equal(res.cae1Converted, 16);
  assert.equal(res.cae2Converted, 18);
  assert.equal(res.assignmentConverted, 9);
  assert.equal(res.internalMarks, 43);
  assert.equal(res.externalMarks, 42);
  assert.equal(res.totalMarks, 85);
  assert.equal(res.predictedGrade, 'A+');
  assert.equal(res.calculationMode, 'regulation-local');
});

test('Practical marks engine applies 30 CA + 0.4 * Model Practical + 50 End Semester Practical with 30% ESE minimum', () => {
  const pass = calculatePracticalMarks({
    continuousAssessment: 26,
    modelPractical: 45, // * 0.4 = 18 -> internal = 44
    endSemesterPractical: 46, // total = 90 -> A++
  });

  assert.equal(pass.modelConverted, 18);
  assert.equal(pass.internalMarks, 44);
  assert.equal(pass.externalMarks, 46);
  assert.equal(pass.totalMarks, 90);
  assert.equal(pass.predictedGrade, 'A++');
  assert.equal(pass.predictedGradePoints, 10);

  // Fails practical ESE minimum (< 30% of 50 = 15) even though total = 44 + 12 = 56 >= 50
  const failEse = calculatePracticalMarks({
    continuousAssessment: 26,
    modelPractical: 45,
    endSemesterPractical: 12,
  });
  assert.equal(failEse.totalMarks, 56);
  assert.equal(failEse.failedEseMinimum, true);
  assert.equal(failEse.predictedGrade, 'RA');
});

test('Project marks engine applies Review 1 (/20) + Review 2 (/20) + Guide (/10) + Viva (/50) with 30% Viva minimum', () => {
  const pass = calculateProjectMarks({
    review1: 18,
    review2: 17,
    guideAssessment: 9, // internal = 44
    vivaVoce: 46, // total = 90 -> A++
  });

  assert.equal(pass.scheme, 'project');
  assert.equal(pass.internalMarks, 44);
  assert.equal(pass.externalMarks, 46);
  assert.equal(pass.totalMarks, 90);
  assert.equal(pass.predictedGrade, 'A++');

  const failViva = calculateProjectMarks({
    review1: 18,
    review2: 18,
    guideAssessment: 10, // internal = 46
    vivaVoce: 12, // < 15 minimum -> RA despite total 58
  });
  assert.equal(failViva.totalMarks, 58);
  assert.equal(failViva.failedEseMinimum, true);
  assert.equal(failViva.predictedGrade, 'RA');
});

test('Custom marks engine preserves course-specific maxima without double-converting', () => {
  const custom = calculateCustomMarks({
    internalMarks: 34,
    internalMax: 40,
    externalMarks: 51,
    externalMax: 60,
  });

  assert.equal(custom.scheme, 'custom');
  assert.equal(custom.internalMarks, 34);
  assert.equal(custom.externalMarks, 51);
  assert.equal(custom.totalMarks, 85);
  assert.equal(custom.totalMax, 100);
  assert.equal(custom.predictedGrade, 'A+');
  assert.equal(custom.calculationMode, 'regulation-local');

  const erpCustom = calculateCustomMarks({
    internalMarks: null,
    internalMax: 50,
    externalMarks: 40,
    externalMax: 50,
    erpInternalMarks: 42,
    erpPreScaledInternal: true,
  });
  assert.equal(erpCustom.calculationMode, 'erp-provided');
  assert.equal(erpCustom.internalMarks, 42);
  assert.equal(erpCustom.totalMarks, 82);
  assert.equal(erpCustom.predictedGrade, 'A+');
});

test('Target grade calculator uses exact formula Math.ceil(Math.max(30, (targetMarks - internal) * 2)) and flags impossible targets', () => {
  // Internal = 41 -> for A++ (90): (90 - 41) * 2 = 98 (achievable)
  const forApp = calculateRequiredEseForGrade(41, 'A++', 'theory');
  assert.equal(forApp.requiredEseRaw, 98);
  assert.equal(forApp.achievable, true);

  // Internal = 35 -> for A++ (90): (90 - 35) * 2 = 110 > 100 -> impossible!
  const impossible = calculateRequiredEseForGrade(35, 'A++', 'theory');
  assert.equal(impossible.requiredEseRaw, 110);
  assert.equal(impossible.achievable, false);
  assert.equal(impossible.message, 'Target grade not achievable.');

  // Internal = 45 -> for Pass C (50): (50 - 45) * 2 = 10, clamped up to ESE minimum 30!
  const passClamp = calculateRequiredEseForGrade(45, 'C', 'theory');
  assert.equal(passClamp.requiredEseRaw, 30);
  assert.equal(passClamp.achievable, true);

  const allReqs = calculateAllTargetGradeRequirements(41, 'theory');
  assert.equal(allReqs.length, 5);
  assert.equal(allReqs[0].grade, 'A++');
  assert.equal(allReqs[4].grade, 'C');

  const projReq = calculateRequiredEseForGrade(42, 'A++', 'project');
  assert.equal(projReq.requiredEseRaw, 48);
  assert.equal(projReq.eseMax, 50);
  assert.equal(projReq.achievable, true);
});

test('Data validation rejects negative/overflow marks and distinguishes Not Published (null) from 0', () => {
  assert.equal(formatMarkValue(null, 50), 'Not Published');
  assert.equal(formatMarkValue(0, 50), '0 / 50');

  assert.equal(validateMarkInput('', 50, 'CAE 1').ok, true);
  assert.equal(validateMarkInput('', 50, 'CAE 1').value, null);
  assert.equal(validateMarkInput('0', 50, 'CAE 1').ok, true);
  assert.equal(validateMarkInput('0', 50, 'CAE 1').value, 0);
  assert.equal(validateMarkInput('-1', 50, 'CAE 1').ok, false);
  assert.equal(validateMarkInput('51', 50, 'CAE 1').ok, false);
  assert.equal(validateMarkInput('101', 100, 'Assignment').ok, false);
  assert.equal(validateMarkInput('abc', 50, 'CAE 1').ok, false);
});
