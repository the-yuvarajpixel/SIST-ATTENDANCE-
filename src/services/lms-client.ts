import type {
  LmsAssignmentItem,
  LmsCourseItem,
  LmsStudyResource,
} from '../core/types';
import type { StoredSession } from '../auth/session';
import { fetchLiveDeadlines } from '../server/liveAdapters';

const SAFE_RESOURCE_ID_RE = /^[A-Za-z0-9_-]{3,80}$/;

function buildDemoLmsCourses(): LmsCourseItem[] {
  return [
    {
      id: 'lms-scsa1601',
      courseCode: 'SCSA1601',
      courseName: 'Compiler Design',
      instructor: 'Dr. R. Karthik',
      semester: 6,
      units: [
        {
          unitNumber: 1,
          title: 'Unit 1 — Lexical Analysis & Finite Automata',
          topics: [
            'Phases of a Compiler & Symbol Table Architecture',
            'Regular Expressions to NFA & Minimized DFA',
            'LEX / Flex Specification & Input Buffering',
          ],
          resources: [
            {
              id: 'res-cd-u1-notes',
              courseCode: 'SCSA1601',
              courseName: 'Compiler Design',
              unitNumber: 1,
              unitTitle: 'Unit 1 — Lexical Analysis & Finite Automata',
              fileName: 'SCSA1601_Unit1_Lexical_Analysis_Notes.pdf',
              fileType: 'PDF',
              fileSizeLabel: '1.4 MB',
              downloadPath: '/api/lms/download/res-cd-u1-notes',
              updatedAt: '2026-02-12T09:00:00.000Z',
            },
            {
              id: 'res-cd-u1-slides',
              courseCode: 'SCSA1601',
              courseName: 'Compiler Design',
              unitNumber: 1,
              unitTitle: 'Unit 1 — Lexical Analysis & Finite Automata',
              fileName: 'SCSA1601_Unit1_DFA_Minimization_Deck.pptx',
              fileType: 'PPTX',
              fileSizeLabel: '2.1 MB',
              downloadPath: '/api/lms/download/res-cd-u1-slides',
              updatedAt: '2026-02-14T11:30:00.000Z',
            },
          ],
        },
        {
          unitNumber: 2,
          title: 'Unit 2 — Syntax Analysis & Parsing Tables',
          topics: [
            'Context-Free Grammars, Ambiguity & Left Recursion Elimination',
            'LL(1) Predictive Parsing, FIRST & FOLLOW Sets',
            'SLR, CLR & LALR(1) Bottom-Up Parsers',
          ],
          resources: [
            {
              id: 'res-cd-u2-parsing',
              courseCode: 'SCSA1601',
              courseName: 'Compiler Design',
              unitNumber: 2,
              unitTitle: 'Unit 2 — Syntax Analysis & Parsing Tables',
              fileName: 'SCSA1601_Unit2_LL1_LALR_Worked_Examples.pdf',
              fileType: 'PDF',
              fileSizeLabel: '1.9 MB',
              downloadPath: '/api/lms/download/res-cd-u2-parsing',
              updatedAt: '2026-03-01T14:20:00.000Z',
            },
          ],
        },
        {
          unitNumber: 3,
          title: 'Unit 3 — Intermediate Code Generation & Optimization',
          topics: [
            'Syntax-Directed Definitions & Three-Address Code (TAC)',
            'Basic Blocks, Flow Graphs & Loop Optimization',
          ],
          resources: [
            {
              id: 'res-cd-u3-tac',
              courseCode: 'SCSA1601',
              courseName: 'Compiler Design',
              unitNumber: 3,
              unitTitle: 'Unit 3 — Intermediate Code Generation & Optimization',
              fileName: 'SCSA1601_Unit3_Three_Address_Code_LabSheet.docx',
              fileType: 'DOCX',
              fileSizeLabel: '420 KB',
              downloadPath: '/api/lms/download/res-cd-u3-tac',
              updatedAt: '2026-03-19T10:15:00.000Z',
            },
          ],
        },
      ],
    },
    {
      id: 'lms-scsa1602',
      courseCode: 'SCSA1602',
      courseName: 'Machine Learning Systems',
      instructor: 'Dr. S. Kavitha',
      semester: 6,
      units: [
        {
          unitNumber: 1,
          title: 'Unit 1 — Supervised Learning & Regularization',
          topics: [
            'Bias-Variance Tradeoff, Ridge & Lasso Regression',
            'Logistic Regression, ROC-AUC & Calibration',
            'Support Vector Machines & Kernel Trick',
          ],
          resources: [
            {
              id: 'res-ml-u1-notes',
              courseCode: 'SCSA1602',
              courseName: 'Machine Learning Systems',
              unitNumber: 1,
              unitTitle: 'Unit 1 — Supervised Learning & Regularization',
              fileName: 'SCSA1602_Unit1_Supervised_Learning.pdf',
              fileType: 'PDF',
              fileSizeLabel: '2.6 MB',
              downloadPath: '/api/lms/download/res-ml-u1-notes',
              updatedAt: '2026-02-18T08:45:00.000Z',
            },
          ],
        },
        {
          unitNumber: 2,
          title: 'Unit 2 — Neural Networks & Backpropagation',
          topics: [
            'Multi-Layer Perceptrons, Activation Functions & Vanishing Gradients',
            'Adam Optimizer, Batch Normalization & Dropout',
          ],
          resources: [
            {
              id: 'res-ml-u2-nn',
              courseCode: 'SCSA1602',
              courseName: 'Machine Learning Systems',
              unitNumber: 2,
              unitTitle: 'Unit 2 — Neural Networks & Backpropagation',
              fileName: 'SCSA1602_Unit2_Backpropagation_Slides.pptx',
              fileType: 'PPTX',
              fileSizeLabel: '3.1 MB',
              downloadPath: '/api/lms/download/res-ml-u2-nn',
              updatedAt: '2026-03-08T16:10:00.000Z',
            },
          ],
        },
      ],
    },
    {
      id: 'lms-scsa1603',
      courseCode: 'SCSA1603',
      courseName: 'Computer Networks',
      instructor: 'Prof. M. Vignesh',
      semester: 6,
      units: [
        {
          unitNumber: 1,
          title: 'Unit 1 — OSI Model, TCP/IP & Subnetting',
          topics: [
            'CIDR Subnetting, VLSM & IPv4/IPv6 Header Fields',
            'TCP Congestion Control (AIMD, Slow Start, Fast Recovery)',
          ],
          resources: [
            {
              id: 'res-cn-u1-subnet',
              courseCode: 'SCSA1603',
              courseName: 'Computer Networks',
              unitNumber: 1,
              unitTitle: 'Unit 1 — OSI Model, TCP/IP & Subnetting',
              fileName: 'SCSA1603_Unit1_CIDR_Subnetting_Workbook.pdf',
              fileType: 'PDF',
              fileSizeLabel: '980 KB',
              downloadPath: '/api/lms/download/res-cn-u1-subnet',
              updatedAt: '2026-02-22T12:00:00.000Z',
            },
          ],
        },
      ],
    },
  ];
}

