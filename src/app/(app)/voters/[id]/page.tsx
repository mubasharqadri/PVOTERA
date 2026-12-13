import Link from "next/link";
import { notFound } from "next/navigation";
import { UserRound, Plane, Accessibility, ScanFace, Fingerprint } from "lucide-react";
import { db } from "@/db";
import { constituencies } from "@/db/schema";
import { pageGuard } from "@/lib/auth";
import { getVoterDetail } from "@/lib/voters";
import { getLang } from "@/lib/lang";
import { t, tOpt, tValue } from "@/lib/i18n";
import { formatCnic, fmtDate, fmtDateTime, ageFromDob } from "@/lib/cnic";
import { Card, Badge, PageHeader, Th, Td } from "@/components/ui";
import { ProfileActions } from "@/components/VoterForm";

export const dynamic = "force-dynamic";

function Info({ label, value, dir }: { label: string; value: string; dir?: "auto" }) {
  return (
    <div className="flex gap-2 py-1 text-sm">
      <span className="w-40 shrink-0 text-xs font-bold uppercase tracking-wide text-slate-400">{label}</span>
      <span className="text-slate-800" dir={dir}>{value || "—"}</span>
    </div>
  );
}

const NADRA_KEYS: Record<string, string> = {
  Unverified: "v.unverified", "Format Verified": "v.formatVerified", Verified: "v.verified", Mismatch: "v.mismatch",
};

