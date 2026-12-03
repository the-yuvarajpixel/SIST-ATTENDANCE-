import {
  SIST_GRADE_POINTS,
  type SistGradeLetter,
} from './sistGpaEngine';
import type { ResultsPayload, SubjectCaeMark } from './types';

export type CourseAssessmentScheme = 'theory' | 'practical' | 'project' | 'custom';

export const THEORY_MAX = {
  cae1: 50,
  cae2: 50,
  assignment: 100,
  internal: 50,
  eseRaw: 100,
  externalConverted: 50,
  total: 100,
  eseMinPassRaw: 30, // 30% of 100
} as const;

export const PRACTICAL_MAX = {
  continuousAssessment: 30,
  modelPracticalRaw: 50,
  modelPracticalConverted: 20,
  internal: 50,
  endSemPractical: 50,
  total: 100,
  eseMinPassRaw: 15, // 30% of 50
} as const;

export const PROJECT_MAX = {
  review1: 20,
  review2: 20,
  guideAssessment: 10,
  internal: 50,
  vivaVoce: 50,
  total: 100,
  eseMinPassRaw: 15, // 30% of 50
} as const;

export interface SistGradeThreshold {
  grade: Extract<SistGradeLetter, 'A++' | 'A+' | 'B++' | 'B+' | 'C'>;
  minTotalMarks: number;
  gradePoints: number;
  rangeLabel: string;
}

export const SIST_GRADE_THRESHOLDS: readonly SistGradeThreshold[] = [
  { grade: 'A++', minTotalMarks: 90, gradePoints: 10, rangeLabel: '90–100' },
  { grade: 'A+', minTotalMarks: 80, gradePoints: 9, rangeLabel: '80–89' },
  { grade: 'B++', minTotalMarks: 70, gradePoints: 8, rangeLabel: '70–79' },
  { grade: 'B+', minTotalMarks: 60, gradePoints: 7, rangeLabel: '60–69' },
  { grade: 'C', minTotalMarks: 50, gradePoints: 6, rangeLabel: '50–59' },
] as const;

export interface TheoryMarksInput {
  cae1: number | null;
  cae2: number | null;
  assignment: number | null;
  eseMarks: number | null;
  /** Optional configurable assessment maxima (defaults: 50, 50, 100) */
  cae1Maximum?: number;
  cae2Maximum?: number;
  assignmentMaximum?: number;
  /**
   * When ERP already returns a pre-scaled internal mark out of 50, pass it here
   * with `erpPreScaledInternal: true` so marks are never converted twice.
   */
  erpInternalMarks?: number | null;
  erpPreScaledInternal?: boolean;
  /** Official ERP published letter grade (always takes priority over predicted grade) */
  officialGrade?: SistGradeLetter | null;
}

export interface PracticalMarksInput {
  continuousAssessment: number | null; // out of 30
  modelPractical: number | null; // out of 50 (converted * 0.4 -> 20)
  endSemesterPractical: number | null; // out of 50
  erpInternalMarks?: number | null;
  erpPreScaledInternal?: boolean;
  officialGrade?: SistGradeLetter | null;
}

export interface ProjectMarksInput {
  review1: number | null; // out of 20
  review2: number | null; // out of 20
  guideAssessment: number | null; // out of 10
  vivaVoce: number | null; // out of 50 (minimum 30% = 15 to pass)
  erpInternalMarks?: number | null;
  erpPreScaledInternal?: boolean;
  officialGrade?: SistGradeLetter | null;
}

export interface CustomMarksInput {
  internalMarks: number | null;
  internalMax?: number;
  externalMarks: number | null;
  externalMax?: number;
  erpInternalMarks?: number | null;
  erpPreScaledInternal?: boolean;
  officialGrade?: SistGradeLetter | null;
}

export interface CalculatedMarksBreakdown {
  scheme: CourseAssessmentScheme;
  calculationMode: 'erp-provided' | 'regulation-local';
  cae1Converted: number | null;
  cae2Converted: number | null;
  assignmentConverted: number | null;
  modelConverted: number | null;
  internalMarks: number | null;
  internalMax: number;
  internalComplete: boolean;
  externalMarks: number | null;
  externalMax: number;
  totalMarks: number | null;
  totalMax: number;
  finalComplete: boolean;
  predictedGrade: SistGradeLetter | null;
  predictedGradePoints: number | null;
  effectiveGrade: SistGradeLetter | null;
  effectiveGradePoints: number | null;
  isOfficialGrade: boolean;
  failedEseMinimum: boolean;
  failedTotalMinimum: boolean;
  statusLabel: 'Pass' | 'Arrear (RA)' | 'Not Published';
  usedPreScaledInternal: boolean;
}

