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
  return workspaceRequest<WorkspaceSnapshot>(accountId, signal);
}

export function saveWorkspace(accountId: string, workspace: WorkspaceSnapshot) {
  return workspaceRequest<{ revision: number }>(accountId, undefined, workspace);
}

export async function addApplicationToWorkspace(accountId: string, application: Application) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const workspace = await loadWorkspace(accountId);
    if (workspace.applications.some(({ id }) => id === application.id)) return;
    try {
      await saveWorkspace(accountId, { ...workspace, applications: [application, ...workspace.applications] });
      return;
    } catch (error) {
      if (!(error instanceof WorkspaceError && error.status === 409 && attempt === 0)) throw error;
    }
  }
}
