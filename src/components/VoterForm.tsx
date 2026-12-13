"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Trash2, Save, ShieldCheck, ArrowLeftRight, Skull, Printer, FileSpreadsheet, Pencil, CheckCircle2, XCircle, RotateCcw } from "lucide-react";
import { Button, Input, Select, Textarea, Field, Toggle, Tabs, Card, Modal, Confirm, ErrorNote, Badge } from "@/components/ui";
import PhotoCapture from "@/components/PhotoCapture";
import { Can } from "@/components/perm";
import { useI18n } from "@/components/lang";
import { tOpt } from "@/lib/i18n";
import { cleanCnic, formatCnic, provinceFromCnic, genderFromCnic, ageFromDob, todayIso } from "@/lib/cnic";
import { GENDERS, EDUCATIONS, OCCUPATIONS, DISABILITY_TYPES, RELATIONS, COUNTRIES } from "@/lib/constants";
import type { Constituency, VoterDetail, FamilyInput } from "@/lib/types";
import type { NadraResult } from "@/lib/nadra";

interface FormState {
  fullName: string; fatherName: string; gender: string; cnic: string;
  cnicIssueDate: string; cnicExpiryDate: string; ntn: string; dob: string;
  mobile: string; streetNo: string; houseNo: string; permanentAddress: string; currentAddress: string;
  constituencyId: string; memberSince: string; status: string; deceasedDate: string;
  disability: boolean; disabilityType: string; disabilityDetails: string;
  abroad: boolean; country: string; city: string;
  education: string; occupation: string; businessName: string;
  photo: string; faceImage: string; thumbImage: string; notes: string;
  family: FamilyInput[];
}

function initialState(detail?: VoterDetail): FormState {
  const v = detail?.voter;
  return {
    fullName: v?.fullName ?? "", fatherName: v?.fatherName ?? "", gender: v?.gender ?? "Male",
    cnic: v?.cnic ?? "", cnicIssueDate: v?.cnicIssueDate ?? "", cnicExpiryDate: v?.cnicExpiryDate ?? "",
    ntn: v?.ntn ?? "", dob: v?.dob ?? "", mobile: v?.mobile ?? "",
    streetNo: v?.streetNo ?? "", houseNo: v?.houseNo ?? "",
    permanentAddress: v?.permanentAddress ?? "", currentAddress: v?.currentAddress ?? "",
    constituencyId: v?.constituencyId ? String(v.constituencyId) : "",
    memberSince: v?.memberSince ?? todayIso(), status: v?.status ?? "Active", deceasedDate: v?.deceasedDate ?? "",
    disability: v?.disability ?? false, disabilityType: v?.disabilityType ?? "", disabilityDetails: v?.disabilityDetails ?? "",
    abroad: v?.abroad ?? false, country: v?.country ?? "", city: v?.city ?? "",
    education: v?.education ?? "", occupation: v?.occupation ?? "", businessName: v?.businessName ?? "",
    photo: v?.photo ?? "", faceImage: v?.faceImage ?? "", thumbImage: v?.thumbImage ?? "", notes: v?.notes ?? "",
    family: detail?.family.map((f) => ({ name: f.name, cnic: f.cnic, relation: f.relation, gender: f.gender, isVoter: f.isVoter })) ?? [],
  };
}

const TAB_FIELDS: Record<string, string[]> = {
  identity: ["fullName", "gender", "cnic", "dob", "cnicIssueDate", "cnicExpiryDate", "ntn"],
  biometrics: ["photo", "faceImage", "thumbImage"],
  address: ["mobile", "streetNo", "houseNo", "permanentAddress", "currentAddress"],
  electoral: ["constituencyId", "memberSince", "status", "deceasedDate"],
  personal: ["disabilityType", "country", "education", "occupation"],
  family: ["family"],
};

