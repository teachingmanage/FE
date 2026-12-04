"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  User,
  apiLessons,
  apiRestoreSession,
  getServerSessionSnapshot,
  getSessionSnapshot,
  subscribeSession,
} from "../lib/teaching";
import {
  Lang,
  getLangSnapshot,
  getServerLangSnapshot,
  localeFor,
  setLang,
  subscribeLang,
  translate,
} from "../lib/i18n";

export type { Lang };

// ---------- shared styles ----------
export const card = "rounded-2xl border border-slate-200 bg-white shadow-sm";
export const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200";
export const btnPrimary =
  "rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-200 transition hover:from-indigo-500 hover:to-violet-500 active:scale-[.98] disabled:opacity-50 disabled:pointer-events-none";
export const btnGhost =
  "rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 active:scale-[.98]";
export const labelCls =
  "mb-1 block text-xs font-semibold tracking-wide text-slate-600 uppercase";

// Language switcher (EN / VI).
export function LangToggle({
  lang,
  onChange,
  variant = "light",
}: {
  lang: Lang;
  onChange: (l: Lang) => void;
  variant?: "light" | "dark";
}) {
  const options: { value: Lang; label: string }[] = [
    { value: "en", label: "EN" },
    { value: "vi", label: "VI" },
  ];
  return (
    <div
      className={`inline-flex items-center gap-0.5 rounded-lg p-0.5 text-xs font-bold ${
        variant === "dark" ? "bg-white/15 text-white" : "bg-slate-100 text-slate-600"
      }`}
      role="group"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={lang === o.value}
          className={`rounded-md px-2 py-1 transition ${
            lang === o.value
              ? "bg-white text-indigo-700 shadow"
              : variant === "dark"
                ? "text-white/80 hover:text-white"
                : "text-slate-500 hover:text-slate-700"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// Removes Vietnamese diacritics so the search matches regardless of how the
// user typed the accents.
export function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// ---------------- lesson status ----------------

// The three states a lesson can be in.
//
// - "new"    not covered yet
// - "taught" covered, but the homework is still outstanding
// - "done"   covered and the homework is done
export type LessonStatus = "new" | "taught" | "done";

export function lessonStatus(lesson: {
  completed: boolean;
  homeworkDone: boolean;
}): LessonStatus {
  if (lesson.completed && lesson.homeworkDone) return "done";
  if (lesson.completed) return "taught";
  return "new";
}

// The row colours follow the three states: white, yellow, green.
export const statusRowCls: Record<LessonStatus, string> = {
  new: "border-slate-200 bg-white",
  taught: "border-amber-300 bg-amber-50",
  done: "border-emerald-300 bg-emerald-50",
};

export const statusTitleCls: Record<LessonStatus, string> = {
  new: "text-slate-800",
  taught: "text-amber-900",
  done: "text-emerald-900",
};

// How many whole days have passed since the given timestamp.
//
// The comparison is done on the calendar day (not the exact time), so a
// lesson covered today counts as 0 days and only becomes "1 day" tomorrow.
export function daysSince(iso: string | null): number {
  if (!iso) return 0;
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return 0;
  const now = new Date();
  const a = Date.UTC(then.getFullYear(), then.getMonth(), then.getDate());
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((b - a) / 86400000));
}

// Formats a timestamp as a short date in the active language.
export function formatDay(iso: string | null, lang: Lang): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(localeFor(lang), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

// ---------------- session ----------------

// The signed-in user, the language and the access check — shared by the
// course menu and the course pages so both behave the same way.
export function useLessonSession() {
  const user = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getServerSessionSnapshot
  );
  const lang = useSyncExternalStore(
    subscribeLang,
    getLangSnapshot,
    getServerLangSnapshot
  );
  const t = useCallback(
    (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
      translate(lang, key, vars),
    [lang]
  );

  const [sessionResolved, setSessionResolved] = useState(false);
  const [noAccess, setNoAccess] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    document.documentElement.lang = lang === "vi" ? "vi" : "en";
  }, [lang]);

  // Restore the session on mount, so the page knows who is signed in.
  useEffect(() => {
    let cancelled = false;
    apiRestoreSession().finally(() => {
      if (!cancelled) setSessionResolved(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Ask the server whether this account may use the tracker. The server is
  // the authority — the UI only uses the answer to decide what to show.
  useEffect(() => {
    if (!sessionResolved) return;
    if (!user) return;

    let cancelled = false;
    apiLessons
      .access()
      .then((acc) => {
        if (!cancelled) setNoAccess(!acc.allowed);
      })
      .catch(() => {
        if (!cancelled) setNoAccess(true);
      });
    return () => {
      cancelled = true;
    };
  }, [user, sessionResolved]);

  return { user, lang, t, sessionResolved, noAccess, error, setError };
}

// The coloured header shared by every lesson page.
export function LessonsHeader({
  user,
  lang,
  t,
  title,
  back,
}: {
  user: User | null;
  lang: Lang;
  t: (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) => string;
  title: string;
  // Rendered on the left, next to the logo (e.g. a "back to the courses" link).
  back?: React.ReactNode;
}) {
  return (
    <header className="sticky top-0 z-10 bg-gradient-to-r from-indigo-700 via-indigo-600 to-violet-600 shadow-lg">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-6 py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/20 text-xl backdrop-blur"
            title={t("appName")}
          >
            📚
          </Link>
          <div className="min-w-0">
            <div className="truncate text-lg font-extrabold tracking-tight text-white">
              {title}
            </div>
          </div>
          {back}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <LangToggle lang={lang} onChange={setLang} variant="dark" />
          {user && (
            <span className="hidden items-center gap-2 rounded-full bg-white/15 py-1.5 pr-4 pl-1.5 text-sm font-semibold text-white sm:flex">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white font-bold text-indigo-700">
                {user.name.charAt(0).toUpperCase()}
              </span>
              {user.name}
            </span>
          )}
          <Link
            href="/"
            className="rounded-xl bg-white px-4 py-2 text-sm font-bold text-indigo-700 shadow transition hover:bg-indigo-50 active:scale-[.97]"
          >
            ← {t("appName")}
          </Link>
        </div>
      </div>
    </header>
  );
}

// The "you are not allowed here" screen.
export function NoAccessScreen({
  t,
}: {
  t: (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) => string;
}) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-3 px-6 py-20 text-center">
      <div className="text-5xl">🔒</div>
      <p className="text-lg font-extrabold text-slate-800">{t("lessonsForbidden")}</p>
      <Link href="/" className={btnPrimary}>
        ← {t("appName")}
      </Link>
    </div>
  );
}

// The loading spinner shown while the session is being resolved.
export function LoadingScreen({
  t,
  header,
}: {
  t: (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) => string;
  header: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-1 flex-col bg-slate-100">
      {header}
      <div className="flex flex-1 items-center justify-center py-20">
        <div className="flex items-center gap-3 text-slate-600">
          <span className="inline-block h-6 w-6 animate-spin rounded-full border-[3px] border-indigo-200 border-t-indigo-600" />
          {t("loading")}
        </div>
      </div>
    </div>
  );
}
