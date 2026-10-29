import type { User } from "@/api/types";

export const teacher: User = {
  id: "u1",
  email: "teacher@demo.kg",
  roles: ["registered", "teacher"],
  profile: { full_name: "Айгүл Асанова", school: "№5 мектеп", language: "ky" },
  created_at: "2026-10-01T10:00:00Z",
};

export const subscription = {
  plan: { code: "free", name_ky: "Акысыз", name_ru: "Бесплатный", monthly_generations: 20, allowed_generators: [], price_som: 0 },
  used: 2,
  remaining: 18,
  period_end: "2026-11-01T00:00:00Z",
};
