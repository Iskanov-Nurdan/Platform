import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { api } from "@/api/client";
import { downloadFile } from "@/api/endpoints";
import { Modal } from "@/ui/Modal";
import { useNavigate } from "react-router-dom";
import { endpoints } from "@/api/endpoints";
import type { UiLang } from "@/api/types";
import { useAuth } from "@/features/auth/AuthContext";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Input, Select } from "@/ui/Field";
import { useToast } from "@/ui/Toast";

export function ProfilePage() {
  const { t, i18n } = useTranslation();
  const { user, refreshUser, logout } = useAuth();
  const nav = useNavigate();
  const [delOpen, setDelOpen] = useState(false);
  const [delPassword, setDelPassword] = useState("");
  const [delError, setDelError] = useState("");
  const deleteAccount = async () => {
    setDelError("");
    try {
      await api.delete("/users/me/", { data: { password: delPassword } });
      toast.show({ kind: "success", text: t("account.deleted") });
      logout();
      nav("/", { replace: true });
    } catch (err) {
      setDelError(errorMessage(err, t("common.error")));
    }
  };
  const toast = useToast();
  const qc = useQueryClient();
  const sub = useQuery({ queryKey: ["subscription"], queryFn: endpoints.subscription });
  const [profile, setProfile] = useState({ full_name: "", school: "", language: "ky" as UiLang });
  const [pw, setPw] = useState({ old: "", next: "" });
  const [pwError, setPwError] = useState("");
  const [busy, setBusy] = useState<"" | "profile" | "pw">("");

  useEffect(() => {
    if (user) setProfile({ full_name: user.profile.full_name, school: user.profile.school, language: user.profile.language });
  }, [user]);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setBusy("profile");
    try {
      await endpoints.updateMe({ profile });
      await refreshUser();
      if (profile.language !== i18n.language) await i18n.changeLanguage(profile.language);
      qc.invalidateQueries({ queryKey: ["me"] });
      toast.show({ kind: "success", text: t("profile.saved") });
    } catch (err) {
      toast.show({ kind: "error", text: errorMessage(err, t("common.error")) });
    } finally {
      setBusy("");
    }
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    setBusy("pw");
    setPwError("");
    try {
      await endpoints.changePassword(pw.old, pw.next);
      setPw({ old: "", next: "" });
      toast.show({ kind: "success", text: t("profile.passwordChanged") });
    } catch (err) {
      setPwError(errorMessage(err, t("common.error")));
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="max-w-2xl">
      <h1 className="page-title">{t("profile.title")}</h1>
      <p className="mt-2 text-graphite">{user?.email}</p>

      <Card className="mt-8 p-6">
        <form onSubmit={saveProfile} className="flex flex-col gap-4">
          <Input label={t("auth.fullName")} value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} />
          <Input label={t("profile.school")} value={profile.school} onChange={(e) => setProfile({ ...profile, school: e.target.value })} />
          <Select label={t("auth.language")} value={profile.language} onChange={(e) => setProfile({ ...profile, language: e.target.value as UiLang })}>
            <option value="ky">{t("lang.ky")}</option>
            <option value="ru">{t("lang.ru")}</option>
            <option value="uz">{t("lang.uz")}</option>
          </Select>
          <div><Button type="submit" loading={busy === "profile"}>{t("common.save")}</Button></div>
        </form>
      </Card>

      {sub.data && (
        <Card className="mt-6 flex items-center justify-between gap-4 p-6">
          <div>
            <p className="text-sm text-graphite">{t("profile.subscription")}</p>
            <p className="font-medium text-ink">{i18n.language === "ky" ? sub.data.plan.name_ky : sub.data.plan.name_ru}</p>
            <p className="text-sm text-graphite">{t("limits.of", { used: sub.data.used, total: sub.data.plan.monthly_generations })}</p>
            {sub.data.ends_at && <p className="text-sm text-graphite">{t("pricing.until", { date: new Date(sub.data.ends_at).toLocaleDateString("ru-RU") })}</p>}
          </div>
          <a href="/app/payments" className="text-sm font-medium text-ink underline underline-offset-4">{t("pay.history")}</a>
        </Card>
      )}

      <Card className="mt-6 p-6">
        <h2 className="section-title">{t("profile.changePassword")}</h2>
        <form onSubmit={changePassword} className="mt-4 flex flex-col gap-4">
          <Input label={t("auth.oldPassword")} type="password" autoComplete="current-password" value={pw.old} onChange={(e) => setPw({ ...pw, old: e.target.value })} required />
          <Input label={t("auth.newPassword")} type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} hint={t("auth.passwordHint")} error={pwError} required />
          <div><Button type="submit" variant="secondary" loading={busy === "pw"} disabled={!pw.old || !pw.next}>{t("profile.changePassword")}</Button></div>
        </form>
      </Card>

      <Card className="mt-6 p-6">
        <h2 className="section-title">{t("account.data")}</h2>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={() => downloadFile("/users/me/export/", "my-data.json")}>{t("account.export")}</Button>
          <a href="/privacy" className="text-sm text-graphite underline underline-offset-4">{t("privacy.link")}</a>
          <Button variant="danger" className="ml-auto" onClick={() => setDelOpen(true)}>{t("account.delete")}</Button>
        </div>
      </Card>
      <Modal open={delOpen} onClose={() => setDelOpen(false)} title={t("account.delete")} footer={
        <><Button variant="ghost" onClick={() => setDelOpen(false)}>{t("common.cancel")}</Button><Button variant="danger" onClick={deleteAccount} disabled={!delPassword}>{t("account.delete")}</Button></>
      }>
        <p className="text-sm text-ink">{t("account.deleteWarning")}</p>
        <div className="mt-4"><Input label={t("account.confirmPassword")} type="password" value={delPassword} onChange={(e) => setDelPassword(e.target.value)} error={delError} /></div>
      </Modal>
    </div>
  );
}
