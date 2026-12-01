"use client";

import { useSyncExternalStore } from "react";

/**
 * Desktop sidebar (rail) preference.
 *
 * The shell is rendered by every page, so it remounts on each navigation.
 * Keeping the flag in module scope (backed by localStorage) means the rail
 * state survives route changes without a hydration flash.
 */
const STORAGE_KEY = "ft-admin-sidebar-collapsed";

let collapsed = false;
let hydrated = false;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

export function subscribeSidebarPreference(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSidebarPreferenceSnapshot(): boolean {
  if (!hydrated && typeof window !== "undefined") {
    collapsed = window.localStorage.getItem(STORAGE_KEY) === "1";
    hydrated = true;
  }
  return collapsed;
}

export function getSidebarPreferenceServerSnapshot(): boolean {
  return false;
}

export function setSidebarCollapsed(value: boolean) {
  collapsed = value;
  hydrated = true;
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, value ? "1" : "0");
  }
  notify();
}

export function toggleSidebarCollapsed() {
  setSidebarCollapsed(!getSidebarPreferenceSnapshot());
}

export function useSidebarCollapsed(): boolean {
  return useSyncExternalStore(
    subscribeSidebarPreference,
    getSidebarPreferenceSnapshot,
    getSidebarPreferenceServerSnapshot
  );
}
