// API client for the .NET backend.
//
// Requests go straight to the backend address configured in
// NEXT_PUBLIC_API_URL (see .env.local) — the frontend's own origin is not
// used for API calls. The backend enables CORS for this app, so the browser
// can call it directly.
//
// The session is a bearer token kept in localStorage: it is sent in the
// Authorization header on every request and survives page reloads and
// browser restarts.
const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

// The backend base URL, for code that needs to build a request by hand.
export const apiBaseUrl = API_URL;

const LAST_USER_KEY = "teaching_last_user";
const TOKEN_KEY = "teaching_token";
const REMEMBER_KEY = "teaching_remember";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

function setToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

function getRememberToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(REMEMBER_KEY);
}

function setRememberToken(token: string | null | undefined) {
  if (typeof window === "undefined") return;
  if (token) localStorage.setItem(REMEMBER_KEY, token);
  else localStorage.removeItem(REMEMBER_KEY);
}

export type User = { id: string; name: string; username: string; email: string };
export type ClassItem = {
  id: string;
  name: string;
  description: string;
  fee: number;
  createdAt: string;
  studentCount: number;
};
export type Student = {
  id: string;
  classId: string;
  name: string;
  phone: string;
  note: string;
};
export type Payment = { studentId: string; month: string; paid: boolean };

// ---------------- lesson tracking ----------------

// A material attached to a lesson (a video, a worksheet, a handout).
export type LessonMaterial = {
  id: string;
  title: string;
  url: string;
  kind: string;
  order: number;
};

// A single lesson, with the teacher's own progress folded in.
//
// The two ticks are independent: a lesson can be covered while its homework
// is still outstanding. The dates record when each tick was set.
export type Lesson = {
  id: string;
  title: string;
  order: number;
  completed: boolean;
  completedAt: string | null;
  homeworkDone: boolean;
  homeworkCompletedAt: string | null;
  note: string;
  materials: LessonMaterial[];
};

// A group of lessons within a chapter (a "[BÀI N]" block).
export type LessonSection = {
  id: string;
  title: string;
  order: number;
  lessons: Lesson[];
};

// A chapter of the curriculum.
export type LessonChapter = {
  id: string;
  title: string;
  order: number;
  sections: LessonSection[];
};

// A course, which owns the chapters.
export type LessonCourse = {
  id: string;
  title: string;
  subtitle: string | null;
  order: number;
  chapters: LessonChapter[];
};

// A course with only its counters — enough to render the course menu.
export type LessonCourseSummary = {
  id: string;
  title: string;
  subtitle: string | null;
  order: number;
  totalLessons: number;
  taughtLessons: number;
  homeworkLessons: number;
};

export const apiLessons = {
  // The whole curriculum with progress folded in.
  list: () => req<LessonCourse[]>("/api/lessons"),

  // A short summary of every course — used by the course menu.
  listCourses: () => req<LessonCourseSummary[]>("/api/lessons/courses"),

  // Whether the signed-in account may use the lesson tracker.
  access: () => req<{ allowed: boolean }>("/api/lessons/access"),

  // Flips a tick and/or saves a note.
  //
  // The two ticks are independent, so only the one that changed is sent.
  setProgress: (
    lessonId: string,
    patch: {
      completed?: boolean;
      homeworkDone?: boolean;
      note?: string;
    }
  ) =>
    req<Lesson>(`/api/lessons/${lessonId}/progress`, {
      method: "PUT",
      body: JSON.stringify(patch),
    }),

  addMaterial: (lessonId: string, title: string, url: string, kind: string) =>
    req<LessonMaterial>(`/api/lessons/${lessonId}/materials`, {
      method: "POST",
      body: JSON.stringify({ title, url, kind }),
    }),

  removeMaterial: (materialId: string) =>
    req<void>(`/api/lessons/materials/${materialId}`, { method: "DELETE" }),
};

// ---------------- learning plan ----------------

export type ChapterPlan = {
  chapterId: string;
  chapterTitle: string;
  order: number;
  lessonCount: number;
  taughtLessonCount: number;
  suggestedFinishDate: string | null;
  finishDate: string | null;
  completed: boolean;
  completedAt: string | null;
};

