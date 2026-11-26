import { T, useGT, Var } from "gt-react";
import { useEffect, useState } from "react";

import { useStableCallback } from "../../hooks/useStableCallback";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Switch } from "../ui/switch";
import {
  dispatchPluginOpenSlot,
  dispatchPluginsChanged,
  installM3Plugin,
  listM3Plugins,
  PLUGINS_CHANGED_EVENT,
  reloadM3Plugins,
  toggleM3Plugin,
  uninstallM3Plugin,
  type M3PluginRecord,
  type M3PluginSlot,
} from "./m3Plugins";
import { SettingsPageContainer, SettingsRow, SettingsSection } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";

interface Notice {
  readonly tone: "success" | "error";
  readonly text: string;
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message.trim().length > 0 ? error.message : fallback;
}

export function PluginsSettingsPanel() {
  const gt = useGT();
  const searchableSetting = useSearchableSetting();
  const [plugins, setPlugins] = useState<ReadonlyArray<M3PluginRecord>>([]);
  const [pluginsDir, setPluginsDir] = useState("~/.m3/plugins");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [source, setSource] = useState("");
  const [link, setLink] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const loadPlugins = useStableCallback(async () => {
    try {
      const data = await listM3Plugins();
      setPlugins(data.plugins ?? []);
      setPluginsDir(data.pluginsDir || "~/.m3/plugins");
      setLoadError(null);
    } catch (error) {
      setLoadError(errorMessage(error, gt("An error occurred.")));
    } finally {
      setLoading(false);
    }
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- loads the plugin list on mount
  useEffect(() => {
    void loadPlugins();
  }, [loadPlugins]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- window event from plugin mutations refreshes the list
  useEffect(() => {
    const refresh = () => {
      void loadPlugins();
    };
    window.addEventListener(PLUGINS_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(PLUGINS_CHANGED_EVENT, refresh);
  }, [loadPlugins]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- timer clears a transient status notice
  useEffect(() => {
    if (notice === null) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const runAction = async (
    action: () => Promise<unknown>,
    successMessage: string,
    failureMessage: (error: unknown) => string,
    onSuccess?: () => void,
  ) => {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      onSuccess?.();
      await loadPlugins();
      dispatchPluginsChanged();
      setNotice({ tone: "success", text: successMessage });
    } catch (error) {
      setNotice({ tone: "error", text: failureMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const handleInstall = () => {
    const trimmed = source.trim();
    if (trimmed.length === 0 || busy) return;
    void runAction(
      () => installM3Plugin(trimmed, link),
      gt("Plugin installed"),
      (error) =>
        gt("Install failed: {error}", { error: errorMessage(error, gt("An error occurred.")) }),
      () => setSource(""),
    );
  };

  const handleToggle = (plugin: M3PluginRecord) => {
    if (busy) return;
    void runAction(
      () => toggleM3Plugin(plugin.manifest.id, !plugin.enabled),
      plugin.enabled ? gt("Plugin disabled") : gt("Plugin enabled"),
      (error) =>
        gt("Plugin update failed: {error}", {
          error: errorMessage(error, gt("An error occurred.")),
        }),
    );
  };

  const handleUninstall = (plugin: M3PluginRecord) => {
    if (busy) return;
    void runAction(
      () => uninstallM3Plugin(plugin.manifest.id),
      gt("Plugin removed"),
      (error) =>
        gt("Remove failed: {error}", { error: errorMessage(error, gt("An error occurred.")) }),
    );
  };

  const handleReload = () => {
    if (busy) return;
    void runAction(
      () => reloadM3Plugins(),
      gt("Plugins reloaded"),
      (error) =>
        gt("Reload failed: {error}", { error: errorMessage(error, gt("An error occurred.")) }),
    );
  };

  const openSlot = (pluginId: string, slot: M3PluginSlot) => {
    dispatchPluginOpenSlot({ pluginId, slot });
  };

  return (
    <SettingsPageContainer>
      {notice ? (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={cn(
            "rounded-lg border px-3 py-2 text-sm",
            notice.tone === "error"
              ? "border-destructive/40 bg-destructive/5 text-destructive"
              : "border-border/60 bg-muted/40 text-foreground",
          )}
        >
          {notice.text}
        </p>
      ) : null}

      <SettingsSection title={gt("Plugins")}>
        <SettingsRow
          {...searchableSetting("plugins-directory")}
          description={
            <T>
              User-space plugins are loaded from{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">
                <Var>{pluginsDir}</Var>
              </code>
              . Their slots appear in chat, and plugins can exchange bridge events.
            </T>
          }
        />
        <SettingsRow
          {...searchableSetting("plugins-install")}
          description={gt("Install a plugin from a local folder, a git URL, or github:owner/repo.")}
          control={
            <div className="flex w-full items-center gap-2">
              <Input
                aria-label={gt("Plugin source")}
                className="min-w-0 flex-1"
                autoCapitalize="none"
                spellCheck={false}
                value={source}
                placeholder={gt("Local path, git URL, or github:owner/repo")}
                disabled={busy}
                onChange={(event) => setSource(event.target.value)}
              />
              <Button
                size="sm"
                variant="outline"
                disabled={busy || source.trim().length === 0}
                onClick={handleInstall}
              >
                <T>Install</T>
              </Button>
            </div>
          }
        />
        <SettingsRow
          {...searchableSetting("plugins-symlink")}
          description={gt(
            "Link the source folder instead of copying it, so local edits appear after a reload.",
          )}
          control={
            <Switch
              checked={link}
              disabled={busy}
              aria-label={gt("Symlink installed plugins")}
              onCheckedChange={(checked) => setLink(checked)}
            />
          }
        />
        <SettingsRow
          {...searchableSetting("plugins-reload")}
          description={gt("Re-read plugin manifests and refresh the active slots.")}
          control={
            <Button size="sm" variant="outline" disabled={busy} onClick={handleReload}>
              <T>Reload</T>
            </Button>
          }
        />
      </SettingsSection>

      <SettingsSection id="plugins-installed" title={gt("Installed plugins")}>
        {loading ? (
          <SettingsRow
            title={gt("Loading plugins…")}
            description={gt("Reading the plugin directory.")}
          />
        ) : null}
        {!loading && loadError !== null ? (
          <SettingsRow
            title={gt("Couldn't load plugins")}
            description={loadError}
            control={
              <Button size="sm" variant="outline" onClick={() => void loadPlugins()}>
                <T>Retry</T>
              </Button>
            }
          />
        ) : null}
        {!loading && loadError === null && plugins.length === 0 ? (
          <SettingsRow
            id="plugins-empty"
            title={gt("No plugins installed")}
            description={
              <T>
                Drop a folder with <code>plugin.json</code> into{" "}
                <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">
                  <Var>{pluginsDir}</Var>
                </code>{" "}
                or install one above.
              </T>
            }
          />
        ) : null}
        {!loading && loadError === null
          ? plugins.map((plugin) => (
              <SettingsRow
                key={plugin.manifest.id}
                title={
                  <>
                    {plugin.manifest.name}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      {plugin.sidecarPort === null
                        ? gt("v{version} · {runtime}", {
                            version: plugin.manifest.version,
                            runtime: plugin.manifest.runtime.type,
                          })
                        : gt("v{version} · {runtime} on port {port}", {
                            version: plugin.manifest.version,
                            runtime: plugin.manifest.runtime.type,
                            port: plugin.sidecarPort,
                          })}
                    </span>
                  </>
                }
                description={plugin.manifest.description}
                status={
                  <>
                    <span className="block">
                      {gt("Slots: {slots}", {
                        slots:
                          plugin.manifest.slots.join(", ") ||
                          gt("none", { $context: "no plugin slots" }),
                      })}
                    </span>
                    {plugin.manifest.subscriptions.length > 0 ? (
                      <span className="block">
                        {gt("Events: {events}", {
                          events: plugin.manifest.subscriptions.join(", "),
                        })}
                      </span>
                    ) : null}
                    {plugin.errorMessage ? (
                      <span className="block text-destructive">
                        {gt("Error: {error}", { error: plugin.errorMessage })}
                      </span>
                    ) : null}
                  </>
                }
                control={
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => handleToggle(plugin)}
                    >
                      {plugin.enabled ? gt("Disable") : gt("Enable")}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={busy}
                      onClick={() => handleUninstall(plugin)}
                    >
                      <T>Remove</T>
                    </Button>
                  </div>
                }
              >
                {plugin.enabled && plugin.entryUrl !== null ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {plugin.manifest.slots.includes("right-panel") ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openSlot(plugin.manifest.id, "right-panel")}
                      >
                        <T>Panel</T>
                      </Button>
                    ) : null}
                    {plugin.manifest.slots.includes("sidebar-tab") ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openSlot(plugin.manifest.id, "sidebar-tab")}
                      >
                        <T>Tab</T>
                      </Button>
                    ) : null}
                    {plugin.manifest.slots.includes("modal") ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openSlot(plugin.manifest.id, "modal")}
                      >
                        <T>Modal</T>
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </SettingsRow>
            ))
          : null}
      </SettingsSection>
    </SettingsPageContainer>
  );
}