export default function VoterForm({ mode, initial, constituencies }: { mode: "create" | "edit"; initial?: VoterDetail; constituencies: Constituency[] }) {
  const router = useRouter();
  const { lang, t } = useI18n();
  const [form, setForm] = useState<FormState>(() => initialState(initial));
  const [tab, setTab] = useState("identity");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const age = ageFromDob(form.dob || null);
  const cnicGender = genderFromCnic(form.cnic);
  const cnicDigits = cleanCnic(form.cnic);
  const gLabel = (g: string) => tOpt(lang, `c.${g.toLowerCase()}`, g);

  const submit = async () => {
    setSaving(true);
    setServerError("");
    setErrors({});
    try {
      const payload = { ...form, constituencyId: Number(form.constituencyId) || 0 };
      const url = mode === "create" ? "/api/voters" : `/api/voters/${initial?.voter.id}`;
      const res = await fetch(url, {
        method: mode === "create" ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.ok) {
        if (data.errors) {
          setErrors(data.errors);
          const firstKey = Object.keys(data.errors)[0];
          const targetTab = Object.entries(TAB_FIELDS).find(([, fields]) => fields.includes(firstKey))?.[0];
          if (targetTab) setTab(targetTab);
          setServerError(t("vf.correctFields"));
        } else {
          setServerError(data.error ?? t("c.saveFailed"));
        }
        return;
      }
      router.push(`/voters/${data.id}`);
      router.refresh();
    } catch {
      setServerError(t("c.networkError"));
    } finally {
      setSaving(false);
    }
  };

  const err = (k: string) => errors[k];

  return (
    <div className="space-y-4">
      <Tabs
        tabs={[
          { key: "identity", label: t("vf.tabIdentity") },
          { key: "biometrics", label: t("vf.tabBiometrics") },
          { key: "address", label: t("vf.tabAddress") },
          { key: "electoral", label: t("vf.tabElectoral") },
          { key: "personal", label: t("vf.tabPersonal") },
          { key: "family", label: t("vf.tabFamily"), badge: form.family.length },
        ]}
        active={tab}
        onChange={setTab}
      />
      {Object.keys(errors).length > 0 && <ErrorNote>{Object.keys(errors).length} {t("vf.fieldErrors")}</ErrorNote>}
      {serverError && <ErrorNote>{serverError}</ErrorNote>}

      {tab === "identity" && (
        <Card title={t("vr.identity")}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label={t("v.fullName")} required error={err("fullName")}>
              <Input value={form.fullName} onChange={(e) => set("fullName", e.target.value)} maxLength={120} dir="auto" />
            </Field>
            <Field label={t("v.fatherName")}>
              <Input value={form.fatherName} onChange={(e) => set("fatherName", e.target.value)} maxLength={120} dir="auto" />
            </Field>
            <Field label={t("c.gender")} required error={err("gender")}>
              <Select value={form.gender} onChange={(e) => set("gender", e.target.value)}>
                {GENDERS.map((g) => <option key={g} value={g}>{gLabel(g)}</option>)}
              </Select>
            </Field>
            <Field label={t("v.cnic")} required error={err("cnic")} hint={t("vf.cnicHint")}>
              <Input value={formatCnic(form.cnic)} onChange={(e) => set("cnic", cleanCnic(e.target.value))} placeholder="00000-0000000-0" inputMode="numeric" className="font-mono" dir="ltr" />
            </Field>
            <Field label={t("v.cnicIssue")} error={err("cnicIssueDate")}>
              <Input type="date" value={form.cnicIssueDate} onChange={(e) => set("cnicIssueDate", e.target.value)} />
            </Field>
            <Field label={t("v.cnicExpiry")} error={err("cnicExpiryDate")}>
              <Input type="date" value={form.cnicExpiryDate} onChange={(e) => set("cnicExpiryDate", e.target.value)} />
            </Field>
            <Field label={t("v.dob")} required error={err("dob")}>
              <Input type="date" value={form.dob} onChange={(e) => set("dob", e.target.value)} />
            </Field>
            <Field label={t("v.ntn")} error={err("ntn")} hint={t("vf.ntnHint")}>
              <Input value={form.ntn} onChange={(e) => set("ntn", e.target.value)} maxLength={20} className="font-mono" dir="ltr" />
            </Field>
            <div className="rounded-xl bg-brand-50 p-3 text-xs text-brand-800">
              <div className="mb-1 font-bold uppercase tracking-wide text-brand-600">{t("vf.insights")}</div>
              <div>{t("c.age")}: <b>{age !== null ? `${age} ${t("vf.years")}` : "—"}</b> {age !== null && (age >= 18 ? <Badge tone="green">{t("vf.eligible")}</Badge> : <Badge tone="red">{t("vf.under18")}</Badge>)}</div>
              <div className="mt-1">{t("vf.locality")}: <b>{cnicDigits.length >= 1 ? provinceFromCnic(cnicDigits) : "—"}</b></div>
              <div className="mt-1">
                {t("vf.genderDigit")}: <b>{cnicGender ? gLabel(cnicGender) : "—"}</b>{" "}
                {cnicGender && cnicGender !== form.gender && form.gender !== "Other" && <Badge tone="amber">{t("vf.differs")}</Badge>}
              </div>
            </div>
          </div>
        </Card>
      )}

      {tab === "biometrics" && (
        <Card title={t("vf.tabBiometrics")}>
          <p className="mb-4 text-xs text-slate-500">{t("vf.bioNote")}</p>
          <div className="flex flex-wrap gap-8">
            <div>
              <PhotoCapture label={t("v.photo")} kind="photo" value={form.photo} onChange={(v) => set("photo", v)} />
              {err("photo") && <p className="mt-1 text-[11px] text-rose-600">{err("photo")}</p>}
            </div>
            <div>
              <PhotoCapture label={t("v.face")} kind="face" value={form.faceImage} onChange={(v) => set("faceImage", v)} />
              {err("faceImage") && <p className="mt-1 text-[11px] text-rose-600">{err("faceImage")}</p>}
            </div>
            <div>
              <PhotoCapture label={t("v.thumb")} kind="thumb" value={form.thumbImage} onChange={(v) => set("thumbImage", v)} />
              {err("thumbImage") && <p className="mt-1 text-[11px] text-rose-600">{err("thumbImage")}</p>}
            </div>
          </div>
        </Card>
      )}

      {tab === "address" && (
        <Card title={t("vr.contactAddress")}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label={t("v.mobileNo")} error={err("mobile")} hint={t("vf.mobileHint")}>
              <Input value={form.mobile} onChange={(e) => set("mobile", e.target.value)} inputMode="tel" maxLength={20} className="font-mono" dir="ltr" />
            </Field>
            <Field label={t("v.street")} error={err("streetNo")}>
              <Input value={form.streetNo} onChange={(e) => set("streetNo", e.target.value)} maxLength={30} />
            </Field>
            <Field label={t("v.house")} error={err("houseNo")}>
              <Input value={form.houseNo} onChange={(e) => set("houseNo", e.target.value)} maxLength={30} />
            </Field>
            <div className="hidden lg:block" />
            <Field label={t("v.permAddress")} className="sm:col-span-2">
              <Textarea value={form.permanentAddress} onChange={(e) => set("permanentAddress", e.target.value)} maxLength={500} dir="auto" />
            </Field>
            <Field label={t("v.currAddress")} className="sm:col-span-2">
              <Textarea value={form.currentAddress} onChange={(e) => set("currentAddress", e.target.value)} maxLength={500} dir="auto" />
              <Button type="button" variant="ghost" size="sm" className="mt-1" onClick={() => set("currentAddress", form.permanentAddress)}>
                {t("vf.sameAsPerm")}
              </Button>
            </Field>
          </div>
        </Card>
      )}

      {tab === "electoral" && (
        <Card title={t("vr.electoral")}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label={t("c.constituency")} required error={err("constituencyId")}>
              <Select value={form.constituencyId} onChange={(e) => set("constituencyId", e.target.value)}>
                <option value="">{t("c.select")}</option>
                {constituencies.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
              </Select>
            </Field>
            <Field label={t("v.memberSince")} error={err("memberSince")}>
              <Input type="date" value={form.memberSince} onChange={(e) => set("memberSince", e.target.value)} />
            </Field>
            <Field label={t("c.status")} error={err("status")}>
              <Select value={form.status} onChange={(e) => set("status", e.target.value)}>
                <option value="Active">{t("c.active")}</option>
                <option value="Deceased">{t("c.deceased")}</option>
              </Select>
            </Field>
            {form.status === "Deceased" && (
              <Field label={t("v.dateOfDeath")} required error={err("deceasedDate")}>
                <Input type="date" value={form.deceasedDate} onChange={(e) => set("deceasedDate", e.target.value)} />
              </Field>
            )}
          </div>
          <p className="mt-3 text-xs text-slate-400">{t("vr.transferHint")}</p>
        </Card>
      )}

      {tab === "personal" && (
        <Card title={t("vr.personalOverseas")}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label={t("v.education")} error={err("education")}>
              <Select value={form.education} onChange={(e) => set("education", e.target.value)}>
                <option value="">{t("c.notRecorded")}</option>
                {EDUCATIONS.map((x) => <option key={x} value={x}>{tOpt(lang, `edu.${x.toLowerCase()}`, x)}</option>)}
              </Select>
            </Field>
            <Field label={t("v.occupation")} error={err("occupation")}>
              <Select value={form.occupation} onChange={(e) => set("occupation", e.target.value)}>
                <option value="">{t("c.notRecorded")}</option>
                {OCCUPATIONS.map((x) => <option key={x} value={x}>{tOpt(lang, `occ.${x.toLowerCase()}`, x)}</option>)}
              </Select>
            </Field>
            <Field label={t("v.business")}>
              <Input value={form.businessName} onChange={(e) => set("businessName", e.target.value)} maxLength={120} dir="auto" />
            </Field>
          </div>
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4">
              <Toggle checked={form.disability} onChange={(v) => set("disability", v)} label={t("v.disability")} />
              {form.disability && (
                <div className="mt-3 grid gap-3">
                  <Field label={t("v.disabilityType")} required error={err("disabilityType")}>
                    <Select value={form.disabilityType} onChange={(e) => set("disabilityType", e.target.value)}>
                      <option value="">{t("c.select")}</option>
                      {DISABILITY_TYPES.map((x) => <option key={x} value={x}>{tOpt(lang, `dis.${x.toLowerCase()}`, x)}</option>)}
                    </Select>
                  </Field>
                  <Field label={t("v.disabilityDetails")}>
                    <Textarea value={form.disabilityDetails} onChange={(e) => set("disabilityDetails", e.target.value)} dir="auto" maxLength={500} placeholder={t("vf.detailsPh")} />
                  </Field>
                </div>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <Toggle checked={form.abroad} onChange={(v) => set("abroad", v)} label={t("v.abroadToggle")} />
              {form.abroad && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Field label={t("v.country")} required error={err("country")}>
                    <Select value={form.country} onChange={(e) => set("country", e.target.value)}>
                      <option value="">{t("c.select")}</option>
                      {COUNTRIES.map((x) => <option key={x} value={x}>{x}</option>)}
                    </Select>
                  </Field>
                  <Field label={t("v.city")} required>
                    <Input value={form.city} onChange={(e) => set("city", e.target.value)} maxLength={60} dir="auto" />
                  </Field>
                </div>
              )}
            </div>
          </div>
          <Field label={t("c.notes")} className="mt-4">
            <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} dir="auto" maxLength={2000} />
          </Field>
        </Card>
      )}

      {tab === "family" && (
        <Card
          title={t("vr.familyMembers")}
          actions={<Button type="button" variant="secondary" size="sm" onClick={() => set("family", [...form.family, { name: "", cnic: "", relation: "Other", gender: "", isVoter: false }])}><Plus className="h-3.5 w-3.5" /> {t("vf.addMember")}</Button>}
        >
          {err("family") && <ErrorNote>{err("family")}</ErrorNote>}
          <p className="mb-3 text-xs text-slate-400">{t("vf.autoLinkNote")}</p>
          {form.family.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">{t("vf.noFamilyYet")}</p>
          ) : (
            <div className="space-y-2">
              {form.family.map((m, i) => (
                <div key={i} className="grid grid-cols-2 items-end gap-2 rounded-lg border border-slate-200 p-2.5 lg:grid-cols-[1.4fr_1.2fr_0.9fr_0.8fr_auto_auto]">
                  <Field label={t("c.name")}><Input value={m.name} dir="auto" onChange={(e) => set("family", form.family.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} maxLength={120} /></Field>
                  <Field label={t("v.cnic")}><Input value={formatCnic(m.cnic)} className="font-mono" dir="ltr" onChange={(e) => set("family", form.family.map((x, j) => (j === i ? { ...x, cnic: cleanCnic(e.target.value) } : x)))} inputMode="numeric" /></Field>
                  <Field label={t("v.relation")}>
                    <Select value={m.relation} onChange={(e) => set("family", form.family.map((x, j) => (j === i ? { ...x, relation: e.target.value } : x)))}>
                      {RELATIONS.map((r) => <option key={r} value={r}>{tOpt(lang, `rel.${r.toLowerCase()}`, r)}</option>)}
                    </Select>
                  </Field>
                  <Field label={t("c.gender")}>
                    <Select value={m.gender} onChange={(e) => set("family", form.family.map((x, j) => (j === i ? { ...x, gender: e.target.value } : x)))}>
                      <option value="">—</option>
                      {GENDERS.map((g) => <option key={g} value={g}>{gLabel(g)}</option>)}
                    </Select>
                  </Field>
                  <label className="flex items-center gap-1.5 pb-2 text-xs font-medium text-slate-600">
                    <input type="checkbox" checked={m.isVoter} onChange={(e) => set("family", form.family.map((x, j) => (j === i ? { ...x, isVoter: e.target.checked } : x)))} className="h-4 w-4 accent-brand-700" />
                    {t("v.voter")}
                  </label>
                  <Button type="button" variant="ghost" size="sm" onClick={() => set("family", form.family.filter((_, j) => j !== i))} aria-label={t("c.remove")}>
                    <Trash2 className="h-4 w-4 text-rose-500" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <div className="sticky bottom-0 flex items-center justify-end gap-2 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur">
        <Button variant="secondary" onClick={() => router.back()}>{t("c.cancel")}</Button>
        <Button onClick={submit} loading={saving}>
          <Save className="h-4 w-4" /> {mode === "create" ? t("vr.register") : t("c.saveChanges")}
        </Button>
      </div>
    </div>
  );
}

/* ── Profile action bar (view page) ────────────────────────────────────── */

export function ProfileActions({ detail, constituencies }: { detail: VoterDetail; constituencies: Constituency[] }) {
  const router = useRouter();
  const { t } = useI18n();
  const v = detail.voter;
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [verifyResult, setVerifyResult] = useState<NadraResult | null>(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [deceasedOpen, setDeceasedOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [transfer, setTransfer] = useState({ toConstituencyId: "", transferDate: todayIso(), reason: "" });
  const [deceasedDate, setDeceasedDate] = useState(todayIso());

  const others = useMemo(() => constituencies.filter((c) => c.id !== v.constituencyId), [constituencies, v.constituencyId]);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setError("");
    try {
      await fn();
    } catch {
      setError(t("c.networkError"));
    } finally {
      setBusy("");
    }
  };

  const verify = () =>
    run("verify", async () => {
      const res = await fetch(`/api/voters/${v.id}/verify`, { method: "POST" });
      const data = await res.json();
      if (!data.ok) return setError(data.error ?? "Verification failed.");
      setVerifyResult(data.result);
      router.refresh();
    });

  const submitTransfer = () =>
    run("transfer", async () => {
      const res = await fetch("/api/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voterId: v.id, toConstituencyId: Number(transfer.toConstituencyId), transferDate: transfer.transferDate, reason: transfer.reason }),
      });
      const data = await res.json();
      if (!data.ok) return setError(data.error ?? "Transfer request failed.");
      setTransferOpen(false);
      router.refresh();
    });

  const changeStatus = (status: "Active" | "Deceased") =>
    run("status", async () => {
      const res = await fetch(`/api/voters/${v.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, deceasedDate: status === "Deceased" ? deceasedDate : undefined }),
      });
      const data = await res.json();
      if (!data.ok) return setError(data.error ?? "Status change failed.");
      setDeceasedOpen(false);
      router.refresh();
    });

  const remove = () =>
    run("delete", async () => {
      const res = await fetch(`/api/voters/${v.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!data.ok) return setError(data.error ?? t("c.deleteFailed"));
      router.push("/voters");
      router.refresh();
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Can menu="voters" flag="edit">
          <Link href={`/voters/${v.id}/edit`}><Button variant="secondary" size="sm"><Pencil className="h-3.5 w-3.5" /> {t("c.edit")}</Button></Link>
        </Can>
        <Can menu="verification" flag="edit">
          <Button variant="secondary" size="sm" onClick={verify} loading={busy === "verify"}><ShieldCheck className="h-3.5 w-3.5" /> {t("vr.verifyNadra")}</Button>
        </Can>
        <Can menu="transfers" flag="add">
          {v.status === "Active" && (
            <Button variant="secondary" size="sm" onClick={() => setTransferOpen(true)}><ArrowLeftRight className="h-3.5 w-3.5" /> {t("vr.transferVote")}</Button>
          )}
        </Can>
        <Can menu="voters" flag="edit">
          {v.status === "Active" ? (
            <Button variant="secondary" size="sm" onClick={() => setDeceasedOpen(true)}><Skull className="h-3.5 w-3.5" /> {t("vr.markDeceased")}</Button>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => changeStatus("Active")} loading={busy === "status"}><RotateCcw className="h-3.5 w-3.5" /> {t("vr.reactivate")}</Button>
          )}
        </Can>
        <Can menu="voters" flag="print">
          <Button variant="gold" size="sm" onClick={() => window.open(`/api/reports/profile?id=${v.id}&format=pdf`, "_blank")}><Printer className="h-3.5 w-3.5" /> {t("vr.printProfile")}</Button>
        </Can>
        <Can menu="voters" flag="export">
          <Button variant="secondary" size="sm" onClick={() => { window.location.href = `/api/reports/profile?id=${v.id}&format=xlsx`; }}><FileSpreadsheet className="h-3.5 w-3.5" /> {t("c.excel")}</Button>
        </Can>
        <Can menu="voters" flag="export">
          <Button variant="secondary" size="sm" onClick={() => { window.location.href = `/api/reports/profile?id=${v.id}&format=csv`; }}><FileSpreadsheet className="h-3.5 w-3.5" /> {t("c.csv")}</Button>
        </Can>
        <Can menu="voters" flag="delete">
          <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}><Trash2 className="h-3.5 w-3.5" /> {t("c.delete")}</Button>
        </Can>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}

      <Modal open={Boolean(verifyResult)} onClose={() => setVerifyResult(null)} title={t("vr.verifResult")}>
        {verifyResult && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={verifyResult.status === "Mismatch" ? "red" : "green"}>{verifyResult.status}</Badge>
              <Badge tone={verifyResult.mode === "live" ? "blue" : "slate"}>{verifyResult.mode === "live" ? t("vr.liveNadra") : t("vr.offlineValid")}</Badge>
              <span className="text-xs text-slate-400">{t("vr.ref")}: {verifyResult.reference}</span>
            </div>
            <ul className="space-y-1.5">
              {verifyResult.checks.map((c, i) => (
                <li key={i} className="flex items-start gap-2 text-sm">
                  {c.pass ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />}
                  <span><b>{c.label}</b> — <span className="text-slate-500">{c.note}</span></span>
                </li>
              ))}
            </ul>
            {verifyResult.mode === "offline" && <p className="text-[11px] text-slate-400">{t("vr.offlineHint")}</p>}
          </div>
        )}
      </Modal>

      <Modal open={transferOpen} onClose={() => setTransferOpen(false)} title={`${t("vr.transferTitle")} — ${v.fullName}`}>
        <div className="grid gap-3">
          <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
            {t("c.from")}: <b>{v.constituencyCode} — {v.constituencyName}</b>
          </div>
          <Field label={t("vr.toConst")} required>
            <Select value={transfer.toConstituencyId} onChange={(e) => setTransfer({ ...transfer, toConstituencyId: e.target.value })}>
              <option value="">{t("c.select")}</option>
              {others.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
            </Select>
          </Field>
          <Field label={t("v.transferDate")}><Input type="date" value={transfer.transferDate} onChange={(e) => setTransfer({ ...transfer, transferDate: e.target.value })} /></Field>
          <Field label={t("c.reason")}><Textarea value={transfer.reason} onChange={(e) => setTransfer({ ...transfer, reason: e.target.value })} maxLength={500} dir="auto" /></Field>
          <p className="text-[11px] text-slate-400">{t("vr.transferNote")}</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTransferOpen(false)}>{t("c.cancel")}</Button>
            <Button onClick={submitTransfer} loading={busy === "transfer"} disabled={!transfer.toConstituencyId}>{t("vr.createRequest")}</Button>
          </div>
        </div>
      </Modal>

      <Modal open={deceasedOpen} onClose={() => setDeceasedOpen(false)} title={t("vr.deceasedTitle")}>
        <p className="text-sm text-slate-600">{t("vr.deceasedMsg")}</p>
        <Field label={t("v.dateOfDeath")} required className="mt-3">
          <Input type="date" value={deceasedDate} onChange={(e) => setDeceasedDate(e.target.value)} />
        </Field>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeceasedOpen(false)}>{t("c.cancel")}</Button>
          <Button variant="danger" onClick={() => changeStatus("Deceased")} loading={busy === "status"}>{t("vr.confirmDeceased")}</Button>
        </div>
      </Modal>

      <Confirm
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={remove}
        loading={busy === "delete"}
        title={t("vr.deleteTitle")}
        message={<><b>{v.fullName}</b> ({v.voterNo}) — {t("vr.deleteMsg")} {t("vr.deleteMsgFull")}</>}
      />
    </div>
  );
}
