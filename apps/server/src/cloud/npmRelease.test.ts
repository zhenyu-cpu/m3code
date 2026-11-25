import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import * as NpmRelease from "./npmRelease.ts";
import { REMOTE_UPDATES_DISABLED_MESSAGE } from "./selfUpdate.ts";

it.effect("refuses npm and registry release lookups without running a process", () =>
  Effect.gen(function* () {
    const service = yield* NpmRelease.make();
    for (const spec of ["latest", "nightly", "1.1.0"] as const) {
      const error = yield* service.get({ spec }).pipe(Effect.flip);
      expect(error.reason).toBe(REMOTE_UPDATES_DISABLED_MESSAGE);
    }
  }),
);