export type LearningPlan = {
  id: string;
  courseId: string;
  courseTitle: string;
  startDate: string;
  daysPerWeek: number;
  targetFinishDate: string | null;
  note: string;
  totalSessions: number;
  lastSessionAt: string | null;
  chapters: ChapterPlan[];
};

export type LearningPlanPatch = {
  startDate?: string;
  daysPerWeek?: number;
  targetFinishDate?: string | null;
  note?: string;
  regenerateDates?: boolean;
  chapters?: { chapterId: string; finishDate?: string | null; useSuggested?: boolean }[];
};

export const apiLearningPlans = {
  list: () => req<LearningPlan[]>("/api/learning-plans"),
  getForCourse: (courseId: string) =>
    req<LearningPlan>(`/api/learning-plans/course/${courseId}`),
  upsert: (courseId: string, patch: LearningPlanPatch) =>
    req<LearningPlan>(`/api/learning-plans/course/${courseId}`, {
      method: "PUT",
      body: JSON.stringify(patch),
    }),
  patchChapter: (
    chapterId: string,
    patch: { finishDate?: string | null; completed?: boolean }
  ) =>
    req<ChapterPlan>(`/api/learning-plans/chapters/${chapterId}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  deleteForCourse: (courseId: string) =>
    req<void>(`/api/learning-plans/course/${courseId}`, { method: "DELETE" }),
};

// ---------------- pomodoro ----------------

export type PomodoroSession = {
  id: string;
  lessonId: string | null;
  courseId: string | null;
  chapterPlanId: string | null;
  focusMinutes: number;
  breakMinutes: number;
  completedAt: string;
  note: string;
};

export type PomodoroSessionRequest = {
  focusMinutes?: number;
  breakMinutes?: number;
  lessonId?: string | null;
  courseId?: string | null;
  chapterPlanId?: string | null;
  note?: string;
};

export const apiPomodoro = {
  list: (courseId?: string) =>
    req<PomodoroSession[]>(
      courseId
        ? `/api/pomodoro/sessions?courseId=${encodeURIComponent(courseId)}`
        : "/api/pomodoro/sessions"
    ),
  add: (session: PomodoroSessionRequest) =>
    req<PomodoroSession>("/api/pomodoro/sessions", {
      method: "POST",
      body: JSON.stringify(session),
    }),
  remove: (sessionId: string) =>
    req<void>(`/api/pomodoro/sessions/${sessionId}`, { method: "DELETE" }),
};

// The last username is kept so the login form can pre-fill it. This is only
// a convenience — it is not a credential and grants no access.
export function setLastUsername(username: string) {
  if (typeof window === "undefined") return;
  if (username) localStorage.setItem(LAST_USER_KEY, username);
  else localStorage.removeItem(LAST_USER_KEY);
  notifyLastUsernameChanged();
}

// The stored username is read through useSyncExternalStore so the server and
// the first client render agree (both start empty) and the real value is
// filled in right after hydration.
const LAST_USER_EVENT = "teaching-last-user-changed";

let cachedUsername: string | null = null;
let cachedUsernameValue = "";

export function getLastUsernameSnapshot(): string {
  if (typeof window === "undefined") return "";
  const raw = localStorage.getItem(LAST_USER_KEY);
  if (raw === cachedUsername) return cachedUsernameValue;
  cachedUsername = raw;
  cachedUsernameValue = raw ?? "";
  return cachedUsernameValue;
}

export function getServerLastUsernameSnapshot(): string {
  return "";
}

export function subscribeLastUsername(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", cb);
  window.addEventListener(LAST_USER_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(LAST_USER_EVENT, cb);
  };
}

function notifyLastUsernameChanged() {
  if (typeof window === "undefined") return;
  cachedUsername = null;
  window.dispatchEvent(new Event(LAST_USER_EVENT));
}

// ---------------- session store ----------------
// Lets React read the signed-in user without setState-in-effect (and without
// a hydration flash): subscribers are notified whenever the session changes.
const SESSION_EVENT = "teaching-session-changed";

export function subscribeSession(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", cb);
  window.addEventListener(SESSION_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(SESSION_EVENT, cb);
  };
}

// The current user is held in memory only. It is re-read from the server
// (via the httpOnly cookie) whenever the page loads.
let currentUser: User | null = null;

export function getSessionSnapshot(): User | null {
  if (typeof window === "undefined") return null;
  return currentUser;
}

// Stable server snapshot — must be identical on every call.
export function getServerSessionSnapshot(): User | null {
  return null;
}

export function notifySessionChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function setSessionUser(user: User | null) {
  currentUser = user;
  notifySessionChanged();
}

async function req<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const res = await send(path, opts);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const msg =
      typeof data === "string"
        ? data
        : (data as { title?: string; message?: string })?.message ??
          (data as { title?: string })?.title ??
          `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

// Sends one request to the backend. When the access token was rejected and a
// remember token exists, the session is refreshed once and the request is
// retried, so a long-lived "keep me signed in" session keeps working.
async function send(path: string, opts: RequestInit = {}): Promise<Response> {
  const doFetch = (token: string | null) =>
    fetch(`${API_URL}${path}`, {
      ...opts,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(opts.headers ?? {}),
      },
    });

  let res = await doFetch(getToken());

  const isAuthCall = path.startsWith("/api/auth/login") ||
    path.startsWith("/api/auth/register") ||
    path.startsWith("/api/auth/refresh");
  if (res.status === 401 && !isAuthCall) {
    const remember = getRememberToken();
    if (remember && (await refreshSession(remember))) {
      res = await doFetch(getToken());
    }
  }
  return res;
}

// Exchanges the remember token for a fresh access token.
async function refreshSession(rememberToken: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rememberToken }),
    });
    if (!res.ok) {
      setToken(null);
      setRememberToken(null);
      return false;
    }
    const data = (await res.json()) as AuthResponse;
    if (!data.token) return false;
    setToken(data.token);
    setRememberToken(data.rememberToken);
    return true;
  } catch {
    return false;
  }
}

