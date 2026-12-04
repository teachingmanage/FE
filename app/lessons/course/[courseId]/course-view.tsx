"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Lesson,
  LessonChapter,
  LessonCourse,
  apiLessons,
} from "../../../lib/teaching";
import {
  Lang,
  LessonsHeader,
  LoadingScreen,
  NoAccessScreen,
  btnGhost,
  btnPrimary,
  card,
  daysSince,
  formatDay,
  inputCls,
  labelCls,
  lessonStatus,
  normalize,
  statusRowCls,
  statusTitleCls,
  useLessonSession,
} from "../../shared";
import { translate } from "../../../lib/i18n";

type Filter = "all" | "todo" | "done";

// The curriculum of one course, with the two ticks on every lesson.
//
// The course id is passed in as a prop (rather than read with `useParams`
// here) so this component can be rendered from inside a <Suspense> boundary.
export default function CourseView({ courseId }: { courseId: string }) {
  const { user, lang, t, sessionResolved, noAccess } = useLessonSession();

  const [courses, setCourses] = useState<LessonCourse[]>([]);
  const [loading, setLoading] = useState(true);

  // Which chapters are expanded. `null` means "use the default", which is
  // every chapter expanded the first time the page opens.
  const [collapsed, setCollapsed] = useState<Set<string> | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  // The lesson whose note is currently open for editing.
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // The lesson whose material form is currently open.
  const [materialFor, setMaterialFor] = useState<string | null>(null);
  const [materialForm, setMaterialForm] = useState({ title: "", url: "", kind: "video" });

  const [toast, setToast] = useState("");

  // Load the curriculum once a session exists.
  useEffect(() => {
    if (!sessionResolved || !user) return;

    let cancelled = false;
    apiLessons
      .list()
      .then((list) => {
        if (cancelled) return;
        setCourses(list);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, sessionResolved]);

  // Only the requested course is shown.
  const course = useMemo(
    () => courses.find((c) => c.id === courseId) ?? null,
    [courses, courseId]
  );

  // Every lesson in the course, flattened. Used for the counters and for
  // applying the filter.
  const allLessons = useMemo(() => {
    const out: Lesson[] = [];
    for (const ch of course?.chapters ?? []) {
      for (const section of ch.sections) {
        for (const lesson of section.lessons) out.push(lesson);
      }
    }
    return out;
  }, [course]);

  const taughtCount = useMemo(
    () => allLessons.filter((l) => l.completed).length,
    [allLessons]
  );
  const homeworkCount = useMemo(
    () => allLessons.filter((l) => l.homeworkDone).length,
    [allLessons]
  );

  // The search + filter are applied per chapter, so a chapter is only shown
  // when it still contains a matching lesson.
  const query = normalize(search);
  const matches = useCallback(
    (lesson: Lesson) => {
      const status = lessonStatus(lesson);
      if (filter === "done" && status !== "done") return false;
      if (filter === "todo" && status === "done") return false;
      if (!query) return true;
      return normalize(lesson.title).includes(query);
    },
    [filter, query]
  );

  const isCollapsed = useCallback(
    (chapterId: string) => (collapsed?.has(chapterId) ?? false),
    [collapsed]
  );

  const toggleChapter = useCallback((chapterId: string) => {
    setCollapsed((prev) => {
      const set = new Set(prev ?? []);
      if (set.has(chapterId)) set.delete(chapterId);
      else set.add(chapterId);
      return set;
    });
  }, []);

  // "Expand all" / "Collapse all" apply to the chapters that are currently
  // visible (i.e. the ones matching the search).
  const visibleChapters = useMemo(() => {
    const out: { chapter: LessonChapter; count: number }[] = [];
    for (const ch of course?.chapters ?? []) {
      const count = ch.sections.reduce(
        (sum, s) => sum + s.lessons.filter(matches).length,
        0
      );
      if (count > 0) out.push({ chapter: ch, count });
    }
    return out;
  }, [course, matches]);

  const setAllCollapsed = useCallback(
    (collapsedAll: boolean) => {
      const set = new Set<string>();
      if (collapsedAll) {
        for (const c of visibleChapters) set.add(c.chapter.id);
      }
      setCollapsed(set);
    },
    [visibleChapters]
  );

  function showError(e: unknown, fallback: string) {
    setToast(e instanceof Error ? e.message : fallback);
    window.setTimeout(() => setToast(""), 5000);
  }

  // Replaces one lesson inside the course tree.
  function applyLesson(lessonId: string, patch: Partial<Lesson>) {
    setCourses((prev) =>
      prev.map((c) =>
        c.id !== courseId
          ? c
          : {
              ...c,
              chapters: c.chapters.map((ch) => ({
                ...ch,
                sections: ch.sections.map((section) => ({
                  ...section,
                  lessons: section.lessons.map((lesson) =>
                    lesson.id === lessonId ? { ...lesson, ...patch } : lesson
                  ),
                })),
              })),
            }
      )
    );
  }

  // Flips one of the two ticks.
  //
  // The change is applied locally right away, so the tick reacts immediately;
  // the server is updated right after and the state is rolled back if the
  // request fails. The date is stamped locally too, so the "days since" badge
  // appears without waiting for the round trip.
  async function toggleTick(
    lesson: Lesson,
    which: "completed" | "homeworkDone"
  ) {
    const next = !lesson[which];
    const now = new Date().toISOString();

    const patch: Partial<Lesson> = which === "completed"
      ? {
          completed: next,
          // Clearing the tick clears the date too, matching the server.
          completedAt: next ? now : null,
        }
      : {
          homeworkDone: next,
          homeworkCompletedAt: next ? now : null,
        };

    applyLesson(lesson.id, patch);

    try {
      const saved = await apiLessons.setProgress(lesson.id, { [which]: next });
      // Take the server's dates so the two sides agree exactly.
      applyLesson(lesson.id, {
        completed: saved.completed,
        completedAt: saved.completedAt,
        homeworkDone: saved.homeworkDone,
        homeworkCompletedAt: saved.homeworkCompletedAt,
      });
    } catch (e) {
      applyLesson(lesson.id, { [which]: lesson[which] });
      showError(e, t("errLessonProgress"));
    }
  }

  function openNote(lesson: Lesson) {
    setNoteFor(lesson.id);
    setNoteDraft(lesson.note);
  }

  async function saveNote(lesson: Lesson) {
    setSavingNote(true);
    const note = noteDraft.trim();
    applyLesson(lesson.id, { note });
    try {
      await apiLessons.setProgress(lesson.id, { note });
      setNoteFor(null);
    } catch (e) {
      applyLesson(lesson.id, { note: lesson.note });
      showError(e, t("errLessonProgress"));
    } finally {
      setSavingNote(false);
    }
  }

  async function addMaterial(lesson: Lesson) {
    const title = materialForm.title.trim();
    const url = materialForm.url.trim();
    if (!title || !url) return;
    try {
      const m = await apiLessons.addMaterial(lesson.id, title, url, materialForm.kind);
      applyLesson(lesson.id, { materials: [...lesson.materials, m] });
      setMaterialForm({ title: "", url: "", kind: materialForm.kind });
      setMaterialFor(null);
    } catch (e) {
      showError(e, t("errLessonProgress"));
    }
  }

  async function removeMaterial(lesson: Lesson, materialId: string) {
    const previous = lesson.materials;
    applyLesson(lesson.id, { materials: previous.filter((m) => m.id !== materialId) });
    try {
      await apiLessons.removeMaterial(materialId);
    } catch (e) {
      applyLesson(lesson.id, { materials: previous });
      showError(e, t("errLessonProgress"));
    }
  }

  // ---------------- header ----------------
  const header = (
    <LessonsHeader
      user={user}
      lang={lang}
      t={t}
      title={course?.title ?? t("lessonsTitle")}
      back={
        <Link
          href="/lessons"
          className="ml-2 shrink-0 rounded-xl bg-white/15 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-white/25"
        >
          ← {t("lessonsBackToCourses")}
        </Link>
      }
    />
  );

  // ---------------- states ----------------
  //
  // The order matters: the "no session" case must be checked before the
  // loading case, otherwise a signed-out visitor would sit on the spinner
  // forever (nothing is ever loaded for a visitor who is not signed in).
  if (!sessionResolved) {
    return <LoadingScreen t={t} header={header} />;
  }

  if (noAccess || !user) {
    return (
      <div className="flex min-h-screen flex-1 flex-col bg-slate-100">
        {header}
        <NoAccessScreen t={t} />
      </div>
    );
  }

  if (loading && courses.length === 0) {
    return <LoadingScreen t={t} header={header} />;
  }

  if (!course) {
    return (
      <div className="flex min-h-screen flex-1 flex-col bg-slate-100">
        {header}
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-3 px-6 py-20 text-center">
          <div className="text-5xl">📭</div>
          <p className="text-lg font-extrabold text-slate-800">
            {t("lessonsNoResults")}
          </p>
          <Link href="/lessons" className={btnPrimary}>
            ← {t("lessonsBackToCourses")}
          </Link>
        </div>
      </div>
    );
  }

  // ---------------- main ----------------
  return (
    <div className="flex min-h-screen flex-1 flex-col bg-slate-100 text-slate-900">
      {header}

      {toast && (
        <div className="fixed top-20 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 shadow-xl">
          ⚠️ {toast}
        </div>
      )}

      <div className="mx-auto w-full max-w-6xl flex-1 px-3 py-5 sm:px-6 sm:py-6">
        {/* summary */}
        <div className={`${card} overflow-hidden`}>
          <div className="bg-gradient-to-r from-indigo-500 to-violet-600 px-5 py-4 text-white">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="truncate text-xl font-extrabold tracking-tight">
                  {course.title}
                </h1>
                <p className="mt-0.5 text-sm font-medium text-white/85">
                  {t("lessonsIntro")}
                </p>
              </div>
              <div className="flex gap-2">
                <div className="rounded-xl bg-white/20 px-4 py-2 text-right backdrop-blur">
                  <div className="text-2xl font-extrabold">
                    {taughtCount}/{allLessons.length}
                  </div>
                  <div className="text-xs font-semibold tracking-wide text-white/85 uppercase">
                    {t("lessonsCourseTaught")}
                  </div>
                </div>
                <div className="rounded-xl bg-white/20 px-4 py-2 text-right backdrop-blur">
                  <div className="text-2xl font-extrabold">
                    {homeworkCount}/{allLessons.length}
                  </div>
                  <div className="text-xs font-semibold tracking-wide text-white/85 uppercase">
                    {t("lessonsCourseHomework")}
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/30">
              <div
                className="h-full rounded-full bg-white transition-all"
                style={{
                  width: `${allLessons.length ? (taughtCount / allLessons.length) * 100 : 0}%`,
                }}
              />
            </div>
          </div>

          {/* toolbar */}
          <div className="flex flex-wrap items-center gap-2 px-5 py-4">
            <div className="min-w-[200px] flex-1">
              <input
                className={inputCls}
                placeholder={t("lessonsSearch")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="inline-flex items-center gap-0.5 rounded-xl bg-slate-100 p-0.5 text-xs font-bold">
              {(
                [
                  ["all", t("lessonsAll")],
                  ["todo", t("lessonsNotStarted")],
                  ["done", t("lessonsDone")],
                ] as [Filter, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFilter(value)}
                  aria-pressed={filter === value}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    filter === value
                      ? "bg-white text-indigo-700 shadow"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setAllCollapsed(true)} className={btnGhost}>
              {t("lessonsCollapseAll")}
            </button>
            <button type="button" onClick={() => setAllCollapsed(false)} className={btnGhost}>
              {t("lessonsExpandAll")}
            </button>
          </div>
        </div>

        {/* chapters */}
        <div className="mt-4 space-y-3">
          {visibleChapters.length === 0 && (
            <p className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-10 text-center text-sm font-medium text-slate-500">
              {t("lessonsNoResults")}
            </p>
          )}

          {visibleChapters.map(({ chapter: ch, count }) => {
            const open = !isCollapsed(ch.id);
            const chapterTaught = ch.sections.reduce(
              (sum, s) => sum + s.lessons.filter((l) => l.completed).length,
              0
            );
            const chapterHomework = ch.sections.reduce(
              (sum, s) => sum + s.lessons.filter((l) => l.homeworkDone).length,
              0
            );
            const chapterTotal = ch.sections.reduce(
              (sum, s) => sum + s.lessons.length,
              0
            );

            return (
              <div key={ch.id} className={`${card} overflow-hidden`}>
                <button
                  type="button"
                  onClick={() => toggleChapter(ch.id)}
                  aria-expanded={open}
                  className="flex w-full items-center gap-3 bg-slate-50 px-5 py-3.5 text-left transition hover:bg-slate-100"
                >
                  <span
                    className={`text-slate-400 transition-transform ${open ? "rotate-90" : ""}`}
                  >
                    ▶
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-extrabold text-slate-900">{ch.title}</div>
                    <div className="mt-0.5 text-xs font-semibold text-slate-500">
                      {t("lessonsProgress", { done: chapterTaught, total: chapterTotal })} ·{" "}
                      {t("lessonsCourseHomework")} {chapterHomework}/{chapterTotal} ·{" "}
                      {t("lessonsCount", { n: count })}
                    </div>
                  </div>
                  <div className="h-2 w-24 shrink-0 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{
                        width: `${chapterTotal ? (chapterTaught / chapterTotal) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </button>

                {open && (
                  <div className="divide-y divide-slate-100">
                    {ch.sections.map((section) => {
                      const visible = section.lessons.filter(matches);
                      if (visible.length === 0) return null;
                      return (
                        <div key={section.id} className="px-4 py-3 sm:px-5">
                          <h3 className="text-xs font-extrabold tracking-widest text-slate-500 uppercase">
                            {section.title}
                          </h3>
                          <ul className="mt-2 space-y-1.5">
                            {visible.map((lesson) => (
                              <li key={lesson.id}>
                                <LessonRow
                                  lesson={lesson}
                                  lang={lang}
                                  t={t}
                                  noteOpen={noteFor === lesson.id}
                                  noteDraft={noteDraft}
                                  savingNote={savingNote}
                                  materialOpen={materialFor === lesson.id}
                                  materialForm={materialForm}
                                  onToggleTaught={() => toggleTick(lesson, "completed")}
                                  onToggleHomework={() => toggleTick(lesson, "homeworkDone")}
                                  onOpenNote={() => openNote(lesson)}
                                  onNoteDraft={setNoteDraft}
                                  onSaveNote={() => saveNote(lesson)}
                                  onCancelNote={() => setNoteFor(null)}
                                  onToggleMaterial={() => {
                                    setMaterialFor(
                                      materialFor === lesson.id ? null : lesson.id
                                    );
                                    setMaterialForm({ title: "", url: "", kind: "video" });
                                  }}
                                  onMaterialForm={setMaterialForm}
                                  onAddMaterial={() => addMaterial(lesson)}
                                  onRemoveMaterial={(m) => removeMaterial(lesson, m)}
                                />
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// A single lesson row: the two ticks, the title, the note and the materials.
//
// The row colour follows the lesson status: white while nothing is ticked,
// yellow once it is taught but the homework is outstanding, green when both
// are done.
function LessonRow({
  lesson,
  lang,
  t,
  noteOpen,
  noteDraft,
  savingNote,
  materialOpen,
  materialForm,
  onToggleTaught,
  onToggleHomework,
  onOpenNote,
  onNoteDraft,
  onSaveNote,
  onCancelNote,
  onToggleMaterial,
  onMaterialForm,
  onAddMaterial,
  onRemoveMaterial,
}: {
  lesson: Lesson;
  lang: Lang;
  t: (
    key: Parameters<typeof translate>[1],
    vars?: Record<string, string | number>
  ) => string;
  noteOpen: boolean;
  noteDraft: string;
  savingNote: boolean;
  materialOpen: boolean;
  materialForm: { title: string; url: string; kind: string };
  onToggleTaught: () => void;
  onToggleHomework: () => void;
  onOpenNote: () => void;
  onNoteDraft: (v: string) => void;
  onSaveNote: () => void;
  onCancelNote: () => void;
  onToggleMaterial: () => void;
  onMaterialForm: (f: { title: string; url: string; kind: string }) => void;
  onAddMaterial: () => void;
  onRemoveMaterial: (materialId: string) => void;
}) {
  const status = lessonStatus(lesson);

  // The homework is outstanding: the lesson was covered, but the homework
  // has not been ticked off yet. The badge counts the days since.
  const pendingDays =
    lesson.completed && !lesson.homeworkDone ? daysSince(lesson.completedAt) : 0;

  return (
    <div className={`rounded-xl border px-3 py-2.5 transition ${statusRowCls[status]}`}>
      <div className="flex items-start gap-3">
        {/* the two ticks */}
        <div className="mt-0.5 flex shrink-0 flex-col items-center gap-1">
          <TickButton
            on={lesson.completed}
            onClick={onToggleTaught}
            label={lesson.completed ? t("lessonsMarkNotDone") : t("lessonsMarkDone")}
            activeCls="border-emerald-500 bg-emerald-500 text-white"
            idleCls="border-slate-300 bg-white text-transparent hover:border-emerald-400 hover:bg-emerald-50"
          />
          <TickButton
            on={lesson.homeworkDone}
            onClick={onToggleHomework}
            label={
              lesson.homeworkDone
                ? t("lessonsMarkHomeworkNotDone")
                : t("lessonsMarkHomeworkDone")
            }
            activeCls="border-amber-500 bg-amber-500 text-white"
            idleCls="border-slate-300 bg-white text-transparent hover:border-amber-400 hover:bg-amber-50"
          />
          {pendingDays > 0 && (
            <span
              title={t("lessonsPendingHomeworkTitle", { n: pendingDays })}
              className="rounded-md bg-amber-500 px-1.5 py-0.5 text-[10px] font-extrabold whitespace-nowrap text-white"
            >
              {t("lessonsPendingHomework", { n: pendingDays })}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className={`text-sm font-semibold ${statusTitleCls[status]}`}>
            {lesson.title}
          </div>

          {/* the dates each tick was set */}
          {(lesson.completedAt || lesson.homeworkCompletedAt) && (
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-medium text-slate-500">
              {lesson.completedAt && (
                <span title={t("lessonsTaughtOn", { date: formatDay(lesson.completedAt, lang) })}>
                  ✓ {t("lessonsTickTaught")}: {formatDay(lesson.completedAt, lang)}
                </span>
              )}
              {lesson.homeworkCompletedAt && (
                <span
                  title={t("lessonsHomeworkOn", {
                    date: formatDay(lesson.homeworkCompletedAt, lang),
                  })}
                >
                  ✓ {t("lessonsTickHomework")}:{" "}
                  {formatDay(lesson.homeworkCompletedAt, lang)}
                </span>
              )}
            </div>
          )}

          {lesson.note && !noteOpen && (
            <button
              type="button"
              onClick={onOpenNote}
              className="mt-1 block max-w-full truncate text-left text-xs font-medium text-slate-500 italic hover:text-indigo-600"
            >
              “{lesson.note}”
            </button>
          )}

          {/* materials */}
          {lesson.materials.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {lesson.materials.map((m) => (
                <li key={m.id} className="inline-flex items-center gap-1">
                  <a
                    href={m.url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-700 transition hover:bg-indigo-100 hover:text-indigo-700"
                  >
                    🔗 {m.title}
                  </a>
                  <button
                    type="button"
                    onClick={() => onRemoveMaterial(m.id)}
                    aria-label={t("delete")}
                    className="rounded-md px-1 text-[11px] font-bold text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* note editor */}
          {noteOpen && (
            <div className="mt-2">
              <label className={labelCls}>{t("lessonsNote")}</label>
              <textarea
                className={`${inputCls} min-h-20 resize-y`}
                placeholder={t("lessonsNotePlaceholder")}
                value={noteDraft}
                onChange={(e) => onNoteDraft(e.target.value)}
              />
              <div className="mt-1.5 flex gap-2">
                <button
                  type="button"
                  onClick={onSaveNote}
                  disabled={savingNote}
                  className={btnPrimary}
                >
                  {savingNote ? "…" : t("lessonsSaveNote")}
                </button>
                <button type="button" onClick={onCancelNote} className={btnGhost}>
                  {t("cancel")}
                </button>
              </div>
            </div>
          )}

          {/* material form */}
          {materialOpen && (
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_120px_auto]">
              <input
                className={inputCls}
                placeholder={t("lessonsMaterialTitle")}
                value={materialForm.title}
                onChange={(e) => onMaterialForm({ ...materialForm, title: e.target.value })}
              />
              <input
                className={inputCls}
                placeholder={t("lessonsMaterialUrl")}
                value={materialForm.url}
                onChange={(e) => onMaterialForm({ ...materialForm, url: e.target.value })}
              />
              <select
                className={inputCls}
                value={materialForm.kind}
                onChange={(e) => onMaterialForm({ ...materialForm, kind: e.target.value })}
              >
                <option value="video">{t("lessonsMaterialKind")}: Video</option>
                <option value="material">{t("lessonsMaterialKind")}: Tài liệu</option>
                <option value="homework">{t("lessonsMaterialKind")}: BTVN</option>
              </select>
              <button
                type="button"
                onClick={onAddMaterial}
                disabled={!materialForm.title.trim() || !materialForm.url.trim()}
                className={btnPrimary}
              >
                {t("add")}
              </button>
            </div>
          )}
        </div>

        {/* row actions */}
        <div className="flex shrink-0 flex-col gap-1">
          <button
            type="button"
            onClick={onOpenNote}
            title={t("lessonsNote")}
            aria-label={t("lessonsNote")}
            className={btnGhost}
          >
            ✎
          </button>
          <button
            type="button"
            onClick={onToggleMaterial}
            title={t("lessonsAddMaterial")}
            aria-label={t("lessonsAddMaterial")}
            className={btnGhost}
          >
            🔗
          </button>
        </div>
      </div>
    </div>
  );
}

// One of the two checkboxes on a lesson.
function TickButton({
  on,
  onClick,
  label,
  activeCls,
  idleCls,
}: {
  on: boolean;
  onClick: () => void;
  label: string;
  activeCls: string;
  idleCls: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={label}
      title={label}
      className={`flex h-6 w-6 items-center justify-center rounded-lg border-2 text-xs font-bold transition active:scale-95 ${
        on ? activeCls : idleCls
      }`}
    >
      ✓
    </button>
  );
}
