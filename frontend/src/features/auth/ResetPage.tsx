import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "@/api/client";
import { AuthLayout } from "@/layout/AuthLayout";
import { Button } from "@/ui/Button";
import { Input } from "@/ui/Field";

export function ResetPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.post("/auth/password-reset/confirm/", { uid: params.get("uid") ?? "", token: params.get("token") ?? "", password });
      setDone(true);
    } catch (err) {
      const data = (err as { response?: { data?: { password?: string[] } } }).response?.data;
      setError(data?.password?.[0] ?? t("auth.resetInvalid"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title={t("auth.resetTitle")}>
      {done ? (
        <div className="flex flex-col gap-4">
          <p role="status" className="rounded-ctl bg-leaf-soft px-4 py-3 text-leaf">{t("auth.resetDone")}</p>
          <Link to="/login" className="font-medium text-ink underline underline-offset-4">{t("auth.login")}</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Input label={t("auth.newPassword")} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} hint={t("auth.passwordHint")} error={error} required />
          <Button type="submit" size="lg" loading={busy} disabled={!password}>{t("common.save")}</Button>
        </form>
      )}
    </AuthLayout>
  );
}
