/** Language of generated material: content exists in Kyrgyz and Russian. */
export type Lang = "ky" | "ru";
/** Interface language: Uzbek UI shows Russian for bilingual content. */
export type UiLang = "ky" | "ru" | "uz";
export type DocType = "ktp" | "umk" | "syllabus" | "lesson_plan" | "presentation" | "test" | "custom" | "exam" | "module_work" | "worksheet" | "cards" | "summary" | "referat" | "srs" | "business_doc" | "speech";
export type JobStatus = "draft" | "queued" | "processing" | "completed" | "failed" | "cancelled";

export interface User {
  id: string;
  email: string;
  roles: string[];
  profile: { full_name: string; school: string; language: UiLang };
  created_at: string;
}

export interface Plan {
  code: string;
  name_ky: string;
  name_ru: string;
  monthly_generations: number;
  allowed_generators: string[];
  price_som: number;
  price_year_som?: number;
}

export interface SubscriptionInfo { plan: Plan; used: number; remaining: number; period_end: string; ends_at?: string | null }

export interface Paginated<T> { count: number; next: string | null; previous: string | null; results: T[] }

export interface DocumentListItem {
  id: string; title: string; doc_type: DocType; language: Lang; folder: string | null;
  current_version: number; created_at: string; updated_at: string;
}

export interface PMNode { type: string; attrs?: Record<string, unknown>; content?: PMNode[]; text?: string; marks?: { type: string }[] }
export interface PMDoc { type: "doc"; content: PMNode[] }

export interface Slide {
  id: string;
  layout: "title" | "bullets" | "two_column" | "table" | "quote" | "section";
  title: string;
  bullets: string[];
  table: { header: string[]; rows: string[][] } | null;
  notes: string;
}
export interface PresentationContent { type: "presentation"; style: "simple" | "medium" | "creative"; color_scheme: "blue" | "green" | "orange" | "purple"; slides: Slide[] }

export type QuestionKind = "single" | "multiple" | "true_false" | "matching" | "ordering" | "fill_blank" | "short" | "long";
export type Difficulty = "basic" | "medium" | "advanced" | "creative";
export type Thinking = "informational" | "practical" | "problem" | "logical" | "creative";

export interface TestQuestion {
  id: string; kind: QuestionKind; text: string; difficulty: Difficulty; thinking: Thinking; points: number; topic: string;
  options: { id: string; text: string }[]; pairs: { left: string; right: string }[]; items: string[];
  answer: unknown; explanation: string;
}
export interface TestContent { type: "test"; title: string; time_limit_min: number; variants: { label: string; questions: TestQuestion[] }[] }

export type DocContent = PMDoc | PresentationContent | TestContent;

export interface DocumentFull extends DocumentListItem {
  content: DocContent;
  meta: { warnings?: string[] } & Record<string, unknown>;
  source_job_id: string | null;
}

export interface VersionItem { number: number; title: string; note: string; created_at: string }

export interface Folder { id: string; name: string; parent: string | null; created_at: string }

export interface FieldSchema {
  name: string; label: string; required: boolean;
  type: "string" | "text" | "integer" | "boolean" | "date" | "choice" | "multichoice" | "list" | "object";
  choices?: string[]; min?: number | null; max?: number | null; default?: unknown;
}
export interface CalendarTopic { title: string; quarter?: number; hours?: number }
export interface CalendarPlanItem {
  id: string; source: "own" | "ktp" | "shared"; title: string; subject: string; grade: string; editable: boolean; topics: CalendarTopic[];
}
export interface GeneratorInfo { code: string; doc_type: DocType; fields_schema: FieldSchema[] }

export interface Job {
  id: string; status: JobStatus; generator_type: string; language: Lang; parameters: Record<string, unknown>;
  document_id: string | null; error_code: string; error_message: string; attempts: number;
  created_at: string; started_at: string | null; finished_at: string | null;
}

export interface PublicQuestion {
  id: string; order: number; kind: QuestionKind; text: string; difficulty: Difficulty; thinking: Thinking; points: number; topic: string;
  payload: { options?: { id: string; text: string }[]; left?: string[]; right?: string[]; items?: string[]; blanks?: number };
}
export interface PublicTest { id: string; title: string; variant_label: string; time_limit_min: number; questions: PublicQuestion[] }

export interface AttemptAnswerResult {
  question_id: string; kind: QuestionKind; text: string; points: number; response: unknown; is_correct: boolean | null;
  points_awarded: number; needs_review: boolean; correct_answer: unknown; explanation: string; payload: PublicQuestion["payload"];
}
export interface AttemptResult {
  id: string; test_id: string; title: string; variant_label: string; user_email: string; started_at: string; submitted_at: string | null;
  score: number; max_score: number; by_topic: Record<string, { score: number; max: number }>; answers: AttemptAnswerResult[];
  can_review: boolean;
}
export interface AttemptListItem {
  id: string; test: string; title: string; variant_label: string; user_email: string; started_at: string; submitted_at: string | null;
  score: number; max_score: number; pending_review: number;
}

export interface UploadInfo { id: string; filename: string; chars: number; preview: string }
export interface BusinessTemplate {
  code: string; title_ky: string; title_ru: string; explanation_ky: string; explanation_ru: string; example_ky: string; example_ru: string;
  fields: { name: string; label_ky: string; label_ru: string; required: boolean; long?: boolean }[];
}
export interface Preset { id: string; generator_type: string; name: string; parameters: Record<string, unknown> }
export interface TemplateItem { id: string; title: string; doc_type: DocType; is_institution: boolean; created_at: string }
export interface DiffOp { op: "same" | "added" | "removed" | "changed"; a_text: string; b_text: string }
export interface PrintSettingsValue { page: "A4" | "A5"; per_sheet: 1 | 2 | 4 | 6 | 8; margins_mm: number; answers: boolean }
export interface NotificationItem { id: string; kind: string; title: string; body: string; link: string; is_read: boolean; created_at: string }

