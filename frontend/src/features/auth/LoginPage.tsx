import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AuthLayout } from "@/layout/AuthLayout";
import { Button } from "@/ui/Button";
import { Input } from "@/ui/Field";
import { useAuth } from "./AuthContext";

export function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/app";
}

export function LoginPage() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(email.trim(), password);
      nav(safeNext(params.get("next")), { replace: true });
    } catch (err) {
      const status = (err as { response?: { status?: number } }).response?.status;
      setError(status === 401 || status === 400 ? t("auth.wrongCredentials") : t("common.networkError"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title={t("auth.loginTitle")}
      footer={<>{t("auth.noAccount")} <Link className="font-medium text-ink underline underline-offset-4" to="/register">{t("auth.register")}</Link></>}
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Input label={t("auth.email")} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Input label={t("auth.password")} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error && <p role="alert" className="rounded-ctl bg-margin-soft px-3 py-2 text-sm text-margin">{error}</p>}
        <Button type="submit" size="lg" loading={busy} disabled={!email || !password}>{t("auth.login")}</Button>
        <Link to="/forgot" className="text-sm text-graphite underline-offset-4 hover:text-ink hover:underline">{t("auth.forgot")}</Link>
        <p className="rounded-ctl bg-paper-tint px-3 py-2 text-2xs text-graphite">{t("auth.demo")}</p>
      </form>
    </AuthLayout>
  );
}
