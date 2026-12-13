"use client";

import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { t as translate, langDir, type Lang } from "@/lib/i18n";
import { LANG_COOKIE } from "@/lib/lang-cookie";

interface I18nContextValue {
  lang: Lang;
  dir: "ltr" | "rtl";
  t: (key: string, params?: Record<string, string | number>) => string;
  setLang: (lang: Lang) => void;
}

const I18nContext = createContext<I18nContextValue>({
  lang: "en",
  dir: "ltr",
  t: (key, params) => translate("en", key, params),
  setLang: () => {},
});

export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const router = useRouter();

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = langDir(lang);
  }, [lang]);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      dir: langDir(lang),
      t: (key, params) => translate(lang, key, params),
      setLang: (next: Lang) => {
        document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
        try {
          localStorage.setItem("pv-lang", next);
        } catch {
          /* storage unavailable */
        }
        document.documentElement.lang = next;
        document.documentElement.dir = langDir(next);
        router.refresh();
      },
    }),
    [lang, router],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
