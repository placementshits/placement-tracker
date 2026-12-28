import { workspaceSchema } from "./workspace-schema";
import type { Application, StudentProfile } from "@/features/applications/models";
import type { WorkspaceStorage } from "./storage-mode";

export type { WorkspaceStorage } from "./storage-mode";

export interface WorkspaceSnapshot {
  revision: number;
  applications: Application[];
  profile: StudentProfile;
}

export class WorkspaceError extends Error {
  constructor(message: string, public readonly status: number) { super(message); }
}

export function browserWorkspaceKey(accountId: string) {
  return "campustrack.workspace.v1." + accountId;
}

function readBrowserWorkspace(key: string): WorkspaceSnapshot {
  try {
    const raw = localStorage.getItem(key);
    return raw ? workspaceSchema.parse(JSON.parse(raw)) : { revision: 0, applications: [], profile: {} };
  } catch {
    throw new WorkspaceError("Your tracker could not be read from this browser.", 503);
  }
}

async function saveBrowserWorkspace(key: string, workspace: WorkspaceSnapshot) {
  function commit() {
    if (readBrowserWorkspace(key).revision !== workspace.revision) {
      throw new WorkspaceError("Your tracker changed in another tab. Reload before saving.", 409);
    }
    const checked = workspaceSchema.safeParse({ ...workspace, revision: workspace.revision + 1 });
    if (!checked.success) throw new WorkspaceError("Some tracker fields are invalid or exceed their limits.", 400);
    try {
      localStorage.setItem(key, JSON.stringify(checked.data));
    } catch {
      throw new WorkspaceError("Your browser could not save the tracker. Your draft is still here.", 503);
    }
    return { revision: checked.data.revision };
  }

  return navigator.locks ? navigator.locks.request(key, commit) : commit();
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

export async function loadWorkspace(accountId: string, signal?: AbortSignal, storage: WorkspaceStorage = "sqlite") {
  if (storage === "browser") return readBrowserWorkspace(browserWorkspaceKey(accountId));
  return workspaceRequest<WorkspaceSnapshot>(accountId, signal);
}

export function saveWorkspace(accountId: string, workspace: WorkspaceSnapshot, storage: WorkspaceStorage = "sqlite") {
  if (storage === "browser") return saveBrowserWorkspace(browserWorkspaceKey(accountId), workspace);
  return workspaceRequest<{ revision: number }>(accountId, undefined, workspace);
}

export async function addApplicationsToWorkspace(accountId: string, applications: Application[], storage: WorkspaceStorage = "sqlite", signal?: AbortSignal) {
  for (let attempt = 0; ; attempt++) {
    signal?.throwIfAborted();
    const workspace = await loadWorkspace(accountId, signal, storage);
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
      await saveWorkspace(accountId, { ...workspace, applications: next }, storage);
      return { added, applications: next };
    } catch (error) {
      if (!(error instanceof WorkspaceError && error.status === 409 && attempt === 0)) throw error;
    }
  }
}

export async function addApplicationToWorkspace(accountId: string, application: Application, storage: WorkspaceStorage = "sqlite") {
  await addApplicationsToWorkspace(accountId, [application], storage);
}
