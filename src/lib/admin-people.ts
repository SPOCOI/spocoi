import type { AdminUserDetail, AdminUserRow } from "@/app/actions/admin";

export type Person = AdminUserRow & { detail: AdminUserDetail | null };

/** Whoever wrote most recently comes first; the rest keep their order. */
export function byLastMessage(people: Person[]): Person[] {
  return [...people].sort((a, b) => (b.detail?.lastActivity ?? "").localeCompare(a.detail?.lastActivity ?? ""));
}