export default async function VoterProfilePage({ params }: { params: Promise<{ id: string }> }) {
  await pageGuard("voters");
  const lang = await getLang();
  const { id: raw } = await params;
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const detail = await getVoterDetail(id);
  if (!detail) notFound();
  const consts = await db.select().from(constituencies).orderBy(constituencies.code);
  const v = detail.voter;
  const age = ageFromDob(v.dob);
  const gv = (x: string) => tValue(lang, "c", x);
  const nLabel = (s: string) => tOpt(lang, NADRA_KEYS[s] ?? "", s);

  return (
    <div>
      <PageHeader
        title={v.fullName}
        subtitle={<span className="font-mono">{v.voterNo} · {formatCnic(v.cnic)} · {v.constituencyCode} — {v.constituencyName}</span>}
        actions={<Link href="/voters" className="text-sm font-semibold text-brand-700 hover:underline">{t(lang, "c.backToRegistry")}</Link>}
      />

      <div className="grid gap-4 xl:grid-cols-[300px_1fr]">
        <div className="space-y-4">
          <Card>
            <div className="flex flex-col items-center">
              {v.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={v.photo} alt={v.fullName} className="h-44 w-36 rounded-xl object-cover ring-1 ring-slate-200" />
              ) : (
                <span className="flex h-44 w-36 items-center justify-center rounded-xl bg-brand-50 text-brand-300"><UserRound className="h-16 w-16" /></span>
              )}
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {v.status === "Deceased" ? <Badge tone="red">{t(lang, "c.deceased")} {fmtDate(v.deceasedDate)}</Badge> : <Badge tone="green">{t(lang, "c.active")}</Badge>}
                <Badge tone={v.nadraStatus === "Verified" ? "green" : v.nadraStatus === "Format Verified" ? "blue" : v.nadraStatus === "Mismatch" ? "red" : "slate"}>{t(lang, "v.nadraStatus")}: {nLabel(v.nadraStatus)}</Badge>
                {v.abroad && <Badge tone="blue"><Plane className="h-3 w-3" /> {v.country} · {v.city}</Badge>}
                {v.disability && <Badge tone="gold"><Accessibility className="h-3 w-3" /> {tValue(lang, "dis", v.disabilityType)}</Badge>}
                {v.faceEnrolledAt && <Badge tone="green"><ScanFace className="h-3 w-3" /> {t(lang, "v.faceEnr")}</Badge>}
                {v.thumbEnrolledAt && <Badge tone="green"><Fingerprint className="h-3 w-3" /> {t(lang, "v.thumbEnr")}</Badge>}
              </div>
            </div>
          </Card>
          <Card title={t(lang, "c.actions")}>
            <ProfileActions detail={detail} constituencies={consts} />
          </Card>
          {(v.faceImage || v.thumbImage) && (
            <Card title={t(lang, "vr.biometricRefs")}>
              <div className="flex gap-3">
                {v.faceImage && (
                  <div className="text-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={v.faceImage} alt={t(lang, "v.face")} className="h-24 w-24 rounded-lg object-cover ring-1 ring-slate-200" />
                    <span className="mt-1 block text-[10px] text-slate-400">{t(lang, "v.faceEnr")} · {fmtDateTime(v.faceEnrolledAt)}</span>
                  </div>
                )}
                {v.thumbImage && (
                  <div className="text-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={v.thumbImage} alt={t(lang, "v.thumb")} className="h-24 w-24 rounded-lg object-cover ring-1 ring-slate-200" />
                    <span className="mt-1 block text-[10px] text-slate-400">{t(lang, "v.thumbEnr")} · {fmtDateTime(v.thumbEnrolledAt)}</span>
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title={t(lang, "vr.identity")}>
              <Info label={t(lang, "v.fatherShort")} value={v.fatherName} dir="auto" />
              <Info label={t(lang, "c.gender")} value={gv(v.gender)} />
              <Info label={t(lang, "v.cnic")} value={formatCnic(v.cnic)} />
              <Info label={t(lang, "v.cnicIssue")} value={fmtDate(v.cnicIssueDate)} />
              <Info label={t(lang, "v.cnicExpiry")} value={fmtDate(v.cnicExpiryDate)} />
              <Info label={t(lang, "v.ntnShort")} value={v.ntn} />
              <Info label={t(lang, "v.dob")} value={fmtDate(v.dob)} />
              <Info label={t(lang, "c.age")} value={age !== null ? `${age} ${t(lang, "vf.years")}` : "—"} />
              <Info label={t(lang, "v.nadraRef")} value={v.nadraRef} />
              <Info label={t(lang, "v.verifiedAt")} value={v.nadraVerifiedAt ? fmtDateTime(v.nadraVerifiedAt) : "—"} />
            </Card>
            <Card title={t(lang, "vr.contactAddress")}>
              <Info label={t(lang, "c.mobile")} value={v.mobile} />
              <Info label={t(lang, "v.street")} value={v.streetNo} />
              <Info label={t(lang, "v.house")} value={v.houseNo} />
              <Info label={t(lang, "v.permAddress")} value={v.permanentAddress} dir="auto" />
              <Info label={t(lang, "v.currAddress")} value={v.currentAddress} dir="auto" />
            </Card>
            <Card title={t(lang, "vr.electoral")}>
              <Info label={t(lang, "c.constituency")} value={`${v.constituencyCode} — ${v.constituencyName}`} />
              <Info label={t(lang, "v.memberSince")} value={fmtDate(v.memberSince)} />
              <Info label={t(lang, "c.status")} value={gv(v.status)} />
              {v.status === "Deceased" && <Info label={t(lang, "v.dateOfDeath")} value={fmtDate(v.deceasedDate)} />}
              <Info label={t(lang, "m.transfers")} value={String(detail.transfers.length)} />
            </Card>
            <Card title={t(lang, "vr.personalOverseas")}>
              <Info label={t(lang, "v.education")} value={tValue(lang, "edu", v.education)} />
              <Info label={t(lang, "v.occupation")} value={tValue(lang, "occ", v.occupation)} />
              <Info label={t(lang, "v.business")} value={v.businessName} dir="auto" />
              <Info label={t(lang, "v.disability")} value={v.disability ? `${t(lang, "c.yes")} — ${tValue(lang, "dis", v.disabilityType)}` : t(lang, "c.no")} />
              {v.disability && <Info label={t(lang, "v.disDetails")} value={v.disabilityDetails} dir="auto" />}
              <Info label={t(lang, "v.abroad")} value={v.abroad ? t(lang, "c.yes") : t(lang, "v.inPakistan")} />
              {v.abroad && <Info label={`${t(lang, "v.country")} / ${t(lang, "v.city")}`} value={`${v.country} · ${v.city}`} />}
              <Info label={t(lang, "c.notes")} value={v.notes} dir="auto" />
            </Card>
          </div>

          <Card title={`${t(lang, "vr.familyMembers")} (${detail.family.length})`} pad={false}>
            {detail.family.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-400">{t(lang, "vr.noFamily")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50"><tr><Th>{t(lang, "c.name")}</Th><Th>{t(lang, "v.cnic")}</Th><Th>{t(lang, "v.relation")}</Th><Th>{t(lang, "c.gender")}</Th><Th>{t(lang, "v.isVoter")}</Th><Th>{t(lang, "v.linkedRecord")}</Th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {detail.family.map((m) => (
                      <tr key={m.id}>
                        <Td className="font-semibold" dir="auto">{m.name}</Td>
                        <Td className="font-mono text-xs">{m.cnic ? formatCnic(m.cnic) : "—"}</Td>
                        <Td>{tValue(lang, "rel", m.relation)}</Td>
                        <Td>{m.gender ? gv(m.gender) : "—"}</Td>
                        <Td>{m.isVoter ? <Badge tone="green">{t(lang, "v.voter")}</Badge> : <Badge tone="slate">{t(lang, "v.nonVoter")}</Badge>}</Td>
                        <Td>{m.linkedVoterId ? <Link className="font-mono text-xs text-brand-700 hover:underline" href={`/voters/${m.linkedVoterId}`}>{m.linkedVoterNo}</Link> : "—"}</Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card title={`${t(lang, "vr.transferHistory")} (${detail.transfers.length})`} pad={false}>
            {detail.transfers.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-400">{t(lang, "vr.noTransfers")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50"><tr><Th>{t(lang, "c.reference")}</Th><Th>{t(lang, "c.date")}</Th><Th>{t(lang, "c.from")} → {t(lang, "c.to")}</Th><Th>{t(lang, "c.status")}</Th><Th>{t(lang, "c.decidedBy")}</Th><Th>{t(lang, "c.reason")}</Th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {detail.transfers.map((tr) => (
                      <tr key={tr.id}>
                        <Td className="font-mono text-xs">{tr.referenceNo}</Td>
                        <Td>{fmtDate(tr.transferDate)}</Td>
                        <Td className="font-semibold">{tr.fromCode} → {tr.toCode}</Td>
                        <Td><Badge tone={tr.status === "Approved" ? "green" : tr.status === "Rejected" ? "red" : "amber"}>{gv(tr.status)}</Badge></Td>
                        <Td className="text-xs">{tr.decidedByName || "—"}{tr.decidedAt && <span className="block text-[10px] text-slate-400">{fmtDateTime(tr.decidedAt)}</span>}</Td>
                        <Td className="max-w-[240px] truncate text-xs">{tr.reason || "—"}</Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card title={t(lang, "vr.recordAudit")}>
            <ul className="space-y-1.5">
              {detail.audit.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <Badge tone={a.action === "DELETE" ? "red" : a.action === "CREATE" ? "green" : "slate"}>{a.action}</Badge>
                  <span className="font-semibold text-slate-600">{a.username}</span>
                  <span className="text-slate-400">{fmtDateTime(a.createdAt)}</span>
                </li>
              ))}
              {detail.audit.length === 0 && <li className="text-sm text-slate-400">{t(lang, "vr.noAudit")}</li>}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
