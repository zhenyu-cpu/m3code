import { describe, expect, it, vi } from "vite-plus/test";

import {
  installAppUpdateChecks,
  isAppUpdateCheckAvailable,
  registerHiddenUpdateTap,
  runAppUpdateCheck,
  type AppUpdateCheckState,
  type AppUpdateClient,
} from "./app-updates";

function makeUpdateClient() {
  const checkForUpdateAsync = vi.fn(async () => ({
    isAvailable: true,
    isRollBackToEmbedded: false,
  }));
  const fetchUpdateAsync = vi.fn(async () => ({ isNew: true, isRollBackToEmbedded: false }));
  const reloadAsync = vi.fn(async () => undefined);
  const client: AppUpdateClient = {
    isEnabled: true,
    checkForUpdateAsync,
    fetchUpdateAsync,
    reloadAsync,
  };
  return { client, checkForUpdateAsync, fetchUpdateAsync, reloadAsync };
}

describe("remote updates disabled in this fork", () => {
  it("never checks, downloads, or reloads an OTA update", async () => {
    const { client, checkForUpdateAsync, fetchUpdateAsync, reloadAsync } = makeUpdateClient();
    const states: AppUpdateCheckState[] = [];
    const onFailure = vi.fn();

    await runAppUpdateCheck({
      client,
      applyMode: "immediate",
      onFailure,
      onStateChange: (state) => states.push(state),
    });

    expect(checkForUpdateAsync).not.toHaveBeenCalled();
    expect(fetchUpdateAsync).not.toHaveBeenCalled();
    expect(reloadAsync).not.toHaveBeenCalled();
    expect(states).toEqual([]);
    expect(onFailure).not.toHaveBeenCalled();
  });

  it("does not install lifetime update checks", () => {
    const { client, checkForUpdateAsync } = makeUpdateClient();
    const dispose = installAppUpdateChecks();
    expect(isAppUpdateCheckAvailable(client)).toBe(false);
    expect(checkForUpdateAsync).not.toHaveBeenCalled();
    dispose();
  });

  it("keeps hidden taps inert", () => {
    let count = 0;
    for (let tap = 0; tap < 20; tap += 1) {
      const result = registerHiddenUpdateTap(count);
      count = result.nextCount;
      expect(result.shouldCheck).toBe(false);
    }
  });
});