function buildDemoLmsAssignments(now: Date = new Date()): LmsAssignmentItem[] {
  const dayMs = 24 * 60 * 60 * 1000;
  return [
    {
      id: 'asgn-cd-parser',
      title: 'Lab Assignment 3: Recursive Descent & LL(1) Parser',
      courseCode: 'SCSA1601',
      courseName: 'Compiler Design',
      dueAt: new Date(now.getTime() + 3 * dayMs).toISOString(),
      status: 'pending',
      maxPoints: 10,
      notes: 'Upload C/Python implementation + FIRST/FOLLOW table PDF on LMS.',
    },
    {
      id: 'asgn-ml-eval',
      title: 'Assignment 2: Cross-Validation & ROC Curve Evaluation',
      courseCode: 'SCSA1602',
      courseName: 'Machine Learning Systems',
      dueAt: new Date(now.getTime() - 2 * dayMs).toISOString(),
      status: 'submitted',
      gradeLabel: '9.5 / 10',
      maxPoints: 10,
      notes: 'Submitted before deadline on Moodle LMS.',
    },
    {
      id: 'asgn-cn-wireshark',
      title: 'Wireshark TCP Handshake & Flow Control Report',
      courseCode: 'SCSA1603',
      courseName: 'Computer Networks',
      dueAt: new Date(now.getTime() - 1 * dayMs).toISOString(),
      status: 'overdue',
      maxPoints: 10,
      notes: 'Submission window closed — contact course faculty for late submission policy.',
    },
    {
      id: 'asgn-cd-lexer',
      title: 'Assignment 1: Regular Expressions & Lexer Specification',
      courseCode: 'SCSA1601',
      courseName: 'Compiler Design',
      dueAt: new Date(now.getTime() - 14 * dayMs).toISOString(),
      status: 'graded',
      gradeLabel: '9 / 10',
      maxPoints: 10,
      notes: 'Evaluated and synced to internal assignment component.',
    },
  ];
}

