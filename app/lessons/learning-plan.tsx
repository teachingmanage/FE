"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChapterPlan,
  LearningPlan,
  LessonChapter,
  LessonCourse,
  apiLearningPlans,
} from "../../lib/teaching";
import { translate } from "../../lib/i18n";
import {
  Lang,
  btnGhost,
  btnPrimary,
  card,
  formatDay,
  inputCls,
  labelCls,
} from "../shared";

type T = (
  key: Parameters<typeof translate>[1],
  vars?: Record<string, string | number>
) => string;

// Calendar date string "YYYY-MM-DD" for today in local time.
export function todayDateString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

// Whole calendar days from today to `iso` (positive = upcoming, negative = overdue).
function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const target = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const a = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const b = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
  return Math.round((b - a) / 86400000);
}

function DueBadge({
  iso,
  completed,
  t,
}: {
  iso: string | null;
  completed: boolean;
  t: T;
}) {
  if (completed) {
    return (
      <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
        ✓ {t("planDone")}
      </span>
    );
  }
  const left = daysUntil(iso);
  if (left === null) {
    return (
      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
        {t("planNoDate")}
      </span>
    );
  }
  if (left < 0) {
    return (
      <span className="rounded-md bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">
        {t("planDaysOverdue", { n: -left })}
      </span>
    );
  }
  if (left === 0) {
    return (
      <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
        {t("planDueToday")}
      </span>
    );
  }
  return (
    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
      {t("planDaysLeft", { n: left })}
    </span>
  );
}

