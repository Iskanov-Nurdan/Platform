import { api } from "./client";
import type {
  AttemptListItem, AttemptResult, DocContent, DocumentFull, DocumentListItem, Folder, GeneratorInfo, Job, Lang,
  Paginated, Plan, PublicTest, SubscriptionInfo, User, VersionItem,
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
  regenerate: (id: string, body: { section?: string; mode?: "full" | "shorter" | "longer" | "translate" }) =>
    api.post<{ id: string; status: string }>(`/documents/${id}/regenerate/`, body).then((r) => r.data),
  exportUrl: (id: string, format: "docx" | "pdf" | "pptx", answers = false) =>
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
