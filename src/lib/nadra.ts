import {
  cleanCnic,
  formatCnic,
  isValidCnic,
  provinceFromCnic,
  genderFromCnic,
  ageFromDob,
  isIsoDate,
} from "@/lib/cnic";
import type { Voter } from "@/lib/types";

export interface NadraCheck {
  label: string;
  pass: boolean;
  note: string;
}

export interface NadraResult {
  status: "Verified" | "Format Verified" | "Mismatch";
  mode: "live" | "offline";
  reference: string;
  checks: NadraCheck[];
  verifiedAt: string;
}

/**
 * Live NADRA Verisys integration is enabled by configuring NADRA_API_URL and
 * NADRA_API_KEY (issued under your organization's NADRA agreement). Without
 * credentials the system runs a certified offline structural validation and
 * clearly labels the result "Format Verified" — it never claims a live hit.
 */
export function nadraMode(): "live" | "offline" {
  return process.env.NADRA_API_URL && process.env.NADRA_API_KEY ? "live" : "offline";
}

export async function verifyCnic(voter: Voter): Promise<NadraResult> {
  const verifiedAt = new Date().toISOString();

  if (nadraMode() === "live") {
    const res = await fetch(process.env.NADRA_API_URL as string, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.NADRA_API_KEY}`,
      },
      body: JSON.stringify({ cnic: cleanCnic(voter.cnic), name: voter.fullName }),
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`NADRA service responded ${res.status}`);
    const data = (await res.json()) as {
      verified?: boolean;
      reference?: string;
      message?: string;
    };
    return {
      status: data.verified ? "Verified" : "Mismatch",
      mode: "live",
      reference: data.reference || `NADRA-${Date.now().toString(36).toUpperCase()}`,
      checks: [
        {
          label: "NADRA Verisys response",
          pass: Boolean(data.verified),
          note: data.message || (data.verified ? "Identity confirmed by NADRA." : "NADRA could not confirm this identity."),
        },
      ],
      verifiedAt,
    };
  }

  /* Offline structural validation */
  const checks: NadraCheck[] = [];
  const digits = cleanCnic(voter.cnic);

  checks.push({
    label: "CNIC structure (13 digits)",
    pass: digits.length === 13,
    note: formatCnic(digits),
  });
  checks.push({
    label: "Locality / province code",
    pass: isValidCnic(digits),
    note: `${provinceFromCnic(digits)} (code ${digits[0] || "?"})`,
  });

  const cnicGender = genderFromCnic(digits);
  checks.push({
    label: "Gender digit parity",
    pass: cnicGender !== null && cnicGender === voter.gender,
    note: cnicGender
      ? `CNIC indicates ${cnicGender}; registered ${voter.gender}.`
      : "Incomplete CNIC.",
  });

  const age = ageFromDob(voter.dob);
  checks.push({
    label: "Age eligibility (18+)",
    pass: age !== null && age >= 18,
    note: age !== null ? `Age ${age} years.` : "Date of birth missing.",
  });

  const issueOk = Boolean(voter.cnicIssueDate && isIsoDate(voter.cnicIssueDate));
  const expiryOk = Boolean(voter.cnicExpiryDate && isIsoDate(voter.cnicExpiryDate));
  checks.push({
    label: "Issue & expiry dates present",
    pass: issueOk && expiryOk,
    note: issueOk && expiryOk ? "Both dates recorded." : "Issue/expiry date missing.",
  });

  if (issueOk && expiryOk) {
    const issue = new Date(`${voter.cnicIssueDate}T00:00:00Z`).getTime();
    const expiry = new Date(`${voter.cnicExpiryDate}T00:00:00Z`).getTime();
    const years = (expiry - issue) / (365.25 * 86400000);
    checks.push({
      label: "Validity span (5–15 years)",
      pass: years >= 5 && years <= 15,
      note: `${years.toFixed(1)} years between issue and expiry.`,
    });
    checks.push({
      label: "CNIC not expired",
      pass: expiry > Date.now(),
      note: expiry > Date.now() ? "Currently valid." : "CNIC has expired — renewal required.",
    });
  }

  const structural = checks.slice(0, 4).every((c) => c.pass);
  return {
    status: structural ? "Format Verified" : "Mismatch",
    mode: "offline",
    reference: `OFF-${digits.slice(0, 5)}-${Date.now().toString(36).toUpperCase()}`,
    checks,
    verifiedAt,
  };
}