export interface SelfTestInfo { code: string; title_ky: string; title_ru: string; questions_count: number; minutes: number }
export interface SelfTestQuestions { code: string; title_ky: string; title_ru: string; minutes: number; questions: { id: string; text_ky: string; text_ru: string }[] }
export interface SelfTestScore { score: number; max: number; level: "developing" | "confident" | "high"; title_ky: string; title_ru: string; description_ky: string; description_ru: string }
export interface SelfTestResultData {
  id?: string; scores: Record<string, SelfTestScore>;
  recommendations: { dimension: string | null; course_slug: string; title_ky: string; title_ru: string }[];
  disclaimer: { ky: string; ru: string };
}

export interface ConsultationItem {
  id: string; category: string; subject: string; status: "new" | "in_progress" | "answered" | "closed"; user_email: string; created_at?: string; updated_at?: string;
  messages?: { id: string; body: string; is_staff: boolean; created_at: string }[];
}
export interface Material { slug: string; title_ky: string; title_ru: string; body_ky: string; body_ru: string }

export interface CourseCard {
  slug: string; title_ky: string; title_ru: string; description_ky: string; description_ru: string; access: "free" | "paid" | "corporate";
  price_som: number; duration_hours: number; teacher_name: string; enrolled?: boolean; has_access?: boolean; progress?: number; certificate_number?: string | null;
}
export interface CourseDetail extends CourseCard {
  goals_ky: string; goals_ru: string; has_final_test: boolean; final_test_id: string | null; certificate_number: string | null;
  modules: { id: string; title_ky: string; title_ru: string; lessons: { id: string; title_ky: string; title_ru: string; completed: boolean }[] }[];
}
export interface LessonDetail {
  id: string; title_ky: string; title_ru: string; body: PMDoc; video_url: string; materials: { title: string; url: string }[];
  assignments: { id: string; title_ky: string; title_ru: string; description_ky: string; description_ru: string; my_submission: { id: string; text: string; grade: number | null; feedback: string } | null }[];
}

export interface PaymentItem {
  id: string; purpose: "plan_month" | "plan_year" | "course" | "seller_month"; plan_code: string | null; course_slug: string | null; amount_som: number;
  status: "pending" | "succeeded" | "failed" | "refunded"; created_at: string; paid_at: string | null; title_ru: string; title_ky: string;
}
export interface OrgInfo { id: string; name: string; seats: number; members_count: number; plan_code: string | null; role: "owner" | "admin" | "member" }
export interface OrgMember { user_id: string; email: string; full_name: string; role: OrgInfo["role"] }
export interface OrgUsage { used: number; limit: number | null; members: { email: string; full_name: string; role: string; generations: number; by_type: Record<string, number> }[] }
export interface Summary {
  users_total: number; users_new_7d: number; jobs_total: number; jobs_completed: number; jobs_failed: number; success_rate: number | null;
  avg_generation_seconds: number | null; by_generator: Record<string, number>; documents_total: number; active_users_7d: number; active_users_30d: number;
  retention_2w: number | null; payment_conversion: number | null; course_completion_rate: number | null; avg_rating: number | null; avg_time_to_document_seconds: number | null;
}
export interface LibraryItemData {
  id: string; title: string; doc_type: DocType; language: Lang; subject: string; grade: string; status: "pending" | "approved" | "rejected";
  author: string; copies: number; created_at: string; moderator_comment: string; content?: DocContent;
}

export interface MarketSettings { commission_percent: number; seller_fee_som: number }
export interface SellerMe extends MarketSettings {
  active: boolean; ends_at: string | null; earned_som: number; paid_out_som: number; balance_som: number;
  sales_count: number; turnover_som: number; commission_paid_som: number;
}
export interface SellerLesson { id: string; title_ru: string; title_ky: string; text: string; video_url: string }
export interface SellerCourse {
  slug: string; title_ru: string; title_ky: string; description_ru: string; description_ky: string; goals_ru: string; goals_ky: string;
  duration_hours: number; price_som: number; is_published: boolean; sales_count: number; created_at: string; lessons: SellerLesson[];
}
export interface SaleItem {
  id: string; course_title: string; course_slug: string | null; seller_email: string | null; buyer_email: string | null;
  amount_som: number; commission_percent: number; commission_som: number; seller_amount_som: number; created_at: string;
}
export interface OwnerUser {
  id: string; email: string; full_name: string; roles: string[]; is_active: boolean; created_at: string; seller_active_until: string | null;
  purchases_count: number; spent_som: number; sales_count: number; earned_som: number;
}
export interface SellerFinanceRow { seller_id: string; email: string; sales_count: number; turnover_som: number; commission_som: number; earned_som: number; paid_out_som: number; balance_som: number }
export interface Finance extends MarketSettings {
  received_som: number; marketplace_turnover_som: number; commission_som: number; seller_fees_som: number; plans_som: number; own_courses_som: number;
  income_som: number; expenses_som: number; profit_som: number; sellers_share_som: number; paid_out_som: number; owed_to_sellers_som: number;
  users_total: number; sellers_total: number; sellers_active: number; buyers_total: number; sales_count: number; sellers: SellerFinanceRow[];
}
export interface PayoutItem { id: string; seller_email: string | null; amount_som: number; note: string; created_at: string }
export interface ExpenseItem { id: string; title: string; amount_som: number; spent_on: string; created_at: string }
