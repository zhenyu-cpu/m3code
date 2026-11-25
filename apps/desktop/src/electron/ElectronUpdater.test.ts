import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import * as ElectronUpdater from "./ElectronUpdater.ts";

describe("ElectronUpdater", () => {
  it.effect("exposes no updater operations: updates disabled in this fork", () =>
    Effect.sync(() => {
      assert.deepEqual(Object.keys(ElectronUpdater.make), []);
      assert.isDefined(ElectronUpdater.layer);
    }),
  );
});
