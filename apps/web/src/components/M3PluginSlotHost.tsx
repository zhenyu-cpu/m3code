import { useGT } from "gt-react";
import { XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "./ui/button";
import { useStableCallback } from "../hooks/useStableCallback";
import {
  listM3Plugins,
  PLUGINS_CHANGED_EVENT,
  PLUGIN_OPEN_SLOT_EVENT,
  type M3PluginRecord,
  type M3PluginSlot,
  type PluginOpenSlotDetail,
} from "./settings/m3Plugins";

const M3_PLUGIN_BRIDGE_VERSION = 1 as const;

interface BridgeCommandMessage {
  readonly version: typeof M3_PLUGIN_BRIDGE_VERSION;
  readonly type: "m3:command";
  readonly id: string;
  readonly pluginId: string;
  readonly command:
    | "plugin:ready"
    | "thread:create"
    | "prompt:inject"
    | "file:open"
    | "toast:show"
    | "plugins:list";
  readonly payload?: Record<string, unknown>;
}

const VALID_COMMANDS = new Set([
  "plugin:ready",
  "thread:create",
  "prompt:inject",
  "file:open",
  "toast:show",
  "plugins:list",
]);

function isBridgeCommand(value: unknown): value is BridgeCommandMessage {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const rec = value as Record<string, unknown>;
  return (
    rec.version === M3_PLUGIN_BRIDGE_VERSION &&
    rec.type === "m3:command" &&
    typeof rec.id === "string" &&
    typeof rec.pluginId === "string" &&
    typeof rec.command === "string" &&
    VALID_COMMANDS.has(rec.command)
  );
}

function buildBridgeEvent(eventName: string, payload: Record<string, unknown>) {
  return {
    version: M3_PLUGIN_BRIDGE_VERSION,
    type: "m3:event",
    event: eventName,
    payload,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Single-line integration seam for `apps/web/src/routes/_chat.tsx`.
 * Renders sandboxed `<iframe>` slots (`sidebar-tab`, `right-panel`, `thread-toolbar`, `modal`)
 * and manages the versioned `postMessage` Event Bridge.
 */
export function M3PluginSlotHost() {
  const gt = useGT();
  const [plugins, setPlugins] = useState<ReadonlyArray<M3PluginRecord>>([]);
  const [activeRightPluginId, setActiveRightPluginId] = useState<string | null>(null);
  const [activeTabPluginId, setActiveTabPluginId] = useState<string | null>(null);
  const [activeModalPluginId, setActiveModalPluginId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const iframeRefs = useRef<Map<string, HTMLIFrameElement>>(new Map());

  const applyPlugins = useStableCallback((records: ReadonlyArray<M3PluginRecord>) => {
    setPlugins(records);
    const ids = new Set(records.map((plugin) => plugin.manifest.id));
    setActiveRightPluginId((id) => (id !== null && !ids.has(id) ? null : id));
    setActiveTabPluginId((id) => (id !== null && !ids.has(id) ? null : id));
    setActiveModalPluginId((id) => (id !== null && !ids.has(id) ? null : id));
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- initial plugin discovery fetch on mount
  useEffect(() => {
    let cancelled = false;
    void listM3Plugins()
      .then((data) => {
        if (!cancelled) applyPlugins(data.plugins ?? []);
      })
      .catch(() => {
        // Server may still be booting.
      });
    return () => {
      cancelled = true;
    };
  }, [applyPlugins]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- window event from settings opens a plugin slot
  useEffect(() => {
    const openSlot = (event: Event) => {
      const { pluginId, slot } = (event as CustomEvent<PluginOpenSlotDetail>).detail;
      switch (slot) {
        case "right-panel":
          setActiveRightPluginId(pluginId);
          break;
        case "sidebar-tab":
          setActiveTabPluginId(pluginId);
          break;
        case "modal":
          setActiveModalPluginId(pluginId);
          break;
        case "thread-toolbar":
          break;
      }
    };
    window.addEventListener(PLUGIN_OPEN_SLOT_EVENT, openSlot);
    return () => window.removeEventListener(PLUGIN_OPEN_SLOT_EVENT, openSlot);
  }, []);

  const broadcastEvent = (eventName: string, payload: Record<string, unknown>) => {
    const message = buildBridgeEvent(eventName, payload);
    for (const plugin of plugins) {
      if (!plugin.enabled) continue;
      if (
        plugin.manifest.subscriptions.length > 0 &&
        !plugin.manifest.subscriptions.includes(eventName) &&
        !plugin.manifest.subscriptions.includes("*")
      ) {
        continue;
      }
      const frame = iframeRefs.current.get(plugin.manifest.id);
      frame?.contentWindow?.postMessage(message, "*");
    }
  };

  // Settings owns plugin mutations; the slot host follows its changes and notifies live iframes.
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- settings edits refresh the slot registry
  useEffect(() => {
    const refresh = () => {
      broadcastEvent("plugins:reloaded", {});
      void listM3Plugins()
        .then((data) => setPlugins(data.plugins ?? []))
        .catch(() => {
          // Keep the last known plugin list when a refresh fails.
        });
    };
    window.addEventListener(PLUGINS_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(PLUGINS_CHANGED_EVENT, refresh);
  }, [broadcastEvent]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- window postMessage listener for sandboxed plugin iframes
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isBridgeCommand(event.data)) return;
      const msg = event.data;
      const reply = (
        outcome:
          | { readonly ok: true; readonly result?: unknown }
          | { readonly ok: false; readonly error: string },
      ) => {
        const target = event.source as Window | null;
        target?.postMessage(
          {
            version: M3_PLUGIN_BRIDGE_VERSION,
            type: "m3:response",
            id: msg.id,
            ...outcome,
          },
          "*",
        );
      };

      switch (msg.command) {
        case "plugin:ready":
          reply({
            ok: true,
            result: {
              url: window.location.href,
              pathname: window.location.pathname,
            },
          });
          break;
        case "plugins:list":
          reply({ ok: true, result: plugins });
          break;
        case "toast:show": {
          const title = typeof msg.payload?.title === "string" ? msg.payload.title : msg.pluginId;
          const desc =
            typeof msg.payload?.description === "string" ? `: ${msg.payload.description}` : "";
          setStatusBanner(`${title}${desc}`);
          window.setTimeout(() => setStatusBanner(null), 4000);
          reply({ ok: true });
          break;
        }
        case "thread:create":
        case "prompt:inject":
        case "file:open":
          window.dispatchEvent(
            new CustomEvent(`m3-plugin:${msg.command}`, {
              detail: { pluginId: msg.pluginId, ...msg.payload },
            }),
          );
          reply({ ok: true, result: { dispatched: msg.command } });
          break;
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [plugins]);

  const activePlugins = plugins.filter((p) => p.enabled && p.entryUrl !== null);
  const pluginsForSlot = (slot: M3PluginSlot) =>
    activePlugins.filter((p) => p.manifest.slots.includes(slot));

  const toolbarPlugins = pluginsForSlot("thread-toolbar");
  const rightPanelPlugins = pluginsForSlot("right-panel");
  const sidebarTabPlugins = pluginsForSlot("sidebar-tab");
  const modalPlugins = pluginsForSlot("modal");

  const activeRightPlugin = rightPanelPlugins.find((p) => p.manifest.id === activeRightPluginId);
  const activeTabPlugin = sidebarTabPlugins.find((p) => p.manifest.id === activeTabPluginId);
  const activeModalPlugin = modalPlugins.find((p) => p.manifest.id === activeModalPluginId);

  const registerIframe = (pluginId: string) => (el: HTMLIFrameElement | null) => {
    if (el) iframeRefs.current.set(pluginId, el);
    else iframeRefs.current.delete(pluginId);
  };

  return (
    <>
      {statusBanner ? (
        <div
          role="status"
          className="fixed right-4 bottom-13 z-[70] max-w-90 rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg"
        >
          {statusBanner}
        </div>
      ) : null}

      {toolbarPlugins.length > 0 ? (
        <div className="fixed top-2 right-35 z-[45] flex items-center gap-1.5">
          {toolbarPlugins.map((plugin) => (
            <iframe
              key={plugin.manifest.id}
              ref={registerIframe(plugin.manifest.id)}
              title={plugin.manifest.name}
              src={plugin.entryUrl ?? undefined}
              sandbox="allow-scripts allow-forms allow-same-origin"
              className="h-8 w-45 rounded-md border border-border bg-transparent"
            />
          ))}
        </div>
      ) : null}

      {activeRightPlugin?.entryUrl ? (
        <aside
          aria-label={activeRightPlugin.manifest.name}
          className="fixed inset-y-0 right-0 z-[55] flex w-105 max-w-[90vw] flex-col border-l border-border bg-background shadow-lg"
        >
          <div className="flex items-center justify-between border-b border-border px-3 py-2 text-xs font-semibold">
            <span>
              {activeRightPlugin.manifest.name} (v{activeRightPlugin.manifest.version})
            </span>
            <Button
              size="icon-micro"
              variant="ghost"
              aria-label={gt("Close {name} panel", { name: activeRightPlugin.manifest.name })}
              onClick={() => setActiveRightPluginId(null)}
            >
              <XIcon className="size-3.5" />
            </Button>
          </div>
          <iframe
            ref={registerIframe(activeRightPlugin.manifest.id)}
            title={activeRightPlugin.manifest.name}
            src={activeRightPlugin.entryUrl}
            sandbox="allow-scripts allow-forms allow-same-origin"
            className="min-h-0 w-full flex-1 border-0"
          />
        </aside>
      ) : null}

      {activeTabPlugin?.entryUrl ? (
        <div
          aria-label={activeTabPlugin.manifest.name}
          className="fixed inset-6 z-[60] flex flex-col overflow-hidden rounded-xl border border-border bg-background shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5 text-sm font-semibold">
            <span>{activeTabPlugin.manifest.name}</span>
            <Button
              size="icon-micro"
              variant="ghost"
              aria-label={gt("Close {name} tab", { name: activeTabPlugin.manifest.name })}
              onClick={() => setActiveTabPluginId(null)}
            >
              <XIcon className="size-3.5" />
            </Button>
          </div>
          <iframe
            ref={registerIframe(activeTabPlugin.manifest.id)}
            title={activeTabPlugin.manifest.name}
            src={activeTabPlugin.entryUrl}
            sandbox="allow-scripts allow-forms allow-same-origin"
            className="min-h-0 w-full flex-1 border-0"
          />
        </div>
      ) : null}

      {activeModalPlugin?.entryUrl ? (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center bg-black/55"
          onClick={() => setActiveModalPluginId(null)}
        >
          <div
            className="flex h-120 max-h-[85vh] w-160 max-w-[92vw] flex-col overflow-hidden rounded-xl border border-border bg-background"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5 text-sm font-semibold">
              <span>{activeModalPlugin.manifest.name}</span>
              <Button
                size="icon-micro"
                variant="ghost"
                aria-label={gt("Close {name} dialog", { name: activeModalPlugin.manifest.name })}
                onClick={() => setActiveModalPluginId(null)}
              >
                <XIcon className="size-3.5" />
              </Button>
            </div>
            <iframe
              ref={registerIframe(activeModalPlugin.manifest.id)}
              title={activeModalPlugin.manifest.name}
              src={activeModalPlugin.entryUrl}
              sandbox="allow-scripts allow-forms allow-same-origin"
              className="min-h-0 w-full flex-1 border-0"
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