// Learning plan for one course: pace settings, suggested + editable chapter
// finish dates, progress and completion ticks.
export default function LearningPlanPanel({
  courses,
  lang,
  t,
  onError,
}: {
  courses: LessonCourse[];
  lang: Lang;
  t: T;
  onError: (msg: string) => void;
}) {
  const [courseId, setCourseId] = useState<string>(courses[0]?.id ?? "");
  const [plan, setPlan] = useState<LearningPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Settings form, kept in sync with the loaded plan / selected course.
  const [startDate, setStartDate] = useState(todayDateString());
  const [daysPerWeek, setDaysPerWeek] = useState(5);
  const [targetFinishDate, setTargetFinishDate] = useState("");
  const [note, setNote] = useState("");

  // Local date edits per chapter, applied on "Save plan".
  const [dateDrafts, setDateDrafts] = useState<Record<string, string>>({});

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === courseId) ?? null,
    [courses, courseId]
  );

  // Flat list of chapters of the selected course (for a plan not yet created).
  const courseChapters = useMemo<LessonChapter[]>(
    () => selectedCourse?.chapters ?? [],
    [selectedCourse]
  );

  const load = useCallback(async () => {
    if (!courseId) {
      setPlan(null);
      return;
    }
    setLoading(true);
    try {
      const found = await apiLearningPlans.getForCourse(courseId);
      setPlan(found);
      setStartDate(found.startDate);
      setDaysPerWeek(found.daysPerWeek);
      setTargetFinishDate(found.targetFinishDate ?? "");
      setNote(found.note);
      setDateDrafts({});
    } catch (e) {
      // 404 simply means no plan has been created yet.
      if (e instanceof Error && /not found|404/i.test(e.message)) {
        setPlan(null);
        setStartDate(todayDateString());
        setDaysPerWeek(5);
        setTargetFinishDate("");
        setNote("");
        setDateDrafts({});
      } else {
        onError(e instanceof Error ? e.message : t("errPlan"));
      }
    } finally {
      setLoading(false);
    }
  }, [courseId, onError, t]);

  useEffect(() => {
    void load();
  }, [load]);

  // Show the effective finishing date for a chapter (draft > saved > suggestion).
  const effectiveDate = (ch: ChapterPlan | undefined, chapterId: string): string => {
    if (dateDrafts[chapterId] !== undefined) return dateDrafts[chapterId];
    return ch?.finishDate ?? ch?.suggestedFinishDate ?? "";
  };

  async function savePlan(regenerateDates: boolean) {
    if (!courseId) return;
    setSaving(true);
    try {
      // Only send chapters whose date differs from what is currently saved.
      const overrides = (plan?.chapters ?? [])
        .filter((ch) => {
          const draft = dateDrafts[ch.chapterId];
          return draft !== undefined && draft !== (ch.finishDate ?? "");
        })
        .map((ch) => ({
          chapterId: ch.chapterId,
          finishDate: dateDrafts[ch.chapterId] || null,
          useSuggested: !dateDrafts[ch.chapterId] && !!ch.suggestedFinishDate,
        }));

      const saved = await apiLearningPlans.upsert(courseId, {
        startDate,
        daysPerWeek,
        targetFinishDate: targetFinishDate || null,
        note,
        regenerateDates,
        chapters: overrides,
      });
      setPlan(saved);
      setDateDrafts({});
    } catch (e) {
      onError(e instanceof Error ? e.message : t("errPlan"));
    } finally {
      setSaving(false);
    }
  }

  async function toggleChapter(ch: ChapterPlan) {
    try {
      const updated = await apiLearningPlans.patchChapter(ch.chapterId, {
        completed: !ch.completed,
      });
      setPlan((prev) =>
        prev
          ? {
              ...prev,
              chapters: prev.chapters.map((c) =>
                c.chapterId === ch.chapterId ? updated : c
              ),
            }
          : prev
      );
    } catch (e) {
      onError(e instanceof Error ? e.message : t("errPlan"));
    }
  }

  async function removePlan() {
    if (!courseId || !window.confirm(t("planDeleteConfirm"))) return;
    setSaving(true);
    try {
      await apiLearningPlans.deleteForCourse(courseId);
      await load();
    } catch (e) {
      onError(e instanceof Error ? e.message : t("errPlan"));
    } finally {
      setSaving(false);
    }
  }

  const rows = plan
    ? plan.chapters
    : courseChapters.map<ChapterPlan>((ch) => ({
        chapterId: ch.id,
        chapterTitle: ch.title,
        order: ch.order,
        lessonCount: ch.sections.reduce((n, s) => n + s.lessons.length, 0),
        taughtLessonCount: 0,
        suggestedFinishDate: null,
        finishDate: null,
        completed: false,
        completedAt: null,
      }));

  const savedByChapter = new Map((plan?.chapters ?? []).map((c) => [c.chapterId, c]));
  const doneCount = rows.filter((r) => savedByChapter.get(r.chapterId)?.completed).length;

  return (
    <div className="space-y-4">
      {/* settings */}
      <div className={`${card} overflow-hidden`}>
        <div className="bg-gradient-to-r from-indigo-500 to-violet-600 px-5 py-4 text-white">
          <h1 className="text-xl font-extrabold tracking-tight">{t("planTitle")}</h1>
          <p className="mt-0.5 text-sm font-medium text-white/85">{t("planIntro")}</p>
        </div>

        <div className="grid gap-3 px-5 py-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-4">
            <label className={labelCls}>{t("planSelectCourse")}</label>
            <select
              className={inputCls}
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>{t("planStart")}</label>
            <input
              type="date"
              className={inputCls}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>{t("planDaysPerWeek")}</label>
            <input
              type="number"
              min={1}
              max={7}
              className={inputCls}
              value={daysPerWeek}
              onChange={(e) => setDaysPerWeek(Number(e.target.value) || 1)}
            />
          </div>
          <div>
            <label className={labelCls}>{t("planTargetFinish")}</label>
            <input
              type="date"
              className={inputCls}
              value={targetFinishDate}
              onChange={(e) => setTargetFinishDate(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>{t("planNote")}</label>
            <input
              className={inputCls}
              placeholder={t("planNotePlaceholder")}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-5 py-3">
          <button
            type="button"
            disabled={saving || !startDate || !courseId}
            onClick={() => savePlan(true)}
            className={btnPrimary}
          >
            {plan ? t("planGenerate") : t("planCreate")}
          </button>
          {plan && (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={() => savePlan(false)}
                className={btnGhost}
              >
                {t("planSave")}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={removePlan}
                className="rounded-xl border border-red-200 bg-white px-3 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
              >
                {t("planDelete")}
              </button>
              <span className="ml-auto text-xs font-semibold text-slate-500">
                {t("planSessions", { n: plan.totalSessions })}
                {plan.lastSessionAt && ` · ${formatDay(plan.lastSessionAt, lang)}`}
              </span>
            </>
          )}
        </div>

        {!loading && !plan && (
          <p className="border-t border-slate-100 px-5 py-3 text-sm font-medium text-slate-500">
            {t("planNoPlan")}
          </p>
        )}
      </div>

      {/* chapter dates */}
      <div className={`${card} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-5 py-3">
          <span className="text-sm font-extrabold text-slate-800">
            {t("planChapter")} ({doneCount}/{rows.length})
          </span>
          <span className="text-xs font-semibold text-slate-500">
            {t("planMinutes", { n: plan?.totalSessions ? plan.totalSessions * 25 : 0 })}
          </span>
        </div>

        <ul className="divide-y divide-slate-100">
          {rows.map((row) => {
            const saved = savedByChapter.get(row.chapterId);
            const isCustom =
              !!dateDrafts[row.chapterId] ||
              (!!saved?.finishDate &&
                saved.finishDate !== saved.suggestedFinishDate);
            return (
              <li
                key={row.chapterId}
                className="flex flex-wrap items-center gap-3 px-5 py-3"
              >
                <button
                  type="button"
                  onClick={() => saved && toggleChapter(saved)}
                  disabled={!saved}
                  aria-label={
                    saved?.completed ? t("planReopenChapter") : t("planCompleteChapter")
                  }
                  title={
                    saved?.completed ? t("planReopenChapter") : t("planCompleteChapter")
                  }
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 text-xs font-bold transition disabled:opacity-40 ${
                    saved?.completed
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : "border-slate-300 bg-white text-transparent hover:border-emerald-400 hover:bg-emerald-50"
                  }`}
                >
                  ✓
                </button>

                <div className="min-w-0 flex-1">
                  <div
                    className={`truncate text-sm font-semibold ${
                      saved?.completed ? "text-emerald-800 line-through" : "text-slate-800"
                    }`}
                    title={row.chapterTitle}
                  >
                    {row.chapterTitle}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-500">
                    <span>
                      {saved?.taughtLessonCount ?? 0}/{row.lessonCount} {t("lessonsTickTaught")}
                    </span>
                    {row.suggestedFinishDate && (
                      <span>
                        {t("planSuggested")}: {row.suggestedFinishDate}
                      </span>
                    )}
                    {isCustom && (
                      <button
                        type="button"
                        onClick={() =>
                          setDateDrafts((prev) => ({
                            ...prev,
                            [row.chapterId]: "",
                          }))
                        }
                        className="font-bold text-indigo-600 hover:underline"
                      >
                        {t("planUseSuggested")}
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <input
                    type="date"
                    className={`${inputCls} w-40 py-1.5 text-xs`}
                    aria-label={`${t("planFinishDate")}: ${row.chapterTitle}`}
                    value={effectiveDate(saved, row.chapterId)}
                    onChange={(e) =>
                      setDateDrafts((prev) => ({
                        ...prev,
                        [row.chapterId]: e.target.value,
                      }))
                    }
                  />
                  <DueBadge
                    iso={effectiveDate(saved, row.chapterId) || null}
                    completed={saved?.completed ?? false}
                    t={t}
                  />
                </div>
              </li>
            );
          })}
        </ul>

        {Object.keys(dateDrafts).length > 0 && (
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-indigo-50/60 px-5 py-3">
            <button
              type="button"
              onClick={() => setDateDrafts({})}
              className={btnGhost}
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => savePlan(false)}
              className={btnPrimary}
            >
              {t("planSave")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// Kept for callers that want to compute a default target date from a start date.
export function defaultTarget(start: string, daysPerWeek: number): string {
  return addDays(start, Math.max(7, daysPerWeek * 4));
}
