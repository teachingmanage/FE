"use client";

// ---------------- language store ----------------
// The language is stored in localStorage and exposed through
// useSyncExternalStore, so switching it re-renders without a full reload and
// without a setState-in-effect.
export type Lang = "en" | "vi";

const LANG_KEY = "teaching-lang";
const LANG_EVENT = "teaching-lang-changed";

let cachedRaw: string | null = null;
let cachedLang: Lang = "en";

export function getLangSnapshot(): Lang {
  if (typeof window === "undefined") return "en";
  const raw = localStorage.getItem(LANG_KEY);
  if (raw === cachedRaw) return cachedLang;
  cachedRaw = raw;
  cachedLang = raw === "vi" ? "vi" : "en";
  return cachedLang;
}

export function getServerLangSnapshot(): Lang {
  return "en";
}

export function subscribeLang(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", cb);
  window.addEventListener(LANG_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(LANG_EVENT, cb);
  };
}

export function setLang(lang: Lang) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LANG_KEY, lang);
  cachedRaw = null;
  window.dispatchEvent(new Event(LANG_EVENT));
}

// ---------------- translations ----------------
export const MONTH_LABELS: Record<Lang, string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  vi: ["Th1", "Th2", "Th3", "Th4", "Th5", "Th6", "Th7", "Th8", "Th9", "Th10", "Th11", "Th12"],
};

