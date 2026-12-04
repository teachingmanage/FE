"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiLessons, LessonCourseSummary } from "../lib/teaching";
import {
  LessonsHeader,
  LoadingScreen,
  NoAccessScreen,
  card,
  useLessonSession,
} from "./shared";

export default function CoursesPage() {
  const { user, lang, t, sessionResolved, noAccess } = useLessonSession();

  const [courses, setCourses] = useState<LessonCourseSummary[]>([]);
  const [loading, setLoading] = useState(true);

  // Load the course list once a session exists.
  useEffect(() => {
    if (!sessionResolved || !user) return;

    let cancelled = false;
    apiLessons
      .listCourses()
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

  const header = (
    <LessonsHeader
      user={user}
      lang={lang}
      t={t}
      title={t("lessonsCourses")}
    />
  );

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

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-slate-100 text-slate-900">
      {header}

      <div className="mx-auto w-full max-w-4xl flex-1 px-3 py-5 sm:px-6 sm:py-6">
        <div className={`${card} overflow-hidden`}>
          <div className="bg-gradient-to-r from-indigo-500 to-violet-600 px-5 py-4 text-white">
            <h1 className="text-xl font-extrabold tracking-tight">
              {t("lessonsCourses")}
            </h1>
            <p className="mt-0.5 text-sm font-medium text-white/85">
              {t("lessonsIntro")}
            </p>
          </div>

          {courses.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm font-medium text-slate-500">
              {t("lessonsNoResults")}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {courses.map((c) => {
                const taughtPct = c.totalLessons
                  ? (c.taughtLessons / c.totalLessons) * 100
                  : 0;
                const hwPct = c.totalLessons
                  ? (c.homeworkLessons / c.totalLessons) * 100
                  : 0;

                return (
                  <li key={c.id}>
                    <Link
                      href={`/lessons/course/${c.id}`}
                      className="block px-5 py-4 transition hover:bg-slate-50"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="font-extrabold text-slate-900">
                            {c.title}
                          </div>
                          {c.subtitle && (
                            <div className="mt-0.5 text-xs font-semibold text-slate-500">
                              {c.subtitle}
                            </div>
                          )}
                        </div>
                        <span className="shrink-0 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                          {t("lessonsOpenCourse")} →
                        </span>
                      </div>

                      {/* counters */}
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                              {t("lessonsCourseTaught")}
                            </span>
                            <span className="text-sm font-extrabold text-slate-900">
                              {c.taughtLessons}/{c.totalLessons}
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full bg-emerald-500 transition-all"
                              style={{ width: `${taughtPct}%` }}
                            />
                          </div>
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                              {t("lessonsCourseHomework")}
                            </span>
                            <span className="text-sm font-extrabold text-slate-900">
                              {c.homeworkLessons}/{c.totalLessons}
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full bg-amber-400 transition-all"
                              style={{ width: `${hwPct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
