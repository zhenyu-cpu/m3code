import {
  ServerNpmReleaseError,
  type ServerNpmRelease,
  type ServerNpmReleaseInput,
} from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";

import { REMOTE_UPDATES_DISABLED_MESSAGE } from "./selfUpdate.ts";

export class NpmRelease extends Context.Service<
  NpmRelease,
  {
    readonly get: (
      input: ServerNpmReleaseInput,
    ) => Effect.Effect<ServerNpmRelease | null, ServerNpmReleaseError>;
  }
>()("t3/cloud/npmRelease") {}

// Release registry lookups are unavailable in this fork; no npm process or HTTP request runs.
export const make = () =>
  Effect.succeed(
    NpmRelease.of({
      get: Effect.fn("NpmRelease.get")((_input) =>
        Effect.fail(new ServerNpmReleaseError({ reason: REMOTE_UPDATES_DISABLED_MESSAGE })),
      ),
    }),
  );