type AuthResponse = {
  id: string;
  name: string;
  username: string;
  email: string;
  token: string;
  rememberToken?: string | null;
  rememberExpiresDays?: number;
};

export async function apiRegister(
  name: string,
  username: string,
  email: string,
  password: string,
  rememberMe: boolean
) {
  // The tokens are kept in localStorage so the session survives reloads.
  const r = await req<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, username, email, password, rememberMe }),
  });
  setToken(r.token);
  setRememberToken(rememberMe ? r.rememberToken : null);
  setLastUsername(username);
  setSessionUser({ id: r.id, name: r.name, username: r.username, email: r.email });
  return r;
}

export async function apiLogin(
  username: string,
  password: string,
  rememberMe: boolean
) {
  const r = await req<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password, rememberMe }),
  });
  setToken(r.token);
  setRememberToken(rememberMe ? r.rememberToken : null);
  setLastUsername(username);
  setSessionUser({ id: r.id, name: r.name, username: r.username, email: r.email });
  return r;
}

// Restores the session from the stored token. When the access token is gone
// or expired, the remember token is exchanged for a fresh one first.
export async function apiRestoreSession(): Promise<User | null> {
  if (!getToken() && getRememberToken()) {
    await refreshSession(getRememberToken()!);
  }
  if (!getToken()) {
    setSessionUser(null);
    return null;
  }
  try {
    const u = await req<User>("/api/auth/me");
    setSessionUser(u);
    return u;
  } catch {
    setSessionUser(null);
    return null;
  }
}

