export type Lang = "ky" | "ru";
export type DocType = "ktp" | "umk" | "syllabus" | "lesson_plan" | "presentation" | "test" | "custom";
export type JobStatus = "draft" | "queued" | "processing" | "completed" | "failed" | "cancelled";

export interface User {
  id: string;
  email: string;
  roles: string[];
  profile: { full_name: string; school: string; language: Lang };
  created_at: string;
}

export interface Plan {
  code: string;
  name_ky: string;
  name_ru: string;
  monthly_generations: number;
  allowed_generators: string[];
  price_som: number;
}

export interface SubscriptionInfo { plan: Plan; used: number; remaining: number; period_end: string }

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
