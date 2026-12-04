"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import CourseView from "./course-view";

// The course id is only known at request time, so `useParams` suspends during
// prerendering. It therefore has to live inside a <Suspense> boundary —
// otherwise the build fails with "CLIENT_HOOK_DYNAMIC".
export default function CoursePage() {
  return (
    <Suspense fallback={null}>
      <CourseFromParams />
    </Suspense>
  );
}

function CourseFromParams() {
  const params = useParams<{ courseId: string }>();
  return <CourseView courseId={params?.courseId ?? ""} />;
}