// Revokes the remember token, clears the stored tokens and the in-memory
// session.
export async function apiLogout() {
  const remember = getRememberToken();
  if (remember) {
    try {
      await fetch(`${API_URL}/api/auth/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rememberToken: remember }),
      });
    } catch {
      // A backend hiccup here must not keep the user stuck signed in.
    }
  }
  setToken(null);
  setRememberToken(null);
  setSessionUser(null);
}

export const apiClasses = {
  list: () => req<ClassItem[]>("/api/classes"),
  create: (name: string, description: string, fee: number) =>
    req<ClassItem>("/api/classes", {
      method: "POST",
      body: JSON.stringify({ name, description, fee }),
    }),
  update: (id: string, name: string, description: string, fee: number) =>
    req<ClassItem>(`/api/classes/${id}`, {
      method: "PUT",
      body: JSON.stringify({ name, description, fee }),
    }),
  remove: (id: string) =>
    req<void>(`/api/classes/${id}`, { method: "DELETE" }),
};

export const apiStudents = {
  list: (classId: string) =>
    req<Student[]>(`/api/classes/${classId}/students`),
  create: (classId: string, name: string, phone: string, note: string) =>
    req<Student>(`/api/classes/${classId}/students`, {
      method: "POST",
      body: JSON.stringify({ name, phone, note }),
    }),
  // Creates many students in one request.
  createBulk: (classId: string, names: string[], phone: string, note: string) =>
    req<{ created: Student[]; skipped: number }>(
      `/api/classes/${classId}/students/bulk`,
      {
        method: "POST",
        body: JSON.stringify({ names, phone, note }),
      }
    ),
  update: (id: string, name: string, phone: string, note: string) =>
    req<Student>(`/api/students/${id}`, {
      method: "PUT",
      body: JSON.stringify({ name, phone, note }),
    }),
  remove: (id: string) =>
    req<void>(`/api/students/${id}`, { method: "DELETE" }),
};

export const apiPayments = {
  list: (classId: string, month: string) =>
    req<Payment[]>(
      `/api/payments?classId=${encodeURIComponent(classId)}&month=${encodeURIComponent(month)}`
    ),
  listYear: (classId: string, year: string) =>
    req<Payment[]>(
      `/api/payments/year?classId=${encodeURIComponent(classId)}&year=${encodeURIComponent(year)}`
    ),
  set: (studentId: string, month: string, paid: boolean) =>
    req<Payment>("/api/payments", {
      method: "PUT",
      body: JSON.stringify({ studentId, month, paid }),
    }),
};

// Splits a list of student names typed into one field.
//
// The primary separator is a semicolon (";"), as requested. Newlines and
// commas are accepted too, because pasting a list from a spreadsheet or a
// chat message usually brings those along. Blank entries are dropped and
// surrounding whitespace is trimmed.
export function splitStudentNames(input: string): string[] {
  if (!input) return [];
  return input
    .split(/[;\n\r,]+/)
    .map((n) => n.trim())
    .filter((n) => n.length > 0);
}

export function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function formatMonth(m: string): string {
  const [y, mo] = m.split("-");
  const d = new Date(Number(y), Number(mo) - 1, 1);
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

// ---------------- AI photo scan ----------------
// Sends a photo of a printed tuition table to the server, which reads it
// with the free Gemini vision API and returns structured rows.
export type ScanPaymentRow = {
  name: string;
  paidMonths: number[];
  confidence: number;
  note: string;
};

export type ScanPaymentsResult = {
  year: string;
  months: { index: number; label: string }[];
  rows: ScanPaymentRow[];
};

export async function apiScanPayments(
  image: File,
  year: string,
  existingNames: string[]
): Promise<ScanPaymentsResult> {
  const form = new FormData();
  form.append("image", image);
  form.append("year", year);
  form.append("existingNames", JSON.stringify(existingNames));
  const res = await fetch("/api/ai/scan-payments", {
    method: "POST",
    credentials: "include",
    body: form,
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const msg =
      typeof data === "string"
        ? data
        : (data as { message?: string; title?: string })?.message ??
          (data as { title?: string })?.title ??
          `Scan failed (${res.status})`;
    throw new Error(msg);
  }
  return data as ScanPaymentsResult;
}

// Matches a scanned name against existing students, ignoring case,
// extra spaces and Vietnamese diacritics, so "Nguyễn Văn A",
// "nguyen van a" and "Nguyen Van A" all match.
export function normalizeName(n: string): string {
  return n
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
