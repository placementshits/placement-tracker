"use client";

import { useEffect } from "react";
import { initializeTracker } from "./tracker-controller";

export function TrackerRuntime({ accountId }: { accountId: string }) {
  useEffect(() => initializeTracker(accountId), [accountId]);
  return null;
}
