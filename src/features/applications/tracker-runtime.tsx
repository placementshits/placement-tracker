"use client";

import { useEffect } from "react";
import { initializeTracker } from "./tracker-controller";

export function TrackerRuntime() {
  useEffect(() => initializeTracker(), []);
  return null;
}
