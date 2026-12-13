# Paradise VoteRoll — Technical Documentation

**Version 1.1.0 · Bilingual (English / Urdu) · Screen / PDF / CSV / Excel reporting**

## 1. Architecture overview

```
Browser (React 19 client components, EN/UR + RTL)
   │  fetch (JSON / multipart) · pv_session + pv_lang cookies
   ▼
Next.js 16 App Router (Node runtime)
   ├─ src/proxy.ts         → session gate for EVERY route (current convention; replaces deprecated middleware)
   ├─ Server Components    → pageGuard(menu) + getLang() (cookie → org default)
   ├─ Route Handlers /api  → apiAuth(menu, flag) + validation + audit (format & language recorded)
   └─ Report Engine        → one bilingual definition → Screen JSON / pdfkit PDF / XLSX / CSV
   ▼
PostgreSQL via Drizzle ORM (pg pool)
```

**Defense in depth:** proxy (valid JWT) → page guard (menu View) → API guard (specific flag).
UI hiding is cosmetic; the server never trusts it.

## 2. Technology stack (all current, no deprecated routines)

| Layer | Choice | Notes |
|---|---|---|
| Framework | Next.js 16.4 (App Router, Turbopack) | `proxy.ts` — **not** deprecated `middleware.ts` |
| UI | React 19, Tailwind CSS v4 (logical properties for RTL) | No legacy React APIs |
| ORM | Drizzle 0.45 + pg 8 | `drizzle-kit push` |
| Auth | jose (HS256) + bcryptjs 3 | httpOnly SameSite=Lax cookie |
| PDF | pdfkit + bundled **Noto Naskh Arabic** TTF | Arabic shaping + **bidirectional reordering verified empirically**; Latin via Helvetica |
| Excel | write-excel-file / read-excel-file | Maintained stack; `rightToLeft` sheets for Urdu |
| CSV | built-in RFC-4180 writer | UTF-8 BOM for Excel Urdu compatibility |
| Docs | marked | Trusted shipped markdown only |
| Icons | lucide-react | Tree-shaken SVG |

Policy gate: `node scripts/check-deprecated.mjs` fails on any banned legacy API/convention.

## 3. Internationalization (i18n) architecture

- **`src/lib/i18n.ts`** — pure bilingual dictionary (`key: [en, ur]`, ~380 keys) with
  `t(lang, key, params)`, `tOpt`, `tValue` (translates stored data values such as
  Male→مرد, Spouse→شریکِ حیات, Physical→جسمانی). Safe for client and server.
- **`src/lib/lang.ts` / `lang-cookie.ts`** — `getLang()`: `pv_lang` cookie → Settings
  `defaultLanguage` → `en`. Cookie name lives in a pure module so client bundles never import
  server code.
- **`src/components/lang.tsx`** — `LangProvider` + `useI18n()`; the switcher writes the cookie
  (1 year), sets `<html lang dir>`, and `router.refresh()` re-renders server components.
- **RTL** — `dir="rtl"` on `<html>`; layout uses Tailwind logical utilities
  (`start-*`, `end-*`, `ps-*`, `pe-*`, `ms-*`, `me-*`, `text-start/end`). CSS guards:
  letter-spacing forced to 0 for Arabic joining; `.font-mono` codes isolated LTR;
  date/number inputs kept LTR.
- **Fonts** — `public/fonts/NotoNaskhArabic.ttf` (variable, covers Urdu **and** Latin) served
  to browsers via `@font-face` and read from disk by pdfkit. One asset, both runtimes.
- **Canonical data** — form selects and APIs always store English canonical values
  (Male/Active/Spouse…); only labels are translated. Exports keep canonical values so files
  round-trip; imports accept **both** English and Urdu headers/values (normalized via the
  dictionary in `canon()`).

## 4. Directory map

```
src/
  proxy.ts                 # session gate (Next 16 convention)
  db/schema.ts             # 9 tables
  lib/
    i18n.ts                # bilingual dictionary + helpers (pure)
    lang.ts / lang-cookie.ts
    auth.ts, menus.ts (labelUr), role-utils.ts
    voters.ts, reports.ts (bilingual defs), report-pdf.ts (Urdu font + RTL),
    report-excel.ts (RTL sheets), report-csv.ts (BOM + RFC-4180),
    excel.ts (bilingual headers, Urdu import acceptance, CSV exports),
    nadra.ts, bootstrap.ts, audit.ts, settings.ts (defaultLanguage), cnic.ts, …
  components/              # lang.tsx provider, AppShell (switcher), all module clients via useI18n
  app/
    login/                 # bilingual public sign-in
    (app)/                 # authenticated shell + 15 pages (getLang on server pages)
    api/                   # 21 route handlers (reports accept format=json|pdf|xlsx|csv & lang=en|ur)
public/fonts/NotoNaskhArabic.ttf
docs/                      # this documentation set (served at /docs)
scripts/check-deprecated.mjs
```

## 5. Data model