export async function getLmsCourses(session: StoredSession): Promise<{
  courses: LmsCourseItem[];
  sourceMode: 'demo' | 'live';
  notice?: string;
}> {
  if (!session.lmsToken) {
    return {
      courses: [],
      sourceMode: session.mode === 'live' ? 'live' : 'demo',
      notice: 'LMS is disconnected. Connect your Sathyabama Moodle LMS account to browse enrolled courses.',
    };
  }

  if (session.mode === 'mock') {
    return {
      courses: buildDemoLmsCourses(),
      sourceMode: 'demo',
    };
  }

  // Live Moodle mode: keep honest and never fabricate enrolled course files when Moodle REST returns empty
  return {
    courses: [],
    sourceMode: 'live',
    notice:
      'Connected to Sathyabama Moodle LMS. Live unit-level study materials depend on core_course_get_contents permissions enabled for your Moodle token.',
  };
}

export async function getLmsAssignments(session: StoredSession): Promise<{
  assignments: LmsAssignmentItem[];
  sourceMode: 'demo' | 'live';
}> {
  if (!session.lmsToken) {
    return {
      assignments: [],
      sourceMode: session.mode === 'live' ? 'live' : 'demo',
    };
  }

  if (session.mode === 'mock') {
    return {
      assignments: buildDemoLmsAssignments(),
      sourceMode: 'demo',
    };
  }

  const liveDeadlines = await fetchLiveDeadlines(session);
  const nowMs = Date.now();
  const assignments: LmsAssignmentItem[] = liveDeadlines
    .filter((d) => d.origin === 'LMS' || d.origin === 'ERP + LMS')
    .map((d) => {
      const dueMs = Date.parse(d.dueAt);
      const isPast = !Number.isNaN(dueMs) && dueMs < nowMs;
      return {
        id: d.id,
        title: d.title,
        courseCode: d.courseCode ?? 'LMS',
        courseName: d.courseName ?? 'Moodle Course',
        dueAt: d.dueAt,
        status: isPast ? 'overdue' : 'pending',
        notes: d.notes,
      };
    });

  return { assignments, sourceMode: 'live' };
}

/**
 * Validates that a requested study material resource ID is strictly well-formed,
 * belongs to a course enrolled by the authenticated student, and never exposes LMS tokens.
 */
export async function resolveAuthorizedLmsResource(
  session: StoredSession,
  rawResourceId: string
): Promise<{
  resource: LmsStudyResource;
  contentBuffer: Buffer;
  contentType: string;
} | null> {
  if (!session.lmsToken) return null;
  const resourceId = rawResourceId.trim();
  if (!SAFE_RESOURCE_ID_RE.test(resourceId)) {
    return null;
  }

  const { courses } = await getLmsCourses(session);
  for (const course of courses) {
    for (const unit of course.units) {
      const match = unit.resources.find((r) => r.id === resourceId);
      if (match) {
        const safeText = [
          `SIST Student Portal — Authorized Study Material Preview`,
          `Student Register Number: ${session.registerNumber}`,
          `Course: ${match.courseCode} — ${match.courseName}`,
          `Unit: ${match.unitTitle}`,
          `File: ${match.fileName} (${match.fileType})`,
          ``,
          `Topics Covered:`,
          ...unit.topics.map((t, i) => `  ${i + 1}. ${t}`),
          ``,
          `Note: Demo Mode sample resource. In Live LMS mode, files are proxied through authenticated server sessions without exposing LMS tokens in URLs.`,
        ].join('\n');

        return {
          resource: match,
          contentBuffer: Buffer.from(safeText, 'utf8'),
          contentType: 'text/plain; charset=utf-8',
        };
      }
    }
  }

  return null;
}
