import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import type { UiLang } from "@/api/types";
import { AuthLayout } from "@/layout/AuthLayout";
import { Button } from "@/ui/Button";
import { Input, Select } from "@/ui/Field";
import { useAuth } from "./AuthContext";

type Errors = Partial<Record<"full_name" | "email" | "password" | "form" | "policy", string>>;

export function RegisterPage() {
  const { t, i18n } = useTranslation();
  const { register } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ full_name: "", email: "", password: "", language: (i18n.language as UiLang) || "ky" });
  const [errors, setErrors] = useState<Errors>({});
  const [consent, setConsent] = useState(false);
  const [accountType, setAccountType] = useState<"buyer" | "seller">("buyer");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Errors = {};
    if (!form.full_name.trim()) errs.full_name = t("common.required");
    if (!form.email.trim()) errs.email = t("common.required");
    if (!form.password) errs.password = t("common.required");
    if (!consent) errs.policy = t("privacy.required");
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await register({ ...form, email: form.email.trim(), full_name: form.full_name.trim(), accept_policy: true, account_type: accountType });
      nav("/app", { replace: true });
    } catch (err) {
      const data = (err as { response?: { data?: Record<string, string[] | string> } }).response?.data;
      if (data && typeof data === "object") {
        const pick = (k: string) => (Array.isArray(data[k]) ? (data[k] as string[])[0] : (data[k] as string | undefined));
        setErrors({ email: pick("email"), password: pick("password"), full_name: pick("full_name"), form: pick("detail") ?? pick("non_field_errors") });
      } else {
        setErrors({ form: t("common.networkError") });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title={t("auth.registerTitle")}
      footer={<>{t("auth.haveAccount")} <Link className="font-medium text-ink underline underline-offset-4" to="/login">{t("auth.login")}</Link></>}
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <fieldset>
          <legend className="text-sm font-medium text-ink">{t("auth.accountType")}</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {(["buyer", "seller"] as const).map((k) => (
              <label key={k} className={`cursor-pointer rounded-ctl border px-3 py-2.5 transition-colors ${accountType === k ? "border-brand bg-brand/5" : "border-paper-deep hover:border-brand/40"}`}>
                <input type="radio" name="account_type" value={k} checked={accountType === k} onChange={() => setAccountType(k)} className="sr-only" />
                <span className="block text-sm font-medium text-ink">{t(k === "buyer" ? "auth.asBuyer" : "auth.asSeller")}</span>
                <span className="block text-2xs text-graphite">{t(k === "buyer" ? "auth.asBuyerHint" : "auth.asSellerHint")}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Input label={t("auth.fullName")} autoComplete="name" value={form.full_name} onChange={set("full_name")} error={errors.full_name} required />
        <Input label={t("auth.email")} type="email" autoComplete="email" value={form.email} onChange={set("email")} error={errors.email} required />
        <Input label={t("auth.password")} type="password" autoComplete="new-password" value={form.password} onChange={set("password")} error={errors.password} hint={t("auth.passwordHint")} required />
        <Select label={t("auth.language")} value={form.language} onChange={set("language")}>
          <option value="ky">{t("lang.ky")}</option>
          <option value="ru">{t("lang.ru")}</option>
          <option value="uz">{t("lang.uz")}</option>
        </Select>
        <label className="flex items-start gap-2.5 text-sm text-ink">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#2563EB]" />
          <span>
            {t("privacy.consent", { link: "|" }).split("|")[0]}
            <Link to="/privacy" target="_blank" className="font-medium underline underline-offset-4">{t("privacy.consentLink")}</Link>
            {t("privacy.consent", { link: "|" }).split("|")[1]}
          </span>
        </label>
        {errors.policy && <p className="text-sm text-margin">{errors.policy}</p>}
        {errors.form && <p role="alert" className="rounded-ctl bg-margin-soft px-3 py-2 text-sm text-margin">{errors.form}</p>}
        <Button type="submit" size="lg" loading={busy}>{t("auth.register")}</Button>
      </form>
    </AuthLayout>
  );
}
