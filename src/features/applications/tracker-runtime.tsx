"use client";

import { useEffect } from "react";
import type { WorkspaceStorage } from "@/lib/workspace-storage";
import { initializeTracker } from "./tracker-controller";

export function TrackerRuntime({ accountId, storage }: { accountId: string; storage: WorkspaceStorage }) {
  useEffect(() => initializeTracker(accountId, storage), [accountId, storage]);
  return null;
}
