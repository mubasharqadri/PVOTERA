"use client";

import { useEffect, useState } from "react";
import { marked } from "marked";
import { BookOpen, Download } from "lucide-react";
import { Button, PageHeader, Spinner, ErrorNote, cn } from "@/components/ui";
import { useI18n } from "@/components/lang";

const DOCS = [
  { slug: "installation", key: "doc.installation" },
  { slug: "technical", key: "doc.technical" },
  { slug: "options-reports", key: "doc.options" },
  { slug: "security-roadmap", key: "doc.security" },
];

export default function DocsClient() {
  const { t } = useI18n();
  const [slug, setSlug] = useState("installation");
  const [markdown, setMarkdown] = useState("");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    (async () => {
      try {
        const res = await fetch(`/api/docs/${slug}`);
        const data = await res.json();
        if (cancelled) return;
        if (!data.ok) throw new Error(data.error ?? t("c.loadFailed"));
        setMarkdown(data.markdown);
        setTitle(data.title);
        setFile(data.file);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : t("c.loadFailed"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [slug, t]);

  const download = () => {
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = file || `${slug}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const html = marked.parse(markdown, { async: false }) as string;

  return (
    <div>
      <PageHeader
        title={t("doc.title")}
        subtitle={t("doc.sub")}
        actions={markdown && <Button variant="secondary" size="sm" onClick={download}><Download className="h-4 w-4" /> {t("doc.downloadMd")}</Button>}
      />
      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <div className="space-y-1.5">
          {DOCS.map((d) => (
            <button
              key={d.slug}
              onClick={() => setSlug(d.slug)}
              className={cn(
                "flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-start text-sm font-medium transition-colors",
                slug === d.slug ? "border-brand-600 bg-brand-50 text-brand-800 ring-1 ring-brand-600" : "border-slate-200 bg-white text-slate-600 hover:border-brand-300",
              )}
            >
              <BookOpen className={cn("h-4 w-4 shrink-0", slug === d.slug ? "text-gold-500" : "text-slate-400")} />
              {t(d.key)}
            </button>
          ))}
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          {error ? (
            <ErrorNote>{error}</ErrorNote>
          ) : loading ? (
            <Spinner label={t("doc.loading")} />
          ) : (
            <article className="doc-body" dir="ltr" aria-label={title} dangerouslySetInnerHTML={{ __html: html }} />
          )}
        </div>
      </div>
    </div>
  );
}
