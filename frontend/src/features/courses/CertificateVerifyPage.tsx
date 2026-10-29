import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, XCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import { formatDate } from "@/lib/format";
import { usePick } from "@/lib/pick";
import { Spinner } from "@/ui/Spinner";

export function CertificateVerifyPage() {
  const { number = "" } = useParams();
  const { t } = useTranslation();
  const pick = usePick();
  const q = useQuery({ queryKey: ["cert", number], queryFn: () => endpoints.verifyCertificate(number), retry: false });
  return (
    <div className="grid-paper flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md rounded-panel border border-paper-deep bg-white p-8 text-center">
        <h1 className="font-display text-xl font-medium text-ink">{t("cert.title")}</h1>
        {q.isLoading && <Spinner />}
        {q.data && (
          <div className="mt-6">
            <BadgeCheck className="mx-auto h-12 w-12 text-leaf" />
            <p className="mt-3 font-medium text-leaf">{t("cert.valid")}</p>
            <p className="mt-4 text-lg text-ink">{pick(q.data, "course_title")}</p>
            <p className="mt-2 text-graphite">{t("cert.holder")}: {q.data.holder}</p>
            <p className="text-graphite">{t("cert.issued")}: {formatDate(q.data.issued_at, false)} · № {q.data.number}</p>
          </div>
        )}
        {q.isError && <div className="mt-6"><XCircle className="mx-auto h-12 w-12 text-margin" /><p className="mt-3 text-margin">{t("cert.invalid")}</p></div>}
      </div>
    </div>
  );
}