const en = {
  appName: "Teaching Manager",
  loading: "Loading…",

  // scan import
  scanTitle: "📸 Scan payment table",
  scanPick: "Take or pick a photo of the printed fee table — signed cells count as paid.",
  scanChange: "Change photo",
  scanReading: "Reading photo…",
  scanRead: "Read photo",
  scanNoRows: "No student rows were recognized — try a brighter, straight-on photo.",
  scanMatched: "matched",
  scanNew: "new",
  scanNewStudents: "{n} new students will be created",
  scanPaidCells: "{n} paid cells",
  scanApply: "Push {n} to web",
  scanApplied: "Pushed {paid} payments for {students} students.",
  scanEmpty: "Nothing to push — no paid cells.",
  scanUncertain: "Uncertain — please check",
  scanRemoveRow: "Remove row",
  scanLowConfidence: "Low-confidence rows are highlighted — uncheck anything wrong before pushing.",
  scanNoKey: "AI is not configured yet — ask the admin to add a free GEMINI_API_KEY.",
  scanHowto: "Tip: shoot straight-on in good light, keep all rows and month columns in frame.",

  // auth
  login: "Log in",
  register: "Sign up",
  welcomeBack: "Welcome back — log in to manage your classes.",
  createAccountIntro: "Create an account to start managing your classes.",
  fullName: "Full name",
  username: "Username",
  email: "Email",
  password: "Password",
  loginBtn: "Log in →",
  createAccountBtn: "Create account →",
  logOut: "Log out",
  rememberMe: "Keep me signed in",
  installApp: "Install",
  installIosHint:
    "To install this app on iPhone or iPad, tap the Share button in Safari and then choose “Add to Home Screen”.",
  // `{api}` is replaced with the address of the backend the app talks to.
  connectedApi: "Connected to API · {api}",
  namePlaceholder: "e.g. Nguyen Van A",
  usernamePlaceholder: "e.g. teacher01",

  // header / stats
  classes: "Classes",
  students: "Students",
  paid: "Paid",
  language: "Language",

  // class form
  newClass: "➕ New class",
  editClass: "✏️ Edit class",
  className: "Class name",
  description: "Description",
  monthlyFee: "Monthly fee",
  classNamePlaceholder: "e.g. English Grade 10",
  descriptionPlaceholder: "Schedule, room…",
  feePlaceholder: "0",
  saveChanges: "Save changes",
  createClass: "Create class",
  cancel: "Cancel",

  // class list
  myClasses: "My classes",
  noClassesYet: "No classes yet.",
  createFirstClass: "Create your first class above 👆",
  active: "ACTIVE",
  perMonth: "/mo",
  edit: "Edit",
  delete: "Delete",

  // student panel
  selectClassTitle: "Select a class to get started",
  selectClassSubtitle: "Pick a class on the left to manage its students and monthly payments.",
  year: "Year",
  paidSummary: "{year} · {paid}/{slots} paid",
  collected: "Collected:",
  editStudent: "✏️ Edit student",
  addStudent: "➕ Add student",
  studentNamePlaceholder: "Student name *",
  studentNamePlaceholderBulk: "Name; Name; Name…",
  bulkHint: "Tip: separate several names with \";\" to add them all at once.",
  bulkCount: "{n} students will be created",
  addMany: "Add {n} students",
  bulkSkipped: "{n} of {total} students already existed and were skipped.",
  phone: "Phone",
  note: "Note",
  save: "Save",
  add: "Add",

  // grid
  student: "Student",
  studentShort: "Name",
  actions: "Actions",
  actionsShort: "⋯",
  loadingStudents: "Loading students…",
  noStudentsYet: "No students yet",
  addFirstStudent: "Add the first student above.",
  tip: "Tip: click a cell to toggle that month. Green = paid.",
  today: "Today",
  prevMonths: "Previous months",
  nextMonths: "Next months",
  paidOf12: "{n}/12 paid",
  markPaid: "mark paid",
  markUnpaid: "mark unpaid",
  cellTitle: "{month} {year} — {name}: {action}",
  cellLabel: "{month} {year} paid for {name}",

  // errors
  errAuth: "Authentication failed.",
  errClass: "Failed to save class.",
  errDeleteClass: "Failed to delete class.",
  errStudent: "Failed to save student.",
  errDeleteStudent: "Failed to delete student.",
  errPayment: "Failed to update payment.",
  errDetail: "Failed to load class details.",
  deleteClassConfirm: "Delete this class and all its students?",
  removeStudentConfirm: "Remove this student?",

  // lesson tracking
  myLessons: "My lessons",
  lessonsTitle: "My Lessons",
  lessonsIntro: "Track which lessons you have taught.",
  lessonsForbidden: "You do not have access to this page.",
  lessonsSearch: "Search lessons…",
  lessonsAll: "All",
  lessonsCount: "{n} lessons",
  lessonsNotStarted: "Not finished",
  lessonsDone: "Finished",
  lessonsProgress: "{done}/{total} done",
  lessonsMarkDone: "Mark as taught",
  lessonsMarkNotDone: "Mark as not taught",
  lessonsNote: "Note",
  lessonsNotePlaceholder: "Add a note about this lesson…",
  lessonsSaveNote: "Save note",
  lessonsMaterials: "Materials",
  lessonsAddMaterial: "Add material",
  lessonsMaterialTitle: "Title",
  lessonsMaterialUrl: "URL",
  lessonsMaterialKind: "Type",
  lessonsNoResults: "No lessons match your search.",
  lessonsCollapseAll: "Collapse all",
  lessonsExpandAll: "Expand all",
  errLessons: "Failed to load lessons.",
  errLessonProgress: "Failed to update the lesson.",

  // lesson sections / tabs
  lessonsTabCourses: "Courses & progress",
  lessonsTabPlan: "Learning plan",
  lessonsTabPomodoro: "Pomodoro",

  // course menu
  lessonsCourses: "My courses",
  lessonsCourseTaught: "Taught",
  lessonsCourseHomework: "Homework done",
  lessonsOpenCourse: "Open course",
  lessonsBackToCourses: "All courses",

  // the two per-lesson ticks
  lessonsTickTaught: "Taught",
  lessonsTickHomework: "Homework",
  lessonsMarkHomeworkDone: "Mark homework as done",
  lessonsMarkHomeworkNotDone: "Mark homework as not done",
  lessonsPendingHomework: "{n} days",
  lessonsPendingHomeworkDay: "{n} day",
  lessonsPendingHomeworkTitle: "Homework outstanding for {n} days",
  lessonsTaughtOn: "Taught on {date}",
  lessonsHomeworkOn: "Homework done on {date}",

  // learning plan
  planTitle: "📅 Learning plan",
  planIntro: "Set a pace and a finish date for every chapter.",
  planSelectCourse: "Choose a course",
  planStart: "Start date",
  planDaysPerWeek: "Study days / week",
  planTargetFinish: "Target finish date",
  planNote: "Goal / note",
  planNotePlaceholder: "e.g. Finish before the midterm…",
  planCreate: "Create plan",
  planSave: "Save plan",
  planGenerate: "Suggest dates",
  planDelete: "Delete plan",
  planDeleteConfirm: "Delete this learning plan?",
  planNoPlan: "No plan yet for this course. Choose a start date and create one.",
  planChapter: "Chapter",
  planSuggested: "Suggested",
  planFinishDate: "Finish by",
  planUseSuggested: "Use suggested",
  planDaysLeft: "{n} days left",
  planDaysOverdue: "{n} days overdue",
  planDueToday: "Due today",
  planDone: "Done",
  planNoDate: "No date",
  planSessions: "{n} sessions",
  planMinutes: "{n} min",
  planCompleteChapter: "Mark chapter finished",
  planReopenChapter: "Reopen chapter",
  errPlan: "Failed to save the learning plan.",

  // pomodoro
  pomoTitle: "🍅 Pomodoro",
  pomoIntro: "Focus for a block, then take a break. Completed sessions are saved.",
  pomoFocus: "Focus",
  pomoBreak: "Break",
  pomoMinutes: "{n} min",
  pomoStart: "Start",
  pomoPause: "Pause",
  pomoResume: "Resume",
  pomoReset: "Reset",
  pomoSkip: "Skip break",
  pomoFocusDone: "Focus block done — take a break!",
  pomoBreakDone: "Break over — ready for another block?",
  pomoLinkLesson: "Study lesson (optional)",
  pomoLinkCourse: "Course (optional)",
  pomoNoLesson: "No specific lesson",
  pomoNoCourse: "No course",
  pomoSessionsTitle: "Saved sessions",
  pomoNoSessions: "No focus sessions recorded yet.",
  pomoToday: "Today: {n} min · {s} sessions",
  pomoTotal: "Total: {n} min · {s} sessions",
  pomoDeleteSession: "Delete session",
  errPomodoro: "Failed to save the Pomodoro session.",

  footer: "Teaching Manager · API: {api} · data stored in Postgres",
} as const;

