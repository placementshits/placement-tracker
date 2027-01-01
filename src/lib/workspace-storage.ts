import type { Application, StudentProfile } from "@/features/applications/models";

export interface WorkspaceSnapshot {
  revision: number;
  applications: Application[];
  profile: StudentProfile;
}

export class WorkspaceError extends Error {
  constructor(message: string, public readonly status: number) { super(message); }
}

async function workspaceRequest<T>(accountId: string, signal?: AbortSignal, workspace?: WorkspaceSnapshot): Promise<T> {
  const response = await fetch("/api/workspace", {
    method: workspace ? "PUT" : "GET", cache: "no-store", signal,
    headers: { "x-workspace-account": accountId, ...(workspace && { "Content-Type": "application/json" }) },
    body: workspace ? JSON.stringify(workspace) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new WorkspaceError(data.error ?? "Tracker storage is unavailable.", response.status);
  return data as T;
}

export function loadWorkspace(accountId: string, signal?: AbortSignal) {
  return workspaceRequest<WorkspaceSnapshot & { inboxReviewCount?: number }>(accountId, signal);
}

export function saveWorkspace(accountId: string, workspace: WorkspaceSnapshot) {
  const { revision, applications, profile } = workspace;
  return workspaceRequest<{ revision: number }>(accountId, undefined, { revision, applications, profile });
}

export async function addApplicationsToWorkspace(accountId: string, applications: Application[], signal?: AbortSignal) {
  for (let attempt = 0; ; attempt++) {
    signal?.throwIfAborted();
    const workspace = await loadWorkspace(accountId, signal);
    const existing = new Set(workspace.applications.map(({ id }) => id));
    const added = applications.filter(({ id }) => {
      if (existing.has(id)) return false;
      existing.add(id);
      return true;
    });
    if (!added.length) return { added, applications: workspace.applications };
    const next = [...added, ...workspace.applications];
    signal?.throwIfAborted();
    try {
      await saveWorkspace(accountId, { ...workspace, applications: next });
      return { added, applications: next };
    } catch (error) {
      if (!(error instanceof WorkspaceError && error.status === 409 && attempt === 0)) throw error;
    }
  }
}

export async function addApplicationToWorkspace(accountId: string, application: Application) {
  await addApplicationsToWorkspace(accountId, [application]);
}
