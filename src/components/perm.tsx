"use client";

import { createContext, useContext, type ReactNode } from "react";
import { hasPerm, type Flag, type PermMap } from "@/lib/menus";
import type { SessionUser } from "@/lib/types";

interface PermContextValue {
  user: SessionUser;
  perms: PermMap;
}

const PermContext = createContext<PermContextValue | null>(null);

export function PermProvider({ user, perms, children }: PermContextValue & { children: ReactNode }) {
  return <PermContext.Provider value={{ user, perms }}>{children}</PermContext.Provider>;
}

export function usePerms(): PermContextValue {
  const ctx = useContext(PermContext);
  if (!ctx) throw new Error("usePerms must be used inside PermProvider");
  return ctx;
}

export function useCan(menuKey: string, flag: Flag): boolean {
  const { perms } = usePerms();
  return hasPerm(perms, menuKey, flag);
}

/** Render children only when the current role holds the permission. */
export function Can({ menu, flag, children }: { menu: string; flag: Flag; children: ReactNode }) {
  return useCan(menu, flag) ? <>{children}</> : null;
}
