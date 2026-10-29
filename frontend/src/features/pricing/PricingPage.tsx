import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { endpoints } from "@/api/endpoints";
import { useAuth } from "@/features/auth/AuthContext";
import { PlanCards } from "./PlanCards";

export function PricingPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const sub = useQuery({ queryKey: ["subscription"], queryFn: endpoints.subscription, enabled: !!user });
  return (
    <div>
      <h1 className="page-title">{t("pricing.title")}</h1>
      <p className="mt-2 max-w-prose text-graphite">{t("pricing.lead")}</p>
      <div className="mt-8">
        <PlanCards currentCode={sub.data?.plan.code} />
      </div>
    </div>
  );
}
