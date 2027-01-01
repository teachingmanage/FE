"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  LessonCourse,
  PomodoroSession,
  apiLessons,
  apiPomodoro,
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

type Phase = "focus" | "break";

function mmss(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(
    s % 60
  ).padStart(2, "0")}`;
}

function formatClock(iso: string, lang: Lang): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${formatDay(iso, lang)} ${d.toLocaleTimeString(
    lang === "vi" ? "vi-VN" : "en-US",
    { hour: "2-digit", minute: "2-digit" }
  )}`;
}

// Pomodoro timer with configurable focus/break lengths, optional link to a
// lesson/course, and completed sessions persisted through the backend.
export default function PomodoroPanel({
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
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [breakMinutes, setBreakMinutes] = useState(5);
  const [courseId, setCourseId] = useState("");
  const [lessonId, setLessonId] = useState("");
  const [note, setNote] = useState("");

  const [phase, setPhase] = useState<Phase>("focus");
  const [remaining, setRemaining] = useState(focusMinutes * 60);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");

  const [sessions, setSessions] = useState<PomodoroSession[]>([]);
  const [saving, setSaving] = useState(false);

  // End timestamp of the current run; the countdown is derived from it so
  // throttled background tabs still show the correct remaining time.
  const endsAtRef = useRef<number>(0);
  const phaseRef = useRef<Phase>(phase);
  const focusRef = useRef(focusMinutes);
  const breakRef = useRef(breakMinutes);
  const linkRef = useRef({ courseId, lessonId, note });

  phaseRef.current = phase;
  focusRef.current = focusMinutes;
  breakRef.current = breakMinutes;
  linkRef.current = { courseId, lessonId, note };

  const lessons = useMemo(() => {
    if (!courseId) return [];
    const c = courses.find((x) => x.id === courseId);
    if (!c) return [];
    return c.chapters.flatMap((ch) =>
      ch.sections.flatMap((s) =>
        s.lessons.map((l) => ({ id: l.id, title: l.title, chapter: ch.title }))
      )
    );
  }, [courses, courseId]);

  const loadSessions = useCallback(async () => {
    try {
      setSessions(await apiPomodoro.list());
    } catch (e) {
      onError(e instanceof Error ? e.message : t("errPomodoro"));
    }
  }, [onError, t]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const recordSession = useCallback(
    async (focus: number, brk: number) => {
      const { courseId: cid, lessonId: lid, note: n } = linkRef.current;
      setSaving(true);
      try {
        const saved = await apiPomodoro.add({
          focusMinutes: focus,
          breakMinutes: brk,
          courseId: cid || null,
          lessonId: lid || null,
          note: n,
        });
        setSessions((prev) => [saved, ...prev]);
      } catch (e) {
        onError(e instanceof Error ? e.message : t("errPomodoro"));
      } finally {
        setSaving(false);
      }
    },
    [onError, t]
  );

  // The tick effect: derives remaining seconds from endsAtRef, handles phase
  // transitions and saves a completed focus session.
  useEffect(() => {
    if (!running) return;

    const tick = () => {
      const left = Math.max(0, Math.ceil((endsAtRef.current - Date.now()) / 1000));
      setRemaining(left);
      if (left > 0) return;

      if (phaseRef.current === "focus") {
        void recordSession(focusRef.current, breakRef.current);
        setMessage(t("pomoFocusDone"));
        setPhase("break");
        setRemaining(breakRef.current * 60);
        endsAtRef.current = Date.now() + breakRef.current * 60 * 1000;
      } else {
        setMessage(t("pomoBreakDone"));
        setPhase("focus");
        setRemaining(focusRef.current * 60);
        setRunning(false);
      }
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [running, recordSession, t]);

  function updateFocus(v: number) {
    const n = Math.max(1, Math.min(180, v || 1));
    setFocusMinutes(n);
    if (!running && phase === "focus") setRemaining(n * 60);
  }

  function updateBreak(v: number) {
    const n = Math.max(0, Math.min(60, v || 0));
    setBreakMinutes(n);
    if (!running && phase === "break") setRemaining(n * 60);
  }

  function startOrPause() {
    if (running) {
      // Pause: store the remaining seconds so resume can rebuild endsAt.
      setRemaining((prev) => {
        endsAtRef.current = Date.now() + prev * 1000;
        return prev;
      });
      setRunning(false);
    } else {
      setMessage("");
      endsAtRef.current = Date.now() + (remaining > 0 ? remaining : 1) * 1000;
      setRunning(true);
    }
  }

  function reset() {
    setRunning(false);
    setMessage("");
    setPhase("focus");
    setRemaining(focusMinutes * 60);
  }

  function skipBreak() {
    setRunning(false);
    setMessage(t("pomoBreakDone"));
    setPhase("focus");
    setRemaining(focusMinutes * 60);
  }

  async function removeSession(id: string) {
    const previous = sessions;
    setSessions((prev) => prev.filter((s) => s.id !== id));
    try {
      await apiPomodoro.remove(id);
    } catch (e) {
      setSessions(previous);
      onError(e instanceof Error ? e.message : t("errPomodoro"));
    }
  }

  const totalMinutes = sessions.reduce((n, s) => n + s.focusMinutes, 0);
  const today = new Date().toDateString();
  const todaySessions = sessions.filter(
    (s) => new Date(s.completedAt).toDateString() === today
  );
  const todayMinutes = todaySessions.reduce((n, s) => n + s.focusMinutes, 0);
  const totalSeconds = (phase === "focus" ? focusMinutes : breakMinutes) * 60;
  const progress = totalSeconds > 0 ? 1 - remaining / totalSeconds : 0;

  return (
    <div className="space-y-4">
      <div className={`${card} overflow-hidden`}>
        <div className="bg-gradient-to-r from-rose-500 to-orange-500 px-5 py-4 text-white">
          <h1 className="text-xl font-extrabold tracking-tight">{t("pomoTitle")}</h1>
          <p className="mt-0.5 text-sm font-medium text-white/85">{t("pomoIntro")}</p>
        </div>

        <div className="px-5 py-6">
          {/* timer dial */}
          <div className="flex flex-col items-center">
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-extrabold tracking-wide text-slate-600 uppercase">
              {phase === "focus" ? t("pomoFocus") : t("pomoBreak")}
            </span>
            <div
              className={`mt-4 flex h-48 w-48 items-center justify-center rounded-full border-8 text-5xl font-extrabold tabular-nums transition-colors ${
                phase === "focus"
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
              role="timer"
              aria-live="off"
            >
              {mmss(remaining)}
            </div>
            <div className="mt-4 h-2 w-48 overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full rounded-full transition-all ${
                  phase === "focus" ? "bg-rose-500" : "bg-emerald-500"
                }`}
                style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
              />
            </div>

            {message && (
              <p className="mt-3 text-center text-sm font-bold text-indigo-700">
                {message}
              </p>
            )}

            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={startOrPause}
                className={btnPrimary}
              >
                {running ? `⏸ ${t("pomoPause")}` : `▶ ${running ? t("pomoResume") : t("pomoStart")}`}
              </button>
              {phase === "break" && running && (
                <button type="button" onClick={skipBreak} className={btnGhost}>
                  {t("pomoSkip")}
                </button>
              )}
              <button type="button" onClick={reset} className={btnGhost}>
                ↺ {t("pomoReset")}
              </button>
            </div>
          </div>

          {/* settings */}
          <div className="mt-6 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className={labelCls}>{t("pomoFocus")} ({t("pomoMinutes", { n: "" }).trim()})</label>
              <input
                type="number"
                min={1}
                max={180}
                className={inputCls}
                value={focusMinutes}
                disabled={running}
                onChange={(e) => updateFocus(Number(e.target.value))}
              />
            </div>
            <div>
              <label className={labelCls}>{t("pomoBreak")}</label>
              <input
                type="number"
                min={0}
                max={60}
                className={inputCls}
                value={breakMinutes}
                disabled={running}
                onChange={(e) => updateBreak(Number(e.target.value))}
              />
            </div>
            <div>
              <label className={labelCls}>{t("pomoLinkCourse")}</label>
              <select
                className={inputCls}
                value={courseId}
                onChange={(e) => {
                  setCourseId(e.target.value);
                  setLessonId("");
                }}
              >
                <option value="">{t("pomoNoCourse")}</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t("pomoLinkLesson")}</label>
              <select
                className={inputCls}
                value={lessonId}
                onChange={(e) => setLessonId(e.target.value)}
                disabled={!courseId}
              >
                <option value="">{t("pomoNoLesson")}</option>
                {lessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <label className={labelCls}>{t("planNote")}</label>
              <input
                className={inputCls}
                placeholder={t("planNotePlaceholder")}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* history */}
      <div className={`${card} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-5 py-3">
          <span className="text-sm font-extrabold text-slate-800">
            {t("pomoSessionsTitle")}
          </span>
          <div className="flex flex-wrap gap-3 text-xs font-semibold text-slate-600">
            <span>{t("pomoToday", { n: todayMinutes, s: todaySessions.length })}</span>
            <span>{t("pomoTotal", { n: totalMinutes, s: sessions.length })}</span>
          </div>
        </div>

        {sessions.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm font-medium text-slate-500">
            {t("pomoNoSessions")}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {sessions.map((s) => (
              <li
                key={s.id}
                className="flex items-center gap-3 px-5 py-2.5 text-sm"
              >
                <span className="shrink-0 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-extrabold text-rose-700">
                  🍅 {t("pomoMinutes", { n: s.focusMinutes })}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-slate-800">
                    {s.note || formatClock(s.completedAt, lang)}
                  </div>
                  {s.note && (
                    <div className="text-[11px] font-medium text-slate-500">
                      {formatClock(s.completedAt, lang)}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => removeSession(s.id)}
                  title={t("pomoDeleteSession")}
                  aria-label={t("pomoDeleteSession")}
                  className="rounded-lg px-2 py-1 text-xs font-bold text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
