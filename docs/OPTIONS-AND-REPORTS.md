# Paradise VoteRoll — Options & Reports (User Manual)

**Version 1.1.0 — every developed option, for every user role · English / اردو**

## 1. Signing in

- The system **cannot be used without login**. Every page and API requires a session.
- First-run administrator: `admin / Admin@123` — change it immediately at **My Account**.
- Sessions expire automatically (default 8 hours; configurable 1–72 h in Settings).
- Failed sign-ins are recorded in the audit trail.
- The login page itself is bilingual — switch language before signing in.

## 2. Language — English / اردو (bilingual support)

- **Language switcher** (Languages icon, top bar and login page): one click toggles the entire
  interface between **English** and **اردو**. Your choice is remembered per browser (1 year).
- **Urdu = full right-to-left (RTL):** the side menu moves to the right, tables, forms, dialogs
  and reports mirror correctly. CNIC / voter numbers / mobile numbers stay left-to-right inside
  Urdu layout so codes never scramble.
- **Default Language** (Settings): the organization-wide fallback for browsers with no personal
  preference.
- **Reports have their own language switch** — print the Voter Roll in Urdu while working in an
  English interface (or vice-versa). Report titles, column headers, status values, “Printed by /
  Print time” labels and **“Page n of N” / «صفحہ n از N»** all follow the report language.
- **Urdu PDF is real Urdu**: the bundled Noto Naskh Arabic font renders correctly joined,
  right-to-left text — not images, not transliteration.
- **Excel in Urdu** opens right-to-left with Urdu headers; **CSV in Urdu** is UTF-8 with BOM so
  Excel shows Urdu correctly on double-click.
- **Import accepts Urdu**: column headers like «پورا نام», «جنس», «شناختی کارڈ» and values like
  «مرد / عورت», «فعال / وفات شدہ», «ہاں / نہیں» are understood and normalized automatically.
- Data you type (names, addresses, notes) is stored exactly as entered — Urdu or English — and
  displays with the correct direction everywhere.

## 3. Side menu bar

- **Collapse / expand** — panel-left button in the sidebar header (desktop); icons-only mode with tooltips; remembered.
- **Close** — on mobile/tablet the ✕ button (or tapping outside) closes the menu; ☰ reopens it.
- **Scroll up / down** — dedicated ▲ ▼ buttons in the sidebar footer; wheel/touch also works.
- Entries appear **only if your role has View permission** for that form or report.
- In Urdu mode the whole sidebar docks to the right and reads right-to-left.

## 4. Modules & options

### 4.1 Dashboard
Live totals (voters, deceased, overseas, disability), alerts (CNIC expired / expiring soon,
NADRA unverified, pending transfers), voters-by-constituency bars, gender composition,
biometric coverage, recent activity, quick actions — all labels bilingual.

