import { api } from "./client";
import type {
  LibraryItemData, OrgInfo, OrgMember, OrgUsage, PaymentItem, Summary,
  BusinessTemplate, CalendarPlanItem, ConsultationItem, CourseCard, CourseDetail, DiffOp, LessonDetail, Material, NotificationItem, Preset, PrintSettingsValue,
  SelfTestInfo, SelfTestQuestions, SelfTestResultData, TemplateItem, UploadInfo,
  AttemptListItem, AttemptResult, DocContent, DocumentFull, DocumentListItem, Folder, GeneratorInfo, Job, Lang,
  Paginated, Plan, PublicTest, SubscriptionInfo, User, VersionItem,
  ExpenseItem, Finance, MarketSettings, OwnerUser, PayoutItem, SaleItem, SellerCourse, SellerMe,
} from "./types";

export const endpoints = {
  me: () => api.get<User>("/users/me/").then((r) => r.data),
  updateMe: (data: Partial<{ profile: Partial<User["profile"]> }>) => api.patch<User>("/users/me/", data).then((r) => r.data),
  changePassword: (old_password: string, new_password: string) => api.post("/users/me/password/", { old_password, new_password }),

  subscription: () => api.get<SubscriptionInfo>("/subscriptions/me/").then((r) => r.data),
  plans: () => api.get<Plan[]>("/plans/").then((r) => r.data),

  generators: () => api.get<GeneratorInfo[]>("/generators/").then((r) => r.data),
  createJob: (body: { generator_type: string; language: Lang; parameters: Record<string, unknown> }, idempotencyKey: string) =>
    api.post<{ id: string; status: string }>("/generation-jobs/", body, { headers: { "Idempotency-Key": idempotencyKey } }).then((r) => r.data),
  job: (id: string) => api.get<Job>(`/generation-jobs/${id}/`).then((r) => r.data),
  jobs: () => api.get<Paginated<Job>>("/generation-jobs/", { params: { page_size: 8 } }).then((r) => r.data),
  cancelJob: (id: string) => api.post<Job>(`/generation-jobs/${id}/cancel/`).then((r) => r.data),

  documents: (params: Record<string, string | number | undefined> = {}) =>
    api.get<Paginated<DocumentListItem>>("/documents/", { params }).then((r) => r.data),
  document: (id: string) => api.get<DocumentFull>(`/documents/${id}/`).then((r) => r.data),
  updateDocument: (id: string, data: Partial<{ title: string; content: DocContent; folder: string | null; note: string }>) =>
    api.patch<DocumentFull>(`/documents/${id}/`, data).then((r) => r.data),
  deleteDocument: (id: string) => api.delete(`/documents/${id}/`),
  duplicate: (id: string) => api.post<DocumentFull>(`/documents/${id}/duplicate/`).then((r) => r.data),
  versions: (id: string) => api.get<VersionItem[]>(`/documents/${id}/versions/`).then((r) => r.data),
  version: (id: string, n: number) => api.get<VersionItem & { content: DocContent }>(`/documents/${id}/versions/${n}/`).then((r) => r.data),
  restore: (id: string, n: number) => api.post<DocumentFull>(`/documents/${id}/versions/${n}/restore/`).then((r) => r.data),
  regenerate: (id: string, body: { section?: string; mode?: "full" | "shorter" | "longer" | "translate"; parameters?: Record<string, unknown> }) =>
    api.post<{ id: string; status: string }>(`/documents/${id}/regenerate/`, body).then((r) => r.data),
  exportUrl: (id: string, format: "docx" | "pdf" | "pptx" | "xlsx", answers = false) =>
    `/documents/${id}/export/?format=${format}${answers ? "&answers=1" : ""}`,

  folders: () => api.get<Folder[]>("/folders/").then((r) => r.data),
  createFolder: (name: string) => api.post<Folder>("/folders/", { name }).then((r) => r.data),

  testsOfDocument: (document_id: string) => api.get<{ id: string; variant_label: string; published_at: string }[]>("/tests/", { params: { document_id } }).then((r) => r.data),
  publishTest: (document_id: string) => api.post<{ id: string; variant_label: string }[]>("/tests/publish/", { document_id }).then((r) => r.data),
  test: (id: string) => api.get<PublicTest>(`/tests/${id}/`).then((r) => r.data),
  testAttempts: (id: string) => api.get<AttemptListItem[]>(`/tests/${id}/attempts/`).then((r) => r.data),
  startAttempt: (test_id: string) => api.post<{ id: string; test_id: string; started_at: string }>("/test-attempts/", { test_id }).then((r) => r.data),
  submitAttempt: (id: string, answers: { question_id: string; response: unknown }[]) =>
    api.post<AttemptResult>(`/test-attempts/${id}/submit/`, { answers }).then((r) => r.data),
  attempt: (id: string) => api.get<AttemptResult>(`/test-attempts/${id}/`).then((r) => r.data),
  review: (id: string, question_id: string, points: number) =>
    api.post<AttemptResult>(`/test-attempts/${id}/review/`, { question_id, points }).then((r) => r.data),

  upload: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return api.post<UploadInfo>("/uploads/", fd).then((r) => r.data);
  },
  calendarPlans: (grade: string, subject?: string) =>
    api.get<{ subjects: string[]; plans: CalendarPlanItem[] }>("/calendar-plans/", { params: { grade, subject: subject || undefined } }).then((r) => r.data),
  createCalendarPlan: (body: { subject: string; grade: string; language: Lang; text: string }) =>
    api.post<{ id: string }>("/calendar-plans/", body).then((r) => r.data),
  deleteCalendarPlan: (id: string) => api.delete(`/calendar-plans/${id}/`),
  businessTemplates: () => api.get<BusinessTemplate[]>("/business-templates/").then((r) => r.data),
  presets: (generator_type: string) => api.get<Preset[]>("/generator-presets/", { params: { generator_type } }).then((r) => r.data),
  savePreset: (generator_type: string, name: string, parameters: Record<string, unknown>) =>
    api.post<Preset>("/generator-presets/", { generator_type, name, parameters }).then((r) => r.data),
  favorites: () => api.get<string[]>("/favorites/").then((r) => r.data),
  addFavorite: (generator_type: string) => api.post("/favorites/", { generator_type }),
  removeFavorite: (generator_type: string) => api.delete(`/favorites/${generator_type}/`),
  templates: () => api.get<TemplateItem[]>("/templates/").then((r) => r.data),
  saveAsTemplate: (docId: string, title: string) => api.post<TemplateItem>(`/documents/${docId}/save-as-template/`, { title }).then((r) => r.data),
  deleteTemplate: (id: string) => api.delete(`/templates/${id}/`),
  useTemplate: (id: string) => api.post<DocumentFull>(`/templates/${id}/create-document/`).then((r) => r.data),
  compare: (docId: string, a: number, b: number) => api.get<DiffOp[]>(`/documents/${docId}/versions/compare/`, { params: { a, b } }).then((r) => r.data),
  savePrint: (docId: string, meta_print: PrintSettingsValue) => api.patch(`/documents/${docId}/`, { meta_print }),
  regenerateWith: (id: string, parameters: Record<string, unknown>) =>
    api.post<{ id: string; status: string }>(`/documents/${id}/regenerate/`, { mode: "full", parameters }).then((r) => r.data),

  notifications: () => api.get<{ unread_count: number; results: NotificationItem[] }>("/notifications/").then((r) => r.data),
  readNotification: (id: string) => api.post(`/notifications/${id}/read/`),
  readAllNotifications: () => api.post("/notifications/read-all/"),

  selfTests: () => api.get<SelfTestInfo[]>("/self-tests/").then((r) => r.data),
  selfTest: (code: string) => api.get<SelfTestQuestions>(`/self-tests/${code}/`).then((r) => r.data),
  submitSelfTest: (code: string, answers: Record<string, number>) => api.post<SelfTestResultData>(`/self-tests/${code}/submit/`, { answers }).then((r) => r.data),
  selfTestHistory: () => api.get<{ id: string; test_code: string; scores: SelfTestResultData["scores"]; created_at: string }[]>("/self-tests/history/").then((r) => r.data),

  consultations: () => api.get<ConsultationItem[]>("/consultations/").then((r) => r.data),
  createConsultation: (data: { category: string; subject: string; body: string }) => api.post<ConsultationItem>("/consultations/", data).then((r) => r.data),
  consultation: (id: string) => api.get<ConsultationItem>(`/consultations/${id}/`).then((r) => r.data),
  replyConsultation: (id: string, body: string) => api.post<ConsultationItem>(`/consultations/${id}/messages/`, { body }).then((r) => r.data),
  setConsultationStatus: (id: string, status: string) => api.post<ConsultationItem>(`/consultations/${id}/status/`, { status }).then((r) => r.data),
  materials: () => api.get<Material[]>("/media-literacy/").then((r) => r.data),

  courses: () => api.get<CourseCard[]>("/courses/").then((r) => r.data),
  myCourses: () => api.get<CourseCard[]>("/courses/my/").then((r) => r.data),
  course: (slug: string) => api.get<CourseDetail>(`/courses/${slug}/`).then((r) => r.data),
  enroll: (slug: string) => api.post(`/courses/${slug}/enroll/`).then((r) => r.data),
  lesson: (slug: string, id: string) => api.get<LessonDetail>(`/courses/${slug}/lessons/${id}/`).then((r) => r.data),
  completeLesson: (id: string) => api.post<{ progress: number }>(`/lessons/${id}/complete/`).then((r) => r.data),
  submitAssignment: (id: string, text: string) => api.post(`/assignments/${id}/submit/`, { text }).then((r) => r.data),
  verifyCertificate: (number: string) => api.get<{ valid: boolean; number: string; issued_at: string; holder: string; course_title_ky: string; course_title_ru: string; duration_hours: number }>(`/certificates/${number}/verify/`).then((r) => r.data),

  checkout: (body: { purpose: string; plan_code?: string; course_slug?: string }) =>
    api.post<{ payment_id: string; checkout_url: string }>("/payments/checkout/", body).then((r) => r.data),
  payment: (id: string) => api.get<PaymentItem>(`/payments/${id}/`).then((r) => r.data),
  payments: () => api.get<PaymentItem[]>("/payments/").then((r) => r.data),
  simulatePayment: (id: string, result: "success" | "fail") => api.post<PaymentItem>(`/payments/demo/${id}/simulate/`, { result }).then((r) => r.data),

  myOrg: () => api.get<OrgInfo | null>("/organizations/my/").then((r) => r.data),
  createOrg: (name: string) => api.post<OrgInfo>("/organizations/", { name }).then((r) => r.data),
  orgMembers: (id: string) => api.get<OrgMember[]>(`/organizations/${id}/members/`).then((r) => r.data),
  orgInvite: (id: string, email: string) => api.post<{ code: string; email: string; link: string }>(`/organizations/${id}/invites/`, { email }).then((r) => r.data),
  orgRemove: (id: string, userId: string) => api.delete(`/organizations/${id}/members/${userId}/`),
  orgUsage: (id: string) => api.get<OrgUsage>(`/organizations/${id}/usage/`).then((r) => r.data),
  acceptInvite: (code: string) => api.post<OrgInfo>(`/invites/${code}/accept/`).then((r) => r.data),

  summary: () => api.get<Summary>("/analytics/summary/").then((r) => r.data),
  timeseries: (metric: string, days = 30) => api.get<{ date: string; value: number }[]>("/analytics/timeseries/", { params: { metric, days } }).then((r) => r.data),
  feedback: (docId: string, rating: number) => api.post(`/documents/${docId}/feedback/`, { rating }),

  library: (params: Record<string, string | undefined> = {}) => api.get<LibraryItemData[]>("/library/", { params }).then((r) => r.data),
  libraryItem: (id: string) => api.get<LibraryItemData>(`/library/${id}/`).then((r) => r.data),
  libraryMine: () => api.get<LibraryItemData[]>("/library/mine/").then((r) => r.data),
  libraryCopy: (id: string) => api.post<DocumentFull>(`/library/${id}/copy/`).then((r) => r.data),
  libraryPublish: (docId: string, subject: string, grade: string) => api.post<LibraryItemData>(`/documents/${docId}/publish-to-library/`, { subject, grade }).then((r) => r.data),
  moderationQueue: () => api.get<LibraryItemData[]>("/library/moderation/").then((r) => r.data),
  sellerMe: () => api.get<SellerMe>("/seller/me/").then((r) => r.data),
  sellerCourses: () => api.get<SellerCourse[]>("/seller/courses/").then((r) => r.data),
  sellerCourse: (slug: string) => api.get<SellerCourse>(`/seller/courses/${slug}/`).then((r) => r.data),
  createSellerCourse: (data: Partial<SellerCourse>) => api.post<SellerCourse>("/seller/courses/", data).then((r) => r.data),
  updateSellerCourse: (slug: string, data: Partial<SellerCourse>) => api.patch<SellerCourse>(`/seller/courses/${slug}/`, data).then((r) => r.data),
  deleteSellerCourse: (slug: string) => api.delete(`/seller/courses/${slug}/`),
  addSellerLesson: (slug: string, data: { title: string; text: string; video_url: string }) =>
    api.post<SellerCourse>(`/seller/courses/${slug}/lessons/`, data).then((r) => r.data),
  deleteSellerLesson: (id: string) => api.delete<SellerCourse>(`/seller/lessons/${id}/`).then((r) => r.data),
  sellerSales: () => api.get<SaleItem[]>("/seller/sales/").then((r) => r.data),

  ownerUsers: (params: Record<string, string | number | undefined>) => api.get<Paginated<OwnerUser>>("/owner/users/", { params }).then((r) => r.data),
  ownerUpdateUser: (id: string, data: { roles?: string[]; is_active?: boolean }) => api.patch<OwnerUser>(`/owner/users/${id}/`, data).then((r) => r.data),
  ownerSettings: () => api.get<MarketSettings>("/owner/settings/").then((r) => r.data),
  ownerSaveSettings: (data: Partial<MarketSettings>) => api.patch<MarketSettings>("/owner/settings/", data).then((r) => r.data),
  ownerFinance: (days: number) => api.get<Finance>("/owner/finance/", { params: { days } }).then((r) => r.data),
  ownerSales: (days: number) => api.get<SaleItem[]>("/owner/sales/", { params: { days } }).then((r) => r.data),
  ownerPayouts: () => api.get<PayoutItem[]>("/owner/payouts/").then((r) => r.data),
  ownerPayout: (data: { seller_id: string; amount_som: number; note: string }) => api.post<PayoutItem[]>("/owner/payouts/", data).then((r) => r.data),
  ownerExpenses: () => api.get<ExpenseItem[]>("/owner/expenses/").then((r) => r.data),
  ownerAddExpense: (data: { title: string; amount_som: number; spent_on?: string }) => api.post<ExpenseItem>("/owner/expenses/", data).then((r) => r.data),
  ownerDeleteExpense: (id: string) => api.delete(`/owner/expenses/${id}/`),

  moderate: (id: string, status: "approved" | "rejected", comment = "") => api.post<LibraryItemData>(`/library/${id}/moderate/`, { status, comment }).then((r) => r.data),
};

/** Download a file through the authenticated client and save it with the server-provided name. */
export async function downloadFile(path: string, fallbackName: string) {
  const r = await api.get(path, { responseType: "blob" });
  const cd: string = r.headers["content-disposition"] ?? "";
  const m = /filename\*=UTF-8''([^;]+)/.exec(cd);
  const name = m ? decodeURIComponent(m[1]) : fallbackName;
  const url = URL.createObjectURL(r.data as Blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
