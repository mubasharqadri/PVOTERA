#!/usr/bin/env node
/**
 * Paradise VoteRoll — strict deprecated-API gate.
 * Fails (exit 1) if any deprecated function, routine or convention is found.
 * Run: node scripts/check-deprecated.mjs
 */
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SCAN_DIRS = ["src", "scripts"];
const EXTRA_FILES = ["next.config.ts", "package.json", "drizzle.config.json", "eslint.config.mjs"];
const EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".json", ".css"]);

const BANNED = [
  { re: /componentWillMount|componentWillReceiveProps|componentWillUpdate/, label: "legacy React lifecycle" },
  { re: /UNSAFE_[a-zA-Z]/, label: "UNSAFE_ React lifecycle" },
  { re: /findDOMNode\s*\(/, label: "ReactDOM.findDOMNode" },
  { re: /ReactDOM\.render\s*\(|ReactDOM\.hydrate\s*\(/, label: "legacy ReactDOM.render/hydrate" },
  { re: /\.defaultProps\s*=/, label: "defaultProps (removed for function components)" },
  { re: /\.substr\s*\(/, label: "String.prototype.substr (deprecated)" },
  { re: /new\s+Buffer\s*\(/, label: "new Buffer() (deprecated)" },
  { re: /\burl\.parse\s*\(/, label: "url.parse (legacy)" },
  { re: /(?<![\w.])escape\s*\(|(?<![\w.])unescape\s*\(/, label: "escape/unescape (deprecated)" },
  { re: /experimental\s*:\s*\{[^}]*serverComponentsExternalPackages/s, label: "experimental.serverComponentsExternalPackages (renamed)" },
  { re: /from\s+["']next\/legacy\//, label: "next/legacy/* imports" },
  { re: /getServerSideProps|getStaticProps|getInitialProps/, label: "Pages-Router data hooks in App Router" },
  { re: /["']next\s+lint["']|next lint\b/, label: "next lint (deprecated in Next 16)" },
  { re: /export\s+(async\s+)?function\s+middleware\s*\(/, label: "middleware() convention (deprecated → proxy)" },
  { re: /contextTypes\s*=|childContextTypes\s*=/, label: "legacy React context" },
  { re: /createReactClass\s*\(/, label: "createReactClass (legacy)" },
];

function* walk(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (entry === "node_modules" || entry === ".next") continue;
      yield* walk(full);
    } else if (EXTENSIONS.has(path.extname(entry))) {
      yield full;
    }
  }
}

const problems = [];

// Deprecated file conventions
for (const legacy of ["src/middleware.ts", "src/middleware.js", "middleware.ts", "middleware.js"]) {
  if (existsSync(path.join(ROOT, legacy))) {
    problems.push(`${legacy}: deprecated middleware file convention — use src/proxy.ts`);
  }
}

const selfPath = path.join(ROOT, "scripts", "check-deprecated.mjs");
const files = [...SCAN_DIRS.flatMap((d) => [...walk(path.join(ROOT, d))]), ...EXTRA_FILES.map((f) => path.join(ROOT, f))];

for (const file of files) {
  if (!existsSync(file) || file === selfPath) continue;
  const rel = path.relative(ROOT, file);
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    for (const { re, label } of BANNED) {
      if (re.test(line)) problems.push(`${rel}:${i + 1}: ${label} → ${line.trim().slice(0, 100)}`);
    }
  });
}

if (problems.length) {
  console.error(`✗ Deprecated API check FAILED (${problems.length} issue(s)):`);
  for (const p of problems) console.error("  " + p);
  process.exit(1);
}
console.log("✓ Deprecated API check passed — no deprecated functions, routines or conventions found.");
