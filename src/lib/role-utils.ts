import { MENUS } from "@/lib/menus";

export interface PermInput {
  menuKey: string;
  view?: boolean;
  add?: boolean;
  edit?: boolean;
  delete?: boolean;
  print?: boolean;
  export?: boolean;
  import?: boolean;
}

export interface RolePayload {
  name?: string;
  description?: string;
  permissions?: PermInput[];
}

/** Clamp an incoming permission matrix to known menus and applicable flags. */
export function sanitizePermissions(input: PermInput[] | undefined) {
  const byKey = new Map((input ?? []).map((p) => [p.menuKey, p]));
  return MENUS.map((menu) => {
    const p: PermInput = byKey.get(menu.key) ?? { menuKey: menu.key };
    const allowed = new Set<string>(menu.flags);
    return {
      menuKey: menu.key,
      canView: allowed.has("view") && p.view === true,
      canAdd: allowed.has("add") && p.add === true,
      canEdit: allowed.has("edit") && p.edit === true,
      canDelete: allowed.has("delete") && p.delete === true,
      canPrint: allowed.has("print") && p.print === true,
      canExport: allowed.has("export") && p.export === true,
      canImport: allowed.has("import") && p.import === true,
    };
  });
}
