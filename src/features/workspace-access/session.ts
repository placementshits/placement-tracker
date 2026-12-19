const WORKSPACE_KEY = "placement-tracker.workspace.v1";
const ID_PATTERN = /^PT-[A-F0-9]{12}$/;

export interface WorkspaceSession {
  studentId: string;
  paused: boolean;
}

type SessionStorage = Pick<Storage, "getItem" | "setItem">;

export function readWorkspace(storage: SessionStorage): WorkspaceSession | null {
  const saved = storage.getItem(WORKSPACE_KEY);
  if (!saved) return null;

  try {
    const record: Partial<WorkspaceSession> | null = JSON.parse(saved);
    return record && typeof record.studentId === "string" && ID_PATTERN.test(record.studentId) &&
      typeof record.paused === "boolean" ? { studentId: record.studentId, paused: record.paused } : null;
  } catch {
    return null;
  }
}

export function saveWorkspace(storage: SessionStorage, session: WorkspaceSession): WorkspaceSession {
  storage.setItem(WORKSPACE_KEY, JSON.stringify(session));
  return session;
}

export function enterWorkspace(storage: SessionStorage): WorkspaceSession {
  const existing = readWorkspace(storage);
  const studentId = existing?.studentId ?? "PT-" + crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
  return saveWorkspace(storage, { studentId, paused: false });
}
