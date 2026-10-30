import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import { errorMessage } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import { Button } from "@/ui/Button";

export function InvitePage() {
  const { code = "" } = useParams();
  const { t } = useTranslation();
  const [state, setState] = useState<"idle" | "done" | string>("idle");
  const accept = async () => {
    try {
      await endpoints.acceptInvite(code);
      setState("done");
    } catch (err) {
      setState(errorMessage(err, t("common.error")));
    }
  };
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="page-title">{t("org.acceptTitle")}</h1>
      {state === "done" ? (
        <><p className="mt-6 text-leaf">{t("org.joined")}</p><Link to="/app/organization" className="mt-4 inline-block font-medium text-ink underline">{t("org.title")}</Link></>
      ) : (
        <>
          <Button className="mt-6" onClick={accept}>{t("org.accept")}</Button>
          {state !== "idle" && <p className="mt-4 text-margin">{state}</p>}
        </>
      )}
    </div>
  );
}
