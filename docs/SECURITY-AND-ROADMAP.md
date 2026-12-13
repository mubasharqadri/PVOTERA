# Paradise VoteRoll — Security Model & Future Roadmap

**Version 1.1.0**

## 1. Security controls implemented

| Control | Implementation |
|---|---|
| Mandatory authentication | Next 16 `proxy.ts` verifies the session JWT on every route; only `/login`, the login API and `/api/health` are reachable without a session |
| Password storage | bcrypt (cost 10); policy ≥ 8 chars letter+digit; self-service change; admin reset |
| Sessions | HS256 JWT (jose), httpOnly SameSite=Lax cookie; 1–72 h configurable expiry; unique `AUTH_SECRET` per deployment |
| Granular RBAC | per-menu × 7 flags enforced server-side on every API call; **CSV export requires the same Export permission as Excel**; permissions re-read per request |
| Admin safety | immutable system Administrator; last-active-admin protection; no self-disable/delete/role-change |
| Audit trail | append-only; logins & failures, mutations with diffs, delete snapshots, **every report render with format + language + filters**, imports/exports, role & settings changes, IP capture |
| Input validation | shared validator for form + import (CNIC structure/uniqueness, dates, age, patterns, conditional fields, image limits); **Urdu import values normalized to canonical forms before validation** |
| Referential integrity | FKs + guarded deletes; approved transfers immutable |
| Injection safety | Drizzle parameterized queries; React escaping; **CSV formula-injection note below**; markdown limited to trusted shipped docs |
| Upload safety | .xlsx only, 5 MB cap, header auto-detection (EN/UR), dry-run before write |
| Secrets | server-side only; NADRA key never in the browser bundle |
| Language preference | `pv_lang` is a non-sensitive, non-httpOnly cookie (UI preference only — never used for authorization) |
| Dependency hygiene | maintained Excel stack; no high/critical runtime advisories; `scripts/check-deprecated.mjs` bans legacy APIs |
| Transport | deploy behind HTTPS; camera APIs require secure context |

### CSV formula-injection guidance
CSV exports contain registry data exactly as entered. If your operators open CSVs in Excel and
your threat model includes hostile free-text (e.g. a name beginning with `=`), configure Excel
to treat imported cells as text, or prefer the **Excel (.xlsx)** exports, which store every
cell as an explicit string type (no formula interpretation). This is documented rather than
silently mutating data, to preserve export fidelity for re-import.

### Recommended operational policy
1. Change the seeded admin password on day one; named accounts only.
2. Minimum permissions: operators typically need voters add/edit + reports print.
3. Review the audit report weekly (now filterable by language/format as well).
4. Nightly `pg_dump` + weekly in-app JSON backup; off-server, 30-day retention.
5. Strong unique `AUTH_SECRET`; rotate to invalidate all sessions if compromised.

## 2. Known limitations (honest by design)

- **Offline NADRA mode** validates structure, not the live registry; results are labelled
  “Format Verified”. Live mode requires your organization's Verisys credentials.
- **Biometric references** are captured images for identity confirmation; certified 1:1
  matcher SDK integration is on the roadmap.
- **Urdu PDF typography**: Naskh (clear, official-document style) at regular weight for
  headings; a Nastaliq display font and bold Urdu weights are planned. Complex mixed
  bidi edge cases (nested LTR/RTL punctuation) follow pdfkit's Unicode bidi implementation.
- System/validation error messages from the API are English; all navigation, forms, reports
  and printing metadata are fully bilingual.

## 3. Future roadmap (professional extensions)

| Phase | Feature | Value |
|---|---|---|
| 1.2 | Noto Nastaliq Urdu display font for report titles + bold Urdu weights | Traditional print aesthetics |
| 1.2 | SMS/OTP notifications (transfer approvals, CNIC expiry reminders) | Field coordination |
| 1.2 | TOTP two-factor authentication for admin roles | Account hardening |
| 1.3 | Certified fingerprint/face matcher SDK (1:1 at polling) | True biometric recognition |
| 1.3 | GIS constituency mapping & address geocoding | Boundary validation |
| 1.3 | Household/family card printing & QR-coded voter slips (bilingual) | Polling-day operations |
| 1.4 | ECP roll exchange formats & scheduled reconciliation | Regulatory compliance |
| 1.4 | Offline-first field data-collection mobile app (Urdu-first) | Door-to-door enrollment |
| 1.4 | Localized API validation messages + per-user language persistence in DB | Full end-to-end i18n |
| 2.0 | SSO/OIDC, row-level constituency scoping, read replicas & HA | Enterprise scale |

## 4. Compliance notes

- Personal data (CNIC, biometrics, addresses) is sensitive: restrict roles, enforce HTTPS,
  encrypt backups at rest.
- The audit trail is append-only in the application; protect the database with least-privilege
  accounts and network isolation.
- Delete operations preserve snapshots for accountability; align audit retention with your
  legal obligations before purging.
- Bilingual records must be stored as entered (Unicode); never transliterate official identity
  data — the system follows this rule strictly.
