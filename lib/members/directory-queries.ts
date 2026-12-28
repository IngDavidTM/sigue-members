import "server-only";

import { isMissingFunction, isMissingRelation } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import type { DirectoryOrganizationRow } from "@/types/supabase";

export type DirectoryResult =
  | { available: false; items: DirectoryOrganizationRow[] }
  | { available: true; items: DirectoryOrganizationRow[] };

/**
 * Approved organizations that explicitly opted into the members-only directory.
 * Served exclusively through a SECURITY DEFINER RPC so private columns on
 * public.organizations remain unreadable by other members.
 */
export async function listMemberDirectory(): Promise<DirectoryResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_member_directory");
  if (isMissingFunction(error) || isMissingRelation(error)) {
    return { available: false, items: [] };
  }
  if (error) throw new Error(error.message);
  return { available: true, items: (data ?? []) as DirectoryOrganizationRow[] };
}
