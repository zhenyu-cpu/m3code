/**
 * Over-the-air updates are disabled in this fork. The Expo Updates APIs are never imported or
 * called, so no OTA check, download, or reload can be triggered from the app.
 */

export const REMOTE_UPDATES_DISABLED_MESSAGE = "remote updates disabled in this fork";

export type AppUpdateCheckState =
  | "idle"
  | "checking"
  | "downloading"
  | "ready"
  | "restarting"
  | "current";

export interface AppUpdateClient {
  readonly isEnabled: boolean;
  readonly checkForUpdateAsync: () => Promise<{
    readonly isAvailable: boolean;
    readonly isRollBackToEmbedded: boolean;
  }>;
  readonly fetchUpdateAsync: () => Promise<{
    readonly isNew: boolean;
    readonly isRollBackToEmbedded: boolean;
  }>;
  readonly reloadAsync: () => Promise<void>;
}

export interface AppUpdateEnvironment {
  readonly confirmInstallNow: () => Promise<boolean>;
  readonly flushPendingWrites: () => Promise<void>;
  readonly isSafeToRestartInBackground: () => Promise<boolean>;
  readonly onNextBackground: (apply: () => void, includeCurrent: boolean) => void;
  readonly onForegroundStay: (apply: () => void) => void;
}

export interface AppUpdateDeferral {
  pendingInstall: boolean;
  installInProgress: boolean;
}

export interface AppUpdateCheckOptions {
  readonly applyMode?: "background" | "immediate";
  readonly client?: AppUpdateClient;
  readonly deferral?: AppUpdateDeferral;
  readonly environment?: AppUpdateEnvironment;
  readonly onFailure?: (message: string) => void;
  readonly onStateChange?: (state: AppUpdateCheckState) => void;
}

export function createAppUpdateDeferral(): AppUpdateDeferral {
  return { pendingInstall: false, installInProgress: false };
}

export function isAppUpdateCheckAvailable(_client?: Pick<AppUpdateClient, "isEnabled">): boolean {
  return false;
}

export function registerHiddenUpdateTap(count: number): {
  readonly nextCount: number;
  readonly shouldCheck: boolean;
} {
  return { nextCount: count, shouldCheck: false };
}

export function runAppUpdateCheck(_options: AppUpdateCheckOptions = {}): Promise<void> {
  return Promise.resolve();
}

export function installAppUpdateChecks(): () => void {
  return () => undefined;
}