export interface TargetGradeEseRequirement {
  grade: Extract<SistGradeLetter, 'A++' | 'A+' | 'B++' | 'B+' | 'C'>;
  gradePoints: number;
  targetMarks: number;
  requiredEseRaw: number;
  eseMax: number;
  achievable: boolean;
  message: string;
}

export interface MarkValidationResult {
  ok: boolean;
  value: number | null;
  error?: string;
}

/**
 * Validates a numeric mark input strictly against [0, max].
 * Distinguishes empty / null ("Not Published") from actual numeric 0.
 */
export function validateMarkInput(
  raw: string | number | null | undefined,
  max: number,
  fieldLabel: string
): MarkValidationResult {
  if (raw === null || raw === undefined) {
    return { ok: true, value: null };
  }
  if (typeof raw === 'string' && raw.trim() === '') {
    return { ok: true, value: null };
  }
  const num = typeof raw === 'number' ? raw : Number(raw.trim());
  if (!Number.isFinite(num)) {
    return { ok: false, value: null, error: `${fieldLabel} must be a valid number.` };
  }
  if (num < 0) {
    return { ok: false, value: null, error: `${fieldLabel} cannot be negative.` };
  }
  if (num > max) {
    return { ok: false, value: null, error: `${fieldLabel} cannot exceed ${max}.` };
  }
  return { ok: true, value: num };
}

function clampMark(value: number | null | undefined, max: number): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  return Math.min(max, Math.max(0, value));
}

