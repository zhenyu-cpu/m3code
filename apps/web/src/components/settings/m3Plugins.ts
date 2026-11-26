import { msg } from "gt-react";

import { m } from "~/i18n/messages";

const API_BASE = "/api/m3-plugins";

export const PLUGINS_CHANGED_EVENT = "m3-plugins:changed";
export const PLUGIN_OPEN_SLOT_EVENT = "m3-plugins:open-slot";

export type M3PluginSlot = "sidebar-tab" | "right-panel" | "thread-toolbar" | "modal";

export interface M3PluginManifest {
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly description?: string;
  readonly runtime: { readonly type: "static" | "sidecar" };
  readonly slots: ReadonlyArray<M3PluginSlot>;
  readonly subscriptions: ReadonlyArray<string>;
}

export interface M3PluginRecord {
  readonly manifest: M3PluginManifest;
  readonly enabled: boolean;
  readonly status: "active" | "disabled" | "starting" | "error";
  readonly entryUrl: string | null;
  readonly sidecarPort: number | null;
  readonly errorMessage?: string;
}

export interface M3PluginListResponse {
  readonly pluginsDir: string;
  readonly plugins: ReadonlyArray<M3PluginRecord>;
}

export interface PluginOpenSlotDetail {
  readonly pluginId: string;
  readonly slot: M3PluginSlot;
}

async function parseResponse<T>(response: Response): Promise<T> {
  const json: unknown = await response.json().catch(() => undefined);
  const record =
    typeof json === "object" && json !== null ? (json as Record<string, unknown>) : undefined;
  if (!response.ok || record === undefined || record.ok === false) {
    const serverError = record?.error;
    throw new Error(
      typeof serverError === "string" && serverError.trim().length > 0
        ? serverError
        : m(msg("Plugin request failed (status {status})", { status: response.status })),
    );
  }
  return json as T;
}

function postJson<T>(path: string, body: Record<string, unknown>): Promise<T> {
  return fetch(`${API_BASE}/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).then((response) => parseResponse<T>(response));
}

export function listM3Plugins(): Promise<M3PluginListResponse> {
  return fetch(API_BASE, { cache: "no-store" }).then((response) =>
    parseResponse<M3PluginListResponse>(response),
  );
}

export function installM3Plugin(source: string, link: boolean): Promise<unknown> {
  return postJson("install", { source, link });
}

export function toggleM3Plugin(pluginId: string, enabled: boolean): Promise<unknown> {
  return postJson("toggle", { pluginId, enabled });
}

export function uninstallM3Plugin(pluginId: string): Promise<unknown> {
  return postJson("uninstall", { pluginId });
}

export function reloadM3Plugins(): Promise<unknown> {
  return fetch(`${API_BASE}/reload`, { method: "POST" }).then((response) =>
    parseResponse<unknown>(response),
  );
}

export function dispatchPluginsChanged(): void {
  window.dispatchEvent(new Event(PLUGINS_CHANGED_EVENT));
}

export function dispatchPluginOpenSlot(detail: PluginOpenSlotDetail): void {
  window.dispatchEvent(new CustomEvent<PluginOpenSlotDetail>(PLUGIN_OPEN_SLOT_EVENT, { detail }));
}