Unchanged from 1.0 (9 tables): `users`, `roles`, `role_permissions` (7 flags per menu),
`constituencies`, `voters` (CNIC + issue/expiry, NADRA fields, NTN, DOB, street/house,
addresses, memberSince, status/deceasedDate, disability+type+details, abroad+country+city,
education/occupation/business, photo/face/thumb + timestamps), `family_members`
(auto-linked by CNIC), `vote_transfers` (approval workflow), `audit_logs` (JSONB diffs),
`app_settings` (+ **defaultLanguage**).

Integrity rules: unique CNIC/voterNo; conditional requirements (deceased date, abroad
country/city, disability type); age ≥ 18; CNIC province & gender-digit checks; one pending
transfer per voter; approved transfers immutable; guarded deletes; last-admin protection.

## 6. Authentication, RBAC & audit

- bcrypt(10) + HS256 JWT cookie; policy ≥ 8 chars letter+digit; failed logins audited.
- Permissions read per request; Roles matrix (menus × View/Add/Update/Delete/Print/Export/Import);
  system Administrator immutable; clone supported.
- Audit entries include operator, action, entity/id, JSON details, IP — and for report
  outputs: **format (json/pdf/xlsx/csv), language, orientation, filters, record count**.
  UPDATE = field diffs; DELETE = snapshot. Actions: LOGIN(_FAILED), LOGOUT, CREATE, UPDATE,
  DELETE, STATUS_CHANGE, VERIFY(_FAILED), BIOMETRIC_*, TRANSFER_*, IMPORT(_VALIDATE),
  EXPORT, PRINT, REPORT_VIEW, USER_*, ROLE_*, SETTINGS_UPDATE, PASSWORD_CHANGE, BACKUP, SYSTEM_SEED.

## 7. Report engine — four outputs, one definition

`src/lib/reports.ts` defines each report once with **bilingual title/description and column
labels** (dictionary keys). `buildReport(type, filters, user, orientation, lang)` returns a
payload with localized title, columns, subtitle, status/gender/relation values, and a
`labels` block (printedBy / printTime / page / of / totalRecords / truncated).

1. **Screen View** (`format=json`) — paginated A4 preview; RTL mirroring when `lang=ur`;
   footer “Page n of N” / «صفحہ n از N» per sheet.
2. **PDF** (`format=pdf`) — pdfkit `bufferPages` for true totals. Per-text font selection:
   any string containing Arabic-range characters renders with the registered Urdu font
   (pdfkit performs shaping + bidi — verified by glyph-order test); Latin uses Helvetica.
   RTL mode mirrors column order, alignment, header blocks and footer positions.
   Every page: org + title + filters + **Printed by / Print time (PKT)** at top;
   confidentiality + **Page n of N** + product at bottom.
3. **CSV** (`format=csv`) — `report-csv.ts`: UTF-8 **BOM**, RFC-4180 quoting, CRLF,
   header-row-first (machine-readable). Profile CSV = Section/Field/Value + family table.
4. **Excel** (`format=xlsx`) — styled workbook, frozen header, landscape/portrait page
   orientation, **rightToLeft sheet** in Urdu; metadata rows carry printed-by/time labels
   in the report language.

Permissions: `view` → Screen, `print` → PDF, `export` → **CSV and Excel**. Row cap 5,000 with
explicit truncation notice. Every render audited.

## 8. Excel / CSV data exchange

- **Exports**: voter list (32 columns) and transfers in **xlsx or csv**, headers in the
  requested language, **values canonical English** (round-trip safe). Template in EN or UR.
- **Import**: .xlsx ≤ 5 MB → header row auto-detection (first 12 rows; **English or Urdu
  headers**) → value normalization (`canon()` maps مرد→Male, فعال→Active, ہاں→true,
  Urdu education/occupation/disability labels → canonical) → shared validator (same as the
  form) → **dry-run preview** → commit (skip/update duplicates), per-row audit.

## 9. NADRA & biometrics

Live Verisys via `NADRA_API_URL`/`NADRA_API_KEY` (Bearer, 10 s timeout) → Verified/Mismatch;
otherwise labelled offline structural validation (structure, province code, gender parity,
age, validity span, expiry). Face/thumb capture via getUserMedia or upload; canvas-compressed
JPEG data URLs; enrollment timestamps; separate audited enroll/clear APIs.

## 10. Backup, restore & operations

- In-app JSON backup (`/api/backup`, gated, audited; excludes password hashes).
- `pg_dump -Fc` / `pg_restore --clean` for physical backup/restore.
- All DB pages `force-dynamic`; idempotent seeding; `/api/health` for orchestrators;
  report timestamps in **Asia/Karachi (PKT)**.
- Font asset is part of the repo — deployments must include `public/fonts/` (standard Next
  builds do).

## 11. Validation & quality gates

```bash
npx next typegen
npm exec tsc -- --noEmit
npm run build
node scripts/check-deprecated.mjs
```

Empirical RTL proof (development): rendering «اردو» with the Urdu font draws the alef glyph
**last** (correct visual RTL order), confirming pdfkit's bidirectional pipeline.
