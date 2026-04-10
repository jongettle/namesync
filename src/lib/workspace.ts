import { createServerClient } from "@/lib/supabase/server";

interface WorkspaceInfo {
  workspaceId: string;
  workspaceName: string;
  role: "admin" | "member";
}

/**
 * Guarantees that a Clerk user has a workspace.
 *
 * - If the user already belongs to a workspace, returns it immediately.
 * - If not, creates a new workspace and adds the user as admin.
 *
 * Safe to call on every dashboard load — idempotent.
 */
export async function ensureWorkspace(
  userId: string,
  displayName: string
): Promise<WorkspaceInfo> {
  const supabase = createServerClient();

  // Check for existing membership
  const { data: existing, error: lookupError } = await supabase
    .from("workspace_members")
    .select("workspace_id, role, workspaces(id, name)")
    .eq("user_id", userId)
    .limit(1)
    .single();

  if (lookupError && lookupError.code !== "PGRST116") {
    // PGRST116 = no rows found — that's expected for new users
    throw new Error(`Failed to look up workspace membership: ${lookupError.message}`);
  }

  if (existing) {
    const ws = existing.workspaces as { id: string; name: string } | null;
    return {
      workspaceId: existing.workspace_id,
      workspaceName: ws?.name ?? "My Workspace",
      role: existing.role as "admin" | "member",
    };
  }

  // New user — create workspace and add as admin
  const workspaceName = `${displayName}'s Workspace`;

  const { data: newWorkspace, error: createError } = await supabase
    .from("workspaces")
    .insert({ name: workspaceName })
    .select("id, name")
    .single();

  if (createError || !newWorkspace) {
    throw new Error(`Failed to create workspace: ${createError?.message}`);
  }

  const { error: memberError } = await supabase.from("workspace_members").insert({
    user_id: userId,
    workspace_id: newWorkspace.id,
    role: "admin",
  });

  if (memberError) {
    throw new Error(`Failed to add workspace member: ${memberError.message}`);
  }

  return {
    workspaceId: newWorkspace.id,
    workspaceName: newWorkspace.name,
    role: "admin",
  };
}
