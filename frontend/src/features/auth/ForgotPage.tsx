import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { api } from "@/api/client";
import { AuthLayout } from "@/layout/AuthLayout";
import { Button } from "@/ui/Button";
import { Input } from "@/ui/Field";

export function ForgotPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.post("/auth/password-reset/", { email: email.trim() });
      setSent(true);
    } catch {
      setError(t("common.networkError"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title={t("auth.forgotTitle")} footer={<Link className="font-medium text-ink underline underline-offset-4" to="/login">{t("auth.login")}</Link>}>
      {sent ? (
        <p role="status" className="rounded-ctl bg-leaf-soft px-4 py-3 text-leaf">{t("auth.checkEmail")}</p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <p className="text-graphite">{t("auth.forgotText")}</p>
          <Input label={t("auth.email")} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          {error && <p role="alert" className="text-sm text-margin">{error}</p>}
          <Button type="submit" size="lg" loading={busy} disabled={!email}>{t("auth.sendLink")}</Button>
        </form>
      )}
    </AuthLayout>
  );
}
