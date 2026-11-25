import { assert, describe, it } from "@effect/vitest";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as TestClock from "effect/testing/TestClock";

import * as DesktopState from "../app/DesktopState.ts";
import * as DesktopAppSettings from "../settings/DesktopAppSettings.ts";
import * as DesktopUpdates from "./DesktopUpdates.ts";
import { makeHarness } from "./updatesTestHarness.ts";

describe("DesktopUpdates", () => {
  it.effect("starts disabled and keeps backend install permission off", () => {
    const harness = makeHarness();

    return Effect.gen(function* () {
      const updates = yield* DesktopUpdates.DesktopUpdates;
      const state = yield* DesktopState.DesktopState;
      yield* updates.configure;
      const result = {
        current: yield* updates.getState,
        reason: yield* updates.disabledReason,
        canInstallUpdates: yield* Ref.get(state.canInstallUpdates),
      };

      assert.isFalse(result.current.enabled);
      assert.equal(result.current.status, "disabled");
      assert.equal(result.current.message, DesktopUpdates.DESKTOP_UPDATES_DISABLED_REASON);
      assert.equal(Option.getOrNull(result.reason), DesktopUpdates.DESKTOP_UPDATES_DISABLED_REASON);
      assert.isFalse(result.canInstallUpdates);
      assert.deepEqual(harness.sentStates.at(-1), result.current);
    }).pipe(Effect.provide(harness.layer));
  });

  it.effect("refuses every check, download and install action", () => {
    const harness = makeHarness();

    return Effect.gen(function* () {
      const updates = yield* DesktopUpdates.DesktopUpdates;
      yield* updates.configure;
      const before = yield* updates.getState;
      const sentBefore = harness.sentStates.length;
      const check = yield* updates.check("web-ui");
      const download = yield* updates.download;
      const install = yield* updates.install;
      const prepared = yield* updates.installPrepared("1.2.4");

      assert.isFalse(check.checked);
      assert.isFalse(download.accepted);
      assert.isFalse(download.completed);
      assert.isFalse(install.accepted);
      assert.isFalse(install.completed);
      assert.isFalse(prepared.accepted);
      assert.isFalse(prepared.completed);
      assert.isFalse(prepared.failed);
      assert.deepEqual(check.state, before);
      assert.deepEqual(download.state, before);
      assert.deepEqual(install.state, before);
      assert.deepEqual(prepared.state, before);
      assert.equal(harness.sentStates.length, sentBefore);
      assert.isFalse(yield* updates.isActionActive);
      assert.isFalse(yield* updates.isInstallActive);
    }).pipe(Effect.provide(harness.layer));
  });

  it.effect("starts no update pollers", () => {
    const harness = makeHarness();

    return Effect.gen(function* () {
      const updates = yield* DesktopUpdates.DesktopUpdates;
      yield* updates.configure;
      const sentAfterConfigure = harness.sentStates.length;
      yield* TestClock.adjust(Duration.hours(24));
      const state = yield* updates.getState;

      assert.equal(harness.sentStates.length, sentAfterConfigure);
      assert.equal(state.status, "disabled");
      assert.isNull(state.checkedAt);
    }).pipe(Effect.provide(Layer.merge(TestClock.layer(), harness.layer)));
  });

  it.effect("saves the selected channel without enabling updates", () => {
    const harness = makeHarness({ savedChannel: "latest" });

    return Effect.gen(function* () {
      const updates = yield* DesktopUpdates.DesktopUpdates;
      const settings = yield* DesktopAppSettings.DesktopAppSettings;
      yield* updates.configure;
      const state = yield* updates.setChannel("nightly", { minimumVersion: "1.2.5" });
      const saved = yield* settings.get;

      assert.equal(state.channel, "nightly");
      assert.equal(state.status, "disabled");
      assert.isNull(state.availableVersion);
      assert.equal(saved.updateChannel, "nightly");
    }).pipe(Effect.provide(harness.layer));
  });
});
