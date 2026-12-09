import { dim, white } from "@opentui/core";
import { safeJsonStringify, sanitizeTerminalText } from "../lib/sanitize.ts";

export function safeToString(val: unknown, fallback = ""): string {
  if (val === null || val === undefined) return fallback;
  if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
    return sanitizeTerminalText(String(val));
  }
  return sanitizeTerminalText(safeJsonStringify(val));
}

export function getDisplayValue(value: unknown, nameField = "name"): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return sanitizeTerminalText(String(value));
  }
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    // Try common name fields
    if (obj[nameField]) return safeToString(obj[nameField]);
    if (obj["name"]) return safeToString(obj["name"]);
    if (obj["id"]) return safeToString(obj["id"]);
  }
  return null;
}

export function formatDate(dateStr: unknown): string {
  if (!dateStr || typeof dateStr !== "string") return "N/A";
  try {
    const date = new Date(dateStr);
    return sanitizeTerminalText(date.toLocaleDateString());
  } catch {
    return sanitizeTerminalText(String(dateStr)).slice(0, 10);
  }
}

export function sidebarSection(label: string, value: string) {
  return [white(sanitizeTerminalText(label)), dim(`\n${sanitizeTerminalText(value)}\n\n`)];
}
