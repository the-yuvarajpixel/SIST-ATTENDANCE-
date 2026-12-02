import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Download,
  FileText,
  FolderOpen,
  RefreshCw,
} from 'lucide-react';
import type { LmsAssignmentItem, LmsCourseItem, SessionUser } from '../core/types';
import { api } from '../lib/api';
import { ConnectLMS } from '../pages/ConnectLMS';

interface LmsPortalViewProps {
  user: SessionUser;
  onSessionUpdated: (user: SessionUser) => void;
}

type AssignmentFilter = 'all' | 'pending' | 'submitted' | 'overdue' | 'graded';

export function LmsPortalView({ user, onSessionUpdated }: LmsPortalViewProps) {
  const [courses, setCourses] = useState<LmsCourseItem[]>([]);
  const [assignments, setAssignments] = useState<LmsAssignmentItem[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [selectedUnitNum, setSelectedUnitNum] = useState<number>(1);
  const [assignmentFilter, setAssignmentFilter] = useState<AssignmentFilter>('all');

  const loadLmsData = useCallback(
    async (refresh = false) => {
      if (!user.lmsConnected) {
        setCourses([]);
        setAssignments([]);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const [coursesEnv, assignEnv] = await Promise.all([
          api.getLmsCourses(refresh),
          api.getLmsAssignments(refresh),
        ]);
        const nextCourses = coursesEnv.data.courses ?? [];
        setCourses(nextCourses);
        setNotice(coursesEnv.data.notice ?? null);
        setAssignments(assignEnv.data.assignments ?? []);
        if (nextCourses.length > 0) {
          setSelectedCourseId((prev) =>
            nextCourses.some((c) => c.id === prev) ? prev : nextCourses[0].id
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load LMS courses and assignments.');
      } finally {
        setLoading(false);
      }
    },
    [user.lmsConnected]
  );

  useEffect(() => {
    void loadLmsData(false);
  }, [loadLmsData]);

  const activeCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) ?? courses[0] ?? null,
    [courses, selectedCourseId]
  );

  useEffect(() => {
    if (activeCourse && activeCourse.units.length > 0) {
      if (!activeCourse.units.some((u) => u.unitNumber === selectedUnitNum)) {
        setSelectedUnitNum(activeCourse.units[0].unitNumber);
      }
    }
  }, [activeCourse, selectedUnitNum]);

  const activeUnit = useMemo(
    () => activeCourse?.units.find((u) => u.unitNumber === selectedUnitNum) ?? activeCourse?.units[0] ?? null,
    [activeCourse, selectedUnitNum]
  );

  const filteredAssignments = useMemo(
    () =>
      assignmentFilter === 'all'
        ? assignments
        : assignments.filter((a) => a.status === assignmentFilter),
    [assignments, assignmentFilter]
  );

  return (
    <div className="space-y-6">
      {/* Isolated LMS Connection & Disconnect Card */}
      <ConnectLMS user={user} onSessionUpdated={onSessionUpdated} />

      {user.lmsConnected && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-3xl leading-none tracking-wide text-slate-900">
                Enrolled Courses, Unit Materials &amp; Assignments
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Downloads are served through your authenticated server session — Moodle tokens are never exposed in download URLs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadLmsData(true)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh LMS
            </button>
          </div>

          {notice && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{notice}</span>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Course & Unit Browser */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Enrolled Courses List */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <BookOpen className="h-4 w-4 text-teal-600" />
                <h3 className="font-display text-xl tracking-wide text-slate-900">
                  Enrolled Courses ({courses.length})
                </h3>
              </div>
              <div className="mt-3 space-y-2">
                {courses.map((course) => {
                  const selected = activeCourse?.id === course.id;
                  return (
                    <button
                      key={course.id}
                      type="button"
                      onClick={() => setSelectedCourseId(course.id)}
                      className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                        selected
                          ? 'border-teal-500 bg-teal-50/70'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <p className="font-mono text-[11px] font-bold text-teal-700">
                          {course.courseCode}
                        </p>
                        <p className="text-xs font-bold text-slate-900">{course.courseName}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {course.instructor} · {course.units.length} {course.units.length === 1 ? 'unit' : 'units'}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                    </button>
                  );
                })}
                {courses.length === 0 && !loading && (
                  <p className="py-4 text-center text-xs text-slate-500">
                    No enrolled courses available for this session.
                  </p>
                )}
              </div>
            </div>

            {/* Unit-wise Topics & Material Downloads */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-8">
              {activeCourse ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <span className="font-mono text-xs font-bold text-teal-700">
                        {activeCourse.courseCode}
                      </span>
                      <h3 className="font-display text-2xl leading-tight tracking-wide text-slate-900">
                        {activeCourse.courseName}
                      </h3>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {activeCourse.units.map((unit) => (
                        <button
                          key={unit.unitNumber}
                          type="button"
                          onClick={() => setSelectedUnitNum(unit.unitNumber)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                            activeUnit?.unitNumber === unit.unitNumber
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          Unit {unit.unitNumber}
                        </button>
                      ))}
                    </div>
                  </div>

                  {activeUnit && (
                    <div className="mt-4 space-y-4">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">{activeUnit.title}</h4>
                        <ul className="mt-2 space-y-1.5">
                          {activeUnit.topics.map((topic) => (
                            <li key={topic} className="flex items-start gap-2 text-xs text-slate-600">
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
                              <span>{topic}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="border-t border-slate-100 pt-4">
                        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <FolderOpen className="h-3.5 w-3.5" />
                          Study Materials ({activeUnit.resources.length})
                        </div>
                        <div className="mt-2.5 space-y-2">
                          {activeUnit.resources.map((res) => (
                            <div
                              key={res.id}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3"
                            >
                              <div className="flex items-center gap-3">
                                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-teal-700 shadow-xs">
                                  <FileText className="h-4 w-4" />
                                </div>
                                <div>
                                  <p className="text-xs font-bold text-slate-900">{res.fileName}</p>
                                  <p className="text-[11px] text-slate-500">
                                    {res.fileType} · {res.fileSizeLabel}
                                  </p>
                                </div>
                              </div>
                              <a
                                href={res.downloadPath}
                                download={res.fileName}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
                              >
                                <Download className="h-3.5 w-3.5" />
                                Download
                              </a>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="py-12 text-center text-xs text-slate-500">
                  Select an enrolled course to browse unit-wise notes and study materials.
                </div>
              )}
            </div>
          </div>

          {/* LMS Assignment Tracker */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-5 w-5 text-teal-600" />
                <h3 className="font-display text-2xl tracking-wide text-slate-900">
                  LMS Assignments &amp; Submission Status
                </h3>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['all', 'pending', 'submitted', 'overdue', 'graded'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setAssignmentFilter(status)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition ${
                      assignmentFilter === status
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {filteredAssignments.map((item) => {
                const statusBadge =
                  item.status === 'graded'
                    ? 'bg-emerald-100 text-emerald-800'
                    : item.status === 'submitted'
                      ? 'bg-teal-100 text-teal-800'
                      : item.status === 'overdue'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-800';
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[11px] font-bold text-teal-700">
                          {item.courseCode} · {item.courseName}
                        </span>
                        <h4 className="mt-0.5 text-sm font-bold text-slate-900">{item.title}</h4>
                      </div>
                      <span className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${statusBadge}`}>
                        {item.status}
                      </span>
                    </div>
                    {item.notes && <p className="mt-1.5 text-xs text-slate-600">{item.notes}</p>}
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span>Due: {new Date(item.dueAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                      {item.gradeLabel && (
                        <span className="font-mono font-bold text-emerald-700">
                          Score: {item.gradeLabel}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
              {filteredAssignments.length === 0 && (
                <p className="col-span-full py-6 text-center text-xs text-slate-500">
                  No assignments match the selected status filter.
                </p>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export default LmsPortalView;