function roundClean(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export function formatMarkValue(value: number | null, max?: number, decimals = 1): string {
  if (value === null || !Number.isFinite(value)) return 'Not Published';
  const rounded = Number.isInteger(value)
    ? String(value)
    : Number(value.toFixed(decimals)).toString();
  return max !== undefined ? `${rounded} / ${max}` : rounded;
}

/**
 * Predicts Sathyabama letter grade from total marks (/100) and raw ESE marks.
 * Requires BOTH >= 50 overall AND >= 30% in ESE (>= 30/100 theory, >= 15/50 practical).
 */
export function predictSistGradeFromMarks(
  totalMarks: number,
  eseRawMarks: number,
  eseMaxMarks: number
): {
  grade: SistGradeLetter;
  gradePoints: number;
  failedEseMinimum: boolean;
  failedTotalMinimum: boolean;
} {
  const eseMinRequired = eseMaxMarks * 0.3;
  const failedEseMinimum = eseRawMarks + 1e-9 < eseMinRequired;
  const failedTotalMinimum = totalMarks + 1e-9 < 50;

  if (failedEseMinimum || failedTotalMinimum) {
    return {
      grade: 'RA',
      gradePoints: 0,
      failedEseMinimum,
      failedTotalMinimum,
    };
  }

  let grade: SistGradeLetter = 'C';
  if (totalMarks + 1e-9 >= 90) grade = 'A++';
  else if (totalMarks + 1e-9 >= 80) grade = 'A+';
  else if (totalMarks + 1e-9 >= 70) grade = 'B++';
  else if (totalMarks + 1e-9 >= 60) grade = 'B+';

  return {
    grade,
    gradePoints: SIST_GRADE_POINTS[grade],
    failedEseMinimum: false,
    failedTotalMinimum: false,
  };
}

/**
 * Theory Internal & Final Marks Engine (Sathyabama Regulations):
 * - CAE 1 (/50) -> cae1Converted = cae1 * 0.4  (max 20)
 * - CAE 2 (/50) -> cae2Converted = cae2 * 0.4  (max 20)
 * - Assignment (/100) -> assignmentConverted = assignment * 0.1  (max 10)
 * - internalMarks = cae1Converted + cae2Converted + assignmentConverted  (max 50)
 * - externalMarks = eseMarks * 0.5  (max 50)
 * - totalMarks = internalMarks + externalMarks  (max 100)
 * Does NOT convert marks twice if ERP already provides scaled internal marks.
 */
export function calculateTheoryMarks(input: TheoryMarksInput): CalculatedMarksBreakdown {
  const cae1Max = Math.max(1, input.cae1Maximum ?? THEORY_MAX.cae1);
  const cae2Max = Math.max(1, input.cae2Maximum ?? THEORY_MAX.cae2);
  const assignmentMax = Math.max(1, input.assignmentMaximum ?? THEORY_MAX.assignment);

  const cae1 = clampMark(input.cae1, cae1Max);
  const cae2 = clampMark(input.cae2, cae2Max);
  const assignment = clampMark(input.assignment, assignmentMax);
  const eseRaw = clampMark(input.eseMarks, THEORY_MAX.eseRaw);
  const preScaled = clampMark(input.erpInternalMarks, THEORY_MAX.internal);

  const cae1Converted = cae1 !== null ? roundClean((cae1 / cae1Max) * 20) : null;
  const cae2Converted = cae2 !== null ? roundClean((cae2 / cae2Max) * 20) : null;
  const assignmentConverted =
    assignment !== null ? roundClean((assignment / assignmentMax) * 10) : null;

  let internalMarks: number | null = null;
  let internalComplete = false;
  let usedPreScaledInternal = false;

  if (input.erpPreScaledInternal && preScaled !== null) {
    // Use pre-scaled ERP internal marks directly without converting a second time
    internalMarks = roundClean(preScaled);
    internalComplete = true;
    usedPreScaledInternal = true;
  } else if (
    cae1Converted !== null &&
    cae2Converted !== null &&
    assignmentConverted !== null
  ) {
    internalMarks = roundClean(cae1Converted + cae2Converted + assignmentConverted);
    internalComplete = true;
  } else if (preScaled !== null && cae1 === null && cae2 === null && assignment === null) {
    internalMarks = roundClean(preScaled);
    internalComplete = true;
    usedPreScaledInternal = true;
  }

  const externalMarks = eseRaw !== null ? roundClean(eseRaw * 0.5) : null;
  const finalComplete = internalMarks !== null && externalMarks !== null && eseRaw !== null;
  const totalMarks = finalComplete ? roundClean(internalMarks! + externalMarks!) : null;

  let predictedGrade: SistGradeLetter | null = null;
  let predictedGradePoints: number | null = null;
  let failedEseMinimum = false;
  let failedTotalMinimum = false;

  if (finalComplete && totalMarks !== null && eseRaw !== null) {
    const pred = predictSistGradeFromMarks(totalMarks, eseRaw, THEORY_MAX.eseRaw);
    predictedGrade = pred.grade;
    predictedGradePoints = pred.gradePoints;
    failedEseMinimum = pred.failedEseMinimum;
    failedTotalMinimum = pred.failedTotalMinimum;
  }

  const isOfficialGrade = Boolean(input.officialGrade);
  const effectiveGrade = input.officialGrade ?? predictedGrade;
  const effectiveGradePoints =
    effectiveGrade !== null ? SIST_GRADE_POINTS[effectiveGrade] : null;

  const statusLabel: CalculatedMarksBreakdown['statusLabel'] =
    effectiveGrade === null
      ? 'Not Published'
      : effectiveGrade === 'RA' ||
          effectiveGrade === 'AAA' ||
          effectiveGrade === 'W' ||
          effectiveGrade === 'ABS'
        ? 'Arrear (RA)'
        : 'Pass';

  return {
    scheme: 'theory',
    calculationMode: usedPreScaledInternal ? 'erp-provided' : 'regulation-local',
    cae1Converted,
    cae2Converted,
    assignmentConverted,
    modelConverted: null,
    internalMarks,
    internalMax: THEORY_MAX.internal,
    internalComplete,
    externalMarks,
    externalMax: THEORY_MAX.externalConverted,
    totalMarks,
    totalMax: THEORY_MAX.total,
    finalComplete,
    predictedGrade,
    predictedGradePoints,
    effectiveGrade,
    effectiveGradePoints,
    isOfficialGrade,
    failedEseMinimum,
    failedTotalMinimum,
    statusLabel,
    usedPreScaledInternal,
  };
}

/**
 * Practical Marks Engine (Sathyabama Regulations):
 * - Continuous Assessment: max 30
 * - Model Practical: max 50 raw converted to 20 (modelPractical * 0.4)
 * - internalMarks = continuousAssessment + modelPractical * 0.4 (max 50)
 * - End Semester Practical: max 50 (minimum 30% = 15 to pass)
 * - totalMarks = internalMarks + endSemesterPractical (max 100)
 */
export function calculatePracticalMarks(input: PracticalMarksInput): CalculatedMarksBreakdown {
  const ca = clampMark(input.continuousAssessment, PRACTICAL_MAX.continuousAssessment);
  const modelRaw = clampMark(input.modelPractical, PRACTICAL_MAX.modelPracticalRaw);
  const esePractical = clampMark(input.endSemesterPractical, PRACTICAL_MAX.endSemPractical);
  const preScaled = clampMark(input.erpInternalMarks, PRACTICAL_MAX.internal);

  const modelConverted = modelRaw !== null ? roundClean(modelRaw * 0.4) : null;

  let internalMarks: number | null = null;
  let internalComplete = false;
  let usedPreScaledInternal = false;

  if (input.erpPreScaledInternal && preScaled !== null) {
    internalMarks = roundClean(preScaled);
    internalComplete = true;
    usedPreScaledInternal = true;
  } else if (ca !== null && modelConverted !== null) {
    internalMarks = roundClean(ca + modelConverted);
    internalComplete = true;
  } else if (preScaled !== null && ca === null && modelRaw === null) {
    internalMarks = roundClean(preScaled);
    internalComplete = true;
    usedPreScaledInternal = true;
  }

  const externalMarks = esePractical !== null ? roundClean(esePractical) : null;
  const finalComplete = internalMarks !== null && externalMarks !== null;
  const totalMarks = finalComplete ? roundClean(internalMarks! + externalMarks!) : null;

  let predictedGrade: SistGradeLetter | null = null;
  let predictedGradePoints: number | null = null;
  let failedEseMinimum = false;
  let failedTotalMinimum = false;

  if (finalComplete && totalMarks !== null && esePractical !== null) {
    const pred = predictSistGradeFromMarks(totalMarks, esePractical, PRACTICAL_MAX.endSemPractical);
    predictedGrade = pred.grade;
    predictedGradePoints = pred.gradePoints;
    failedEseMinimum = pred.failedEseMinimum;
    failedTotalMinimum = pred.failedTotalMinimum;
  }

  const isOfficialGrade = Boolean(input.officialGrade);
  const effectiveGrade = input.officialGrade ?? predictedGrade;
  const effectiveGradePoints =
    effectiveGrade !== null ? SIST_GRADE_POINTS[effectiveGrade] : null;

  const statusLabel: CalculatedMarksBreakdown['statusLabel'] =
    effectiveGrade === null
      ? 'Not Published'
      : effectiveGrade === 'RA' ||
          effectiveGrade === 'AAA' ||
          effectiveGrade === 'W' ||
          effectiveGrade === 'ABS'
        ? 'Arrear (RA)'
        : 'Pass';

  return {
    scheme: 'practical',
    calculationMode: usedPreScaledInternal ? 'erp-provided' : 'regulation-local',
    cae1Converted: null,
    cae2Converted: null,
    assignmentConverted: null,
    modelConverted,
    internalMarks,
    internalMax: PRACTICAL_MAX.internal,
    internalComplete,
    externalMarks,
    externalMax: PRACTICAL_MAX.endSemPractical,
    totalMarks,
    totalMax: PRACTICAL_MAX.total,
    finalComplete,
    predictedGrade,
    predictedGradePoints,
    effectiveGrade,
    effectiveGradePoints,
    isOfficialGrade,
    failedEseMinimum,
    failedTotalMinimum,
    statusLabel,
    usedPreScaledInternal,
  };
}

/**
 * Project / Capstone Marks Engine (Sathyabama Regulations):
 * - Review 1 (/20) + Review 2 (/20) + Guide Assessment (/10) = 50 Internal
 * - External Viva Voce / Evaluation (/50, minimum 30% = 15 to pass)
 * - totalMarks = internalMarks + vivaVoce (max 100)
 */
export function calculateProjectMarks(input: ProjectMarksInput): CalculatedMarksBreakdown {
  const review1 = clampMark(input.review1, PROJECT_MAX.review1);
  const review2 = clampMark(input.review2, PROJECT_MAX.review2);
  const guide = clampMark(input.guideAssessment, PROJECT_MAX.guideAssessment);
  const viva = clampMark(input.vivaVoce, PROJECT_MAX.vivaVoce);
  const preScaled = clampMark(input.erpInternalMarks, PROJECT_MAX.internal);

  let internalMarks: number | null = null;
  let internalComplete = false;
  let usedPreScaledInternal = false;

  if (input.erpPreScaledInternal && preScaled !== null) {
    internalMarks = roundClean(preScaled);
    internalComplete = true;
    usedPreScaledInternal = true;
  } else if (review1 !== null && review2 !== null && guide !== null) {
    internalMarks = roundClean(review1 + review2 + guide);
    internalComplete = true;
  } else if (preScaled !== null && review1 === null && review2 === null && guide === null) {
    internalMarks = roundClean(preScaled);
    internalComplete = true;
    usedPreScaledInternal = true;
  }

  const externalMarks = viva !== null ? roundClean(viva) : null;
  const finalComplete = internalMarks !== null && externalMarks !== null;
  const totalMarks = finalComplete ? roundClean(internalMarks! + externalMarks!) : null;

  let predictedGrade: SistGradeLetter | null = null;
  let predictedGradePoints: number | null = null;
  let failedEseMinimum = false;
  let failedTotalMinimum = false;

  if (finalComplete && totalMarks !== null && viva !== null) {
    const pred = predictSistGradeFromMarks(totalMarks, viva, PROJECT_MAX.vivaVoce);
    predictedGrade = pred.grade;
    predictedGradePoints = pred.gradePoints;
    failedEseMinimum = pred.failedEseMinimum;
    failedTotalMinimum = pred.failedTotalMinimum;
  }

  const isOfficialGrade = Boolean(input.officialGrade);
  const effectiveGrade = input.officialGrade ?? predictedGrade;
  const effectiveGradePoints =
    effectiveGrade !== null ? SIST_GRADE_POINTS[effectiveGrade] : null;

  const statusLabel: CalculatedMarksBreakdown['statusLabel'] =
    effectiveGrade === null
      ? 'Not Published'
      : effectiveGrade === 'RA' ||
          effectiveGrade === 'AAA' ||
          effectiveGrade === 'W' ||
          effectiveGrade === 'ABS'
        ? 'Arrear (RA)'
        : 'Pass';

  return {
    scheme: 'project',
    calculationMode: usedPreScaledInternal ? 'erp-provided' : 'regulation-local',
    cae1Converted: review1,
    cae2Converted: review2,
    assignmentConverted: guide,
    modelConverted: null,
    internalMarks,
    internalMax: PROJECT_MAX.internal,
    internalComplete,
    externalMarks,
    externalMax: PROJECT_MAX.vivaVoce,
    totalMarks,
    totalMax: PROJECT_MAX.total,
    finalComplete,
    predictedGrade,
    predictedGradePoints,
    effectiveGrade,
    effectiveGradePoints,
    isOfficialGrade,
    failedEseMinimum,
    failedTotalMinimum,
    statusLabel,
    usedPreScaledInternal,
  };
}

/**
 * Custom / Pre-Scaled Course Scheme:
 * Preserves custom internal & external maxima directly without applying theory rescaling.
 */
export function calculateCustomMarks(input: CustomMarksInput): CalculatedMarksBreakdown {
  const internalMax = Math.max(1, input.internalMax ?? 50);
  const externalMax = Math.max(0, input.externalMax ?? 50);
  const totalMax = Math.max(1, internalMax + externalMax);

  const preScaled = clampMark(input.erpInternalMarks, internalMax);
  const rawInternal = clampMark(input.internalMarks, internalMax);
  const rawExternal = externalMax > 0 ? clampMark(input.externalMarks, externalMax) : 0;

  let internalMarks: number | null = null;
  let internalComplete = false;
  let usedPreScaledInternal = false;

  if (input.erpPreScaledInternal && preScaled !== null) {
    internalMarks = roundClean(preScaled);
    internalComplete = true;
    usedPreScaledInternal = true;
  } else if (rawInternal !== null) {
    internalMarks = roundClean(rawInternal);
    internalComplete = true;
  } else if (preScaled !== null) {
    internalMarks = roundClean(preScaled);
    internalComplete = true;
    usedPreScaledInternal = true;
  }

  const externalMarks = externalMax > 0 ? (rawExternal !== null ? roundClean(rawExternal) : null) : 0;
  const finalComplete = internalMarks !== null && (externalMax === 0 || externalMarks !== null);
  const totalMarks = finalComplete ? roundClean(internalMarks! + (externalMarks ?? 0)) : null;

  let predictedGrade: SistGradeLetter | null = null;
  let predictedGradePoints: number | null = null;
  let failedEseMinimum = false;
  let failedTotalMinimum = false;

  if (finalComplete && totalMarks !== null) {
    const normalizedTotal = (totalMarks / totalMax) * 100;
    const pred =
      externalMax > 0 && externalMarks !== null
        ? predictSistGradeFromMarks(normalizedTotal, externalMarks, externalMax)
        : predictSistGradeFromMarks(normalizedTotal, 100, 100);
    predictedGrade = pred.grade;
    predictedGradePoints = pred.gradePoints;
    failedEseMinimum = pred.failedEseMinimum;
    failedTotalMinimum = pred.failedTotalMinimum;
  }

  const isOfficialGrade = Boolean(input.officialGrade);
  const effectiveGrade = input.officialGrade ?? predictedGrade;
  const effectiveGradePoints =
    effectiveGrade !== null ? SIST_GRADE_POINTS[effectiveGrade] : null;

  const statusLabel: CalculatedMarksBreakdown['statusLabel'] =
    effectiveGrade === null
      ? 'Not Published'
      : effectiveGrade === 'RA' ||
          effectiveGrade === 'AAA' ||
          effectiveGrade === 'W' ||
          effectiveGrade === 'ABS'
        ? 'Arrear (RA)'
        : 'Pass';

  return {
    scheme: 'custom',
    calculationMode: usedPreScaledInternal ? 'erp-provided' : 'regulation-local',
    cae1Converted: null,
    cae2Converted: null,
    assignmentConverted: null,
    modelConverted: null,
    internalMarks,
    internalMax,
    internalComplete,
    externalMarks,
    externalMax,
    totalMarks,
    totalMax,
    finalComplete,
    predictedGrade,
    predictedGradePoints,
    effectiveGrade,
    effectiveGradePoints,
    isOfficialGrade,
    failedEseMinimum,
    failedTotalMinimum,
    statusLabel,
    usedPreScaledInternal,
  };
}

/**
 * Target Grade Calculator:
 * - Theory: requiredESE = Math.ceil(Math.max(30, (targetMarks - internalMarks) * 2))
 *   If requiredESE > 100 -> "Target grade not achievable."
 * - Practical / Project: requiredESE = Math.ceil(Math.max(15, targetMarks - internalMarks))
 *   If requiredESE > 50 -> "Target grade not achievable."
 * - Custom: scales against provided externalMax (default 50).
 */
export function calculateRequiredEseForGrade(
  internalMarks: number,
  targetGrade: Extract<SistGradeLetter, 'A++' | 'A+' | 'B++' | 'B+' | 'C'>,
  scheme: CourseAssessmentScheme = 'theory',
  options?: { internalMax?: number; externalMax?: number }
): TargetGradeEseRequirement {
  const internalCap = scheme === 'custom' ? Math.max(1, options?.internalMax ?? 50) : 50;
  const safeInternal = Math.min(
    internalCap,
    Math.max(0, Number.isFinite(internalMarks) ? internalMarks : 0)
  );
  const threshold =
    SIST_GRADE_THRESHOLDS.find((t) => t.grade === targetGrade) ?? SIST_GRADE_THRESHOLDS[4];

  if (scheme === 'practical' || scheme === 'project') {
    const eseMax = scheme === 'project' ? PROJECT_MAX.vivaVoce : PRACTICAL_MAX.endSemPractical;
    const minPass = scheme === 'project' ? PROJECT_MAX.eseMinPassRaw : PRACTICAL_MAX.eseMinPassRaw;
    const label = scheme === 'project' ? 'External Viva Voce' : 'End Semester Practical';
    const rawRequired = Math.ceil(Math.max(minPass, threshold.minTotalMarks - safeInternal));
    const achievable = rawRequired <= eseMax;
    return {
      grade: threshold.grade,
      gradePoints: threshold.gradePoints,
      targetMarks: threshold.minTotalMarks,
      requiredEseRaw: rawRequired,
      eseMax,
      achievable,
      message: achievable
        ? `Need ${rawRequired} / ${eseMax} in ${label} for ${threshold.grade}.`
        : 'Target grade not achievable.',
    };
  }

  if (scheme === 'custom') {
    const externalMax = Math.max(1, options?.externalMax ?? 50);
    const totalMax = internalCap + externalMax;
    const requiredTotal = (threshold.minTotalMarks / 100) * totalMax;
    const minPass = externalMax * 0.3;
    const rawRequired = Math.ceil(Math.max(minPass, requiredTotal - safeInternal));
    const achievable = rawRequired <= externalMax;
    return {
      grade: threshold.grade,
      gradePoints: threshold.gradePoints,
      targetMarks: threshold.minTotalMarks,
      requiredEseRaw: rawRequired,
      eseMax: externalMax,
      achievable,
      message: achievable
        ? `Need ${rawRequired} / ${externalMax} in External Assessment for ${threshold.grade}.`
        : 'Target grade not achievable.',
    };
  }

  const rawRequired = Math.ceil(
    Math.max(THEORY_MAX.eseMinPassRaw, (threshold.minTotalMarks - safeInternal) * 2)
  );
  const achievable = rawRequired <= THEORY_MAX.eseRaw;

  return {
    grade: threshold.grade,
    gradePoints: threshold.gradePoints,
    targetMarks: threshold.minTotalMarks,
    requiredEseRaw: rawRequired,
    eseMax: THEORY_MAX.eseRaw,
    achievable,
    message: achievable
      ? `Need ${rawRequired} / ${THEORY_MAX.eseRaw} in End Semester Exam for ${threshold.grade}.`
      : 'Target grade not achievable.',
  };
}

export function calculateAllTargetGradeRequirements(
  internalMarks: number,
  scheme: CourseAssessmentScheme = 'theory',
  options?: { internalMax?: number; externalMax?: number }
): TargetGradeEseRequirement[] {
  return SIST_GRADE_THRESHOLDS.map((t) =>
    calculateRequiredEseForGrade(internalMarks, t.grade, scheme, options)
  );
}

export interface SistMarksSubjectRecord {
  courseCode: string;
  courseName: string;
  credits: number;
  scheme: CourseAssessmentScheme;
  // Theory raw inputs + configurable maxima
  cae1: number | null;
  cae1Maximum?: number;
  cae2: number | null;
  cae2Maximum?: number;
  assignment: number | null; // out of assignmentMaximum (default 100)
  assignmentMaximum?: number;
  eseMarks: number | null; // out of 100
  // Practical raw inputs
  continuousAssessment: number | null; // out of 30
  modelPractical: number | null; // out of 50
  endSemesterPractical: number | null; // out of 50
  // Project raw inputs
  review1?: number | null; // out of 20
  review2?: number | null; // out of 20
  guideAssessment?: number | null; // out of 10
  vivaVoce?: number | null; // out of 50
  // Custom raw inputs
  customInternal?: number | null;
  customInternalMax?: number;
  customExternal?: number | null;
  customExternalMax?: number;
  // Pre-scaled ERP internal (never double-converted)
  erpInternalMarks: number | null;
  erpPreScaledInternal: boolean;
  officialGrade: SistGradeLetter | null;
}

function isProjectSubject(name: string): boolean {
  return /\bproject\b|capstone|mini\s*project|thesis|dissertation|internship/i.test(name);
}

function isPracticalSubject(code: string, name: string, credits: number): boolean {
  const lowerName = name.toLowerCase();
  if (/\blab\b|laboratory|practical|workshop|studio/i.test(lowerName)) return true;
  if (/^scsa2|^scs4/i.test(code.trim()) && credits <= 2) return true;
  return false;
}

/**
 * Adapts ERP CAE marks from ResultsPayload into the Sathyabama Theory/Practical/Project/Custom
 * calculation model without ever double-converting already-scaled ERP internal values.
 */
export function adaptErpCaeMarksToSistSubjects(
  payload: ResultsPayload | null
): SistMarksSubjectRecord[] {
  const caeMarks: SubjectCaeMark[] = payload?.caeMarks ?? [];
  return caeMarks.map((item) => {
    const project = isProjectSubject(item.courseName);
    const practical = !project && isPracticalSubject(item.courseCode, item.courseName, item.credits);

    if (project) {
      const review1 =
        item.cae1 !== null
          ? Math.min(20, Math.round((item.cae1 / Math.max(1, item.cae1Max)) * 20 * 10) / 10)
          : null;
      const review2 =
        item.cae2 !== null
          ? Math.min(20, Math.round((item.cae2 / Math.max(1, item.cae2Max)) * 20 * 10) / 10)
          : null;
      const guide =
        item.internalBonus !== null
          ? Math.min(10, Math.round((item.internalBonus / Math.max(1, item.internalBonusMax)) * 10 * 10) / 10)
          : null;
      const hasAllThree = review1 !== null && review2 !== null && guide !== null;
      const erpInternal =
        item.standing !== 'pending' && item.internalMax > 0
          ? Math.min(50, (item.internalTotal / item.internalMax) * 50)
          : null;

      return {
        courseCode: item.courseCode,
        courseName: item.courseName,
        credits: item.credits > 0 ? item.credits : 4,
        scheme: 'project',
        cae1: null,
        cae1Maximum: THEORY_MAX.cae1,
        cae2: null,
        cae2Maximum: THEORY_MAX.cae2,
        assignment: null,
        assignmentMaximum: THEORY_MAX.assignment,
        eseMarks: null,
        continuousAssessment: null,
        modelPractical: null,
        endSemesterPractical: null,
        review1,
        review2,
        guideAssessment: guide,
        vivaVoce: null,
        customInternal: erpInternal,
        customInternalMax: 50,
        customExternal: null,
        customExternalMax: 50,
        erpInternalMarks: erpInternal,
        erpPreScaledInternal: !hasAllThree && erpInternal !== null,
        officialGrade: null,
      };
    }

    if (practical) {
      // Map ERP lab internal scores cleanly onto the 30 CA + 50 Model (20 scaled) scheme
      const ca =
        item.cae1 !== null
          ? Math.min(30, Math.round((item.cae1 / Math.max(1, item.cae1Max)) * 30 * 10) / 10)
          : null;
      const model =
        item.cae2 !== null
          ? Math.min(50, Math.round((item.cae2 / Math.max(1, item.cae2Max)) * 50 * 10) / 10)
          : null;
      const hasRawBoth = ca !== null && model !== null;
      const erpInternal =
        item.standing !== 'pending' && item.internalMax > 0
          ? Math.min(50, (item.internalTotal / item.internalMax) * 50)
          : null;

      return {
        courseCode: item.courseCode,
        courseName: item.courseName,
        credits: item.credits > 0 ? item.credits : 2,
        scheme: 'practical',
        cae1: null,
        cae1Maximum: THEORY_MAX.cae1,
        cae2: null,
        cae2Maximum: THEORY_MAX.cae2,
        assignment: null,
        assignmentMaximum: THEORY_MAX.assignment,
        eseMarks: null,
        continuousAssessment: ca,
        modelPractical: model,
        endSemesterPractical: null,
        review1: null,
        review2: null,
        guideAssessment: null,
        vivaVoce: null,
        customInternal: erpInternal,
        customInternalMax: 50,
        customExternal: null,
        customExternalMax: 50,
        erpInternalMarks: erpInternal,
        erpPreScaledInternal: !hasRawBoth && erpInternal !== null,
        officialGrade: null,
      };
    }

    // Theory subject: preserve actual ERP assessment maxima when provided
    const cae1Maximum = item.cae1Max > 0 ? item.cae1Max : THEORY_MAX.cae1;
    const cae2Maximum = item.cae2Max > 0 ? item.cae2Max : THEORY_MAX.cae2;
    const assignmentMaximum =
      item.internalBonusMax > 0
        ? item.internalBonusMax <= 10
          ? THEORY_MAX.assignment
          : item.internalBonusMax
        : THEORY_MAX.assignment;

    const cae1Raw =
      item.cae1 !== null ? Math.min(cae1Maximum, Math.max(0, item.cae1)) : null;
    const cae2Raw =
      item.cae2 !== null ? Math.min(cae2Maximum, Math.max(0, item.cae2)) : null;
    const assignmentOutOfMax =
      item.internalBonus !== null
        ? item.internalBonusMax <= 10
          ? Math.min(
              100,
              Math.round((item.internalBonus / Math.max(1, item.internalBonusMax)) * 100 * 10) / 10
            )
          : Math.min(assignmentMaximum, item.internalBonus)
        : null;

    const hasAllThreeRaw =
      cae1Raw !== null && cae2Raw !== null && assignmentOutOfMax !== null;
    const erpInternal =
      item.standing !== 'pending' && item.internalMax > 0
        ? Math.min(50, (item.internalTotal / item.internalMax) * 50)
        : null;

    return {
      courseCode: item.courseCode,
      courseName: item.courseName,
      credits: item.credits > 0 ? item.credits : 3,
      scheme: 'theory',
      cae1: cae1Raw,
      cae1Maximum,
      cae2: cae2Raw,
      cae2Maximum,
      assignment: assignmentOutOfMax,
      assignmentMaximum,
      eseMarks: null,
      continuousAssessment: null,
      modelPractical: null,
      endSemesterPractical: null,
      review1: null,
      review2: null,
      guideAssessment: null,
      vivaVoce: null,
      customInternal: erpInternal,
      customInternalMax: item.internalMax > 0 ? item.internalMax : 50,
      customExternal: null,
      customExternalMax: 50,
      erpInternalMarks: erpInternal,
      erpPreScaledInternal: !hasAllThreeRaw && erpInternal !== null,
      officialGrade: null,
    };
  });
}