const vi = {
  appName: "Quản lý Giảng dạy",
  loading: "Đang tải…",

  // scan import
  scanTitle: "📸 Quét bảng học phí",
  scanPick: "Chụp hoặc chọn ảnh bảng học phí in — ô có chữ ký được tính là đã đóng.",
  scanChange: "Đổi ảnh",
  scanReading: "Đang đọc ảnh…",
  scanRead: "Đọc ảnh",
  scanNoRows: "Không nhận ra học sinh nào — thử chụp thẳng, đủ sáng hơn.",
  scanMatched: "khớp",
  scanNew: "mới",
  scanNewStudents: "Sẽ tạo {n} học sinh mới",
  scanPaidCells: "{n} ô đã đóng",
  scanApply: "Đẩy {n} lên web",
  scanApplied: "Đã đẩy {paid} lượt đóng cho {students} học sinh.",
  scanEmpty: "Không có gì để đẩy — chưa có ô đã đóng.",
  scanUncertain: "Chưa chắc — kiểm tra lại",
  scanRemoveRow: "Xoá dòng",
  scanLowConfidence: "Dòng mờ được tô vàng — bỏ tick những ô sai trước khi đẩy.",
  scanNoKey: "Chưa cấu hình AI — nhờ quản trị thêm GEMINI_API_KEY miễn phí.",
  scanHowto: "Mẹo: chụp thẳng, đủ sáng, lấy hết tên và các cột tháng.",

  // auth
  login: "Đăng nhập",
  register: "Đăng ký",
  welcomeBack: "Chào mừng trở lại — đăng nhập để quản lý lớp học.",
  createAccountIntro: "Tạo tài khoản để bắt đầu quản lý lớp học.",
  fullName: "Họ và tên",
  username: "Tên đăng nhập",
  email: "Email",
  password: "Mật khẩu",
  loginBtn: "Đăng nhập →",
  createAccountBtn: "Tạo tài khoản →",
  logOut: "Đăng xuất",
  rememberMe: "Ghi nhớ đăng nhập",
  installApp: "Cài đặt",
  installIosHint:
    "Để cài app này trên iPhone hoặc iPad, hãy bấm nút Chia sẻ trong Safari rồi chọn “Thêm vào Màn hình chính”.",
  // `{api}` is replaced with the address of the backend the app talks to.
  connectedApi: "Đã kết nối API · {api}",
  namePlaceholder: "VD: Nguyễn Văn A",
  usernamePlaceholder: "VD: giaovien01",

  // header / stats
  classes: "Lớp học",
  students: "Học sinh",
  paid: "Đã đóng",
  language: "Ngôn ngữ",

  // class form
  newClass: "➕ Lớp mới",
  editClass: "✏️ Sửa lớp",
  className: "Tên lớp",
  description: "Mô tả",
  monthlyFee: "Học phí tháng",
  classNamePlaceholder: "VD: Tiếng Anh Lớp 10",
  descriptionPlaceholder: "Lịch học, phòng…",
  feePlaceholder: "0",
  saveChanges: "Lưu thay đổi",
  createClass: "Tạo lớp",
  cancel: "Huỷ",

  // class list
  myClasses: "Lớp của tôi",
  noClassesYet: "Chưa có lớp nào.",
  createFirstClass: "Tạo lớp đầu tiên ở trên 👆",
  active: "ĐANG CHỌN",
  perMonth: "/tháng",
  edit: "Sửa",
  delete: "Xoá",

  // student panel
  selectClassTitle: "Chọn một lớp để bắt đầu",
  selectClassSubtitle: "Chọn lớp bên trái để quản lý học sinh và học phí hàng tháng.",
  year: "Năm",
  paidSummary: "{year} · {paid}/{slots} đã đóng",
  collected: "Đã thu:",
  editStudent: "✏️ Sửa học sinh",
  addStudent: "➕ Thêm học sinh",
  studentNamePlaceholder: "Tên học sinh *",
  studentNamePlaceholderBulk: "Tên; Tên; Tên…",
  bulkHint: "Mẹo: dùng \";\" để tách nhiều tên và thêm tất cả một lúc.",
  bulkCount: "Sẽ tạo {n} học sinh",
  addMany: "Thêm {n} học sinh",
  bulkSkipped: "{n} trong {total} học sinh đã tồn tại và được bỏ qua.",
  phone: "Điện thoại",
  note: "Ghi chú",
  save: "Lưu",
  add: "Thêm",

  // grid
  student: "Học sinh",
  studentShort: "Tên",
  actions: "Thao tác",
  actionsShort: "⋯",
  loadingStudents: "Đang tải học sinh…",
  noStudentsYet: "Chưa có học sinh",
  addFirstStudent: "Thêm học sinh đầu tiên ở trên.",
  tip: "Mẹo: bấm vào ô để đánh dấu tháng. Màu xanh = đã đóng.",
  today: "Tháng này",
  prevMonths: "Các tháng trước",
  nextMonths: "Các tháng sau",
  paidOf12: "{n}/12 đã đóng",
  markPaid: "đánh dấu đã đóng",
  markUnpaid: "đánh dấu chưa đóng",
  cellTitle: "{month} {year} — {name}: {action}",
  cellLabel: "{month} {year} đã đóng cho {name}",

  // errors
  errAuth: "Đăng nhập thất bại.",
  errClass: "Không lưu được lớp học.",
  errDeleteClass: "Không xoá được lớp học.",
  errStudent: "Không lưu được học sinh.",
  errDeleteStudent: "Không xoá được học sinh.",
  errPayment: "Không cập nhật được học phí.",
  errDetail: "Không tải được chi tiết lớp học.",
  deleteClassConfirm: "Xoá lớp này và toàn bộ học sinh?",
  removeStudentConfirm: "Xoá học sinh này?",

  // lesson tracking
  myLessons: "Bài học của tôi",
  lessonsTitle: "Bài học của tôi",
  lessonsIntro: "Theo dõi những bài đã dạy.",
  lessonsForbidden: "Bạn không có quyền truy cập trang này.",
  lessonsSearch: "Tìm bài học…",
  lessonsAll: "Tất cả",
  lessonsCount: "{n} bài",
  lessonsNotStarted: "Chưa xong",
  lessonsDone: "Đã xong",
  lessonsProgress: "{done}/{total} đã dạy",
  lessonsMarkDone: "Đánh dấu đã dạy",
  lessonsMarkNotDone: "Bỏ đánh dấu đã dạy",
  lessonsNote: "Ghi chú",
  lessonsNotePlaceholder: "Thêm ghi chú về bài này…",
  lessonsSaveNote: "Lưu ghi chú",
  lessonsMaterials: "Tài liệu",
  lessonsAddMaterial: "Thêm tài liệu",
  lessonsMaterialTitle: "Tiêu đề",
  lessonsMaterialUrl: "Đường dẫn",
  lessonsMaterialKind: "Loại",
  lessonsNoResults: "Không có bài học nào khớp tìm kiếm.",
  lessonsCollapseAll: "Thu gọn tất cả",
  lessonsExpandAll: "Mở tất cả",
  errLessons: "Không tải được danh sách bài học.",
  errLessonProgress: "Không cập nhật được bài học.",

  //(tab bài học)
  lessonsTabCourses: "Khóa & tiến độ",
  lessonsTabPlan: "Kế hoạch học",
  lessonsTabPomodoro: "Pomodoro",

  // menu các khóa
  lessonsCourses: "Các khóa của tôi",
  lessonsCourseTaught: "Đã học",
  lessonsCourseHomework: "Đã làm bài tập",
  lessonsOpenCourse: "Mở khóa",
  lessonsBackToCourses: "Tất cả các khóa",

  // hai tick của mỗi tiết
  lessonsTickTaught: "Đã học",
  lessonsTickHomework: "Làm bài tập",
  lessonsMarkHomeworkDone: "Đánh dấu đã làm bài tập",
  lessonsMarkHomeworkNotDone: "Bỏ đánh dấu đã làm bài tập",
  lessonsPendingHomework: "{n} ngày",
  lessonsPendingHomeworkDay: "{n} ngày",
  lessonsPendingHomeworkTitle: "Bài tập chưa làm trong {n} ngày",
  lessonsTaughtOn: "Đã học ngày {date}",
  lessonsHomeworkOn: "Đã làm bài tập ngày {date}",

  // kế hoạch học tập
  planTitle: "📅 Kế hoạch học tập",
  planIntro: "Chọn nhịp học và ngày hoàn thành cho từng chương.",
  planSelectCourse: "Chọn khóa",
  planStart: "Ngày bắt đầu",
  planDaysPerWeek: "Ngày học / tuần",
  planTargetFinish: "Ngày hoàn thành mục tiêu",
  planNote: "Mục tiêu / ghi chú",
  planNotePlaceholder: "VD: Hoàn thành trước kỳ thi giữa kỳ…",
  planCreate: "Tạo kế hoạch",
  planSave: "Lưu kế hoạch",
  planGenerate: "Gợi ý ngày",
  planDelete: "Xoá kế hoạch",
  planDeleteConfirm: "Xoá kế hoạch học tập này?",
  planNoPlan: "Chưa có kế hoạch cho khóa này. Chọn ngày bắt đầu rồi tạo kế hoạch.",
  planChapter: "Chương",
  planSuggested: "Gợi ý",
  planFinishDate: "Hạn chót",
  planUseSuggested: "Dùng ngày gợi ý",
  planDaysLeft: "Còn {n} ngày",
  planDaysOverdue: "Quá hạn {n} ngày",
  planDueToday: "Hạn hôm nay",
  planDone: "Xong",
  planNoDate: "Chưa có ngày",
  planSessions: "{n} buổi",
  planMinutes: "{n} phút",
  planCompleteChapter: "Đánh dấu xong chương",
  planReopenChapter: "Mở lại chương",
  errPlan: "Không lưu được kế hoạch học tập.",

  // pomodoro
  pomoTitle: "🍅 Pomodoro",
  pomoIntro: "Tập trung một khoảng, rồi nghỉ. Các buổi hoàn thành được lưu lại.",
  pomoFocus: "Tập trung",
  pomoBreak: "Nghỉ",
  pomoMinutes: "{n} phút",
  pomoStart: "Bắt đầu",
  pomoPause: "Tạm dừng",
  pomoResume: "Tiếp tục",
  pomoReset: "Đặt lại",
  pomoSkip: "Bỏ qua nghỉ",
  pomoFocusDone: "Xong buổi tập trung — nghỉ một chút!",
  pomoBreakDone: "Hết giờ nghỉ — sẵn sàng buổi tiếp theo?",
  pomoLinkLesson: "Bài đang học (tuỳ chọn)",
  pomoLinkCourse: "Khóa học (tuỳ chọn)",
  pomoNoLesson: "Không chọn bài cụ thể",
  pomoNoCourse: "Không chọn khóa",
  pomoSessionsTitle: "Các buổi đã lưu",
  pomoNoSessions: "Chưa có buổi tập trung nào được ghi nhận.",
  pomoToday: "Hôm nay: {n} phút · {s} buổi",
  pomoTotal: "Tổng: {n} phút · {s} buổi",
  pomoDeleteSession: "Xoá buổi",
  errPomodoro: "Không lưu được buổi Pomodoro.",

  footer: "Quản lý Giảng dạy · API: {api} · dữ liệu lưu trong Postgres",
} as const;

export type TranslationKey = keyof typeof en;

const dicts: Record<Lang, Record<TranslationKey, string>> = { en, vi };

export function translate(
  lang: Lang,
  key: TranslationKey,
  vars?: Record<string, string | number>
): string {
  const dict = dicts[lang] ?? dicts.en;
  let out: string = dict[key] ?? dicts.en[key];
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      out = out.split(`{${k}}`).join(String(v));
    }
  }
  return out;
}

export function localeFor(lang: Lang): string {
  return lang === "vi" ? "vi-VN" : "en-US";
}