### 4.2 Voter Registry (`Voters`)
- **List**: search (name / CNIC / mobile / voter no), filters (constituency, status, gender, NADRA status, in-Pakistan/abroad, disability), pagination.
- **View** profile: photo, all fields, family table, transfer history, record audit.
- **Add / Edit** — tabbed form (every label available in Urdu):
  - *Identity & CNIC*: full name, father name, gender, **CNIC (auto-formatted)**, **issue & expiry dates**, **NTN**, **DOB → live age & 18+ eligibility**, live CNIC insights (province, gender-digit parity).
  - *Photo & Biometrics*: **voter picture**, **face reference**, **thumb impression** — camera or upload.
  - *Address & Contact*: **Street #, House #**, **mobile**, **permanent & current address**.
  - *Electoral*: **constituency**, **member-from date**, Active/**Deceased (+date)**.
  - *Personal & Overseas*: **education**, occupation, **business name**, **معذوری** (type + Urdu/English details), **abroad → country + city**, notes.
  - *Family*: **CNIC family members** with auto-linking by CNIC.
- **Delete** — confirmed; snapshot preserved in the audit trail.
- **Profile actions**: Verify NADRA · **Transfer Vote** · Mark Deceased / Reactivate · **Print Profile (PDF)** · Profile **Excel** · Profile **CSV** · Edit · Delete.
- **Export Excel** and **Export CSV** of the current filtered list.

### 4.3 Vote Transfers
Request → **Pending** → authorized **Approve** (vote moves constituency automatically) or
**Reject**. Approved transfers are permanent history. Print register (PDF), **Excel** and **CSV**.

### 4.4 Constituencies
Master list with live voter counts; add/edit/delete (guarded while referenced).

### 4.5 NADRA Verification
Queue with expiry states and NADRA badges; **Verify** singly or **bulk-verify selected** with
progress; check-by-check result panel. Live Verisys when configured, labelled offline validation
otherwise.

### 4.6 Biometric Enrollment
Coverage stats, missing/complete filters, camera-or-upload enrollment, audited clearing.

### 4.7 Excel Import / Export
- **Download**: full voter list (**Excel or CSV**), import **template** (English or Urdu headers), transfers (**Excel or CSV**).
- **Upload**: skip/update duplicate mode → **Validate (dry run)** with preview + row errors → **Commit**. Urdu headers and Urdu value labels are accepted; every written row is audited.

### 4.8 Users
Accounts with one role each; reset passwords; enable/disable. Self-protection and last-admin
guards enforced.

### 4.9 Roles & Permissions
Full matrix: **every menu (each form and each report) × View / Add / Update / Delete / Print /
Export / Import** — column headers translated in Urdu mode. Row/column toggles, cloning,
immutable system Administrator. Changes apply immediately.

### 4.10 Audit Trail
Filters + expandable JSON details (before/after diffs, delete snapshots). **Print (PDF)**,
**Excel** and **CSV** — each render records language and format in the audit entry itself.

### 4.11 Settings & Backup
Organization identity & footer for reports, **Default Language**, CNIC warning window, session
length, NADRA mode indicator, **full JSON backup**.

### 4.12 My Account
Self-service password change (≥ 8 chars, letter + digit).

### 4.13 Documentation
All four manuals in-app and downloadable as Markdown.

## 5. Reports — outputs & printing standard

**Every report is available in four outputs:**

| Output | What you get |
|---|---|
| **Screen View** | Paginated A4 paper preview (portrait/landscape toggle, EN/UR toggle) |
| **PDF (Print)** | True server-rendered A4 PDF — real Urdu shaping & RTL when Urdu is selected. **No screen print is used.** |
| **CSV** | UTF-8 (BOM) RFC-4180 data file — header row first, Excel-friendly Urdu |
| **Excel** | Styled .xlsx, frozen headers, RTL sheet in Urdu mode |

**Printing standard on every page (Screen & PDF, both languages):**
- **Top:** organization name & address, report title, applied filters,
  **“Printed by: Full Name (username)” / «پرنٹ کنندہ»** and **“Print time: … PKT” / «وقتِ پرنٹ»**.
- **Bottom:** confidentiality footer, **“Page n of N” / «صفحہ n از N»**, product name.
- **A4 portrait and landscape** switchable per render.
- CSV intentionally starts with the header row for data tools; print metadata lives on
  PDF/Screen and in the audit trail (operator, time, language, format, filters, row count).

### Report catalog

| # | Report | Filters | Default layout |
|---|---|---|---|
| 1 | **Voter Roll / ووٹر رول** | constituency, status, gender, search | A4 landscape |
| 2 | **CNIC Family Register / خاندانی رجسٹر** | constituency, search | A4 landscape |
| 3 | **Vote Transfer Register / منتقلی رجسٹر** | status, date range, search | A4 landscape |
| 4 | **Deceased Voters / وفات شدہ ووٹرز** | constituency, date range | A4 portrait |
| 5 | **Overseas Voters / بیرونِ ملک ووٹرز** | constituency, search | A4 portrait |
| 6 | **Disability Register / معذور ووٹرز رجسٹر** | constituency, gender | A4 portrait |
| 7 | **CNIC Status & Expiry / شناختی کارڈ حالت و میعاد** | constituency, NADRA, validity, search | A4 landscape |
| 8 | **Constituency Summary / حلقہ وار خلاصہ** | — | A4 landscape |
| 9 | **Audit Trail Report / آڈٹ ٹریل رپورٹ** | action, operator/entity, dates | A4 landscape |
| 10 | **Voter Profile / ووٹر پروفائل** | from voter profile | A4 portrait |

Notes: outputs cap at 5,000 rows with an explicit notice. Status/gender/relation/education
values are translated in Urdu reports; **data exports (Excel/CSV lists) keep canonical English
values** so files round-trip through import in either header language.

## 6. Permission flags quick reference

| Flag | Meaning |
|---|---|
| View | open the menu / see data (Screen View for reports) |
| Add | create records / requests |
| Update | edit, approve/reject transfers, verify, enroll biometrics |
| Delete | remove records / clear biometrics |
| Print | produce the A4 PDF |
| Export | download **Excel, CSV** and JSON backup |
| Import | bulk Excel upload |
