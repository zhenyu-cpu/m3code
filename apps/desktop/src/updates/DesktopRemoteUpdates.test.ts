import type {
  DesktopHostCancelDesktopUpdate,
  DesktopHostCommitDesktopUpdate,
  DesktopHostRequestDesktopUpdate,
} from "@t3tools/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";

import * as DesktopHostMonitor from "../hostMonitor/DesktopHostMonitor.ts";
import * as DesktopRemoteUpdates from "./DesktopRemoteUpdates.ts";

describe("DesktopRemoteUpdates", () => {
  it.effect(
    "does not consume remote requests or publish reports: updates disabled in this fork",
    () =>
      Effect.gen(function* () {
        const requests = yield* Queue.unbounded<DesktopHostRequestDesktopUpdate>();
        const commits = yield* Queue.unbounded<DesktopHostCommitDesktopUpdate>();
        const cancellations = yield* Queue.unbounded<DesktopHostCancelDesktopUpdate>();
        let reports = 0;

        const publisher = DesktopHostMonitor.DesktopHostMonitor.of({
          latest: Effect.succeedNone,
          changes: Stream.empty,
          encoded: Stream.empty,
          handleControlForSource: () => Effect.void,
          removeControlSource: () => Effect.void,
          publishUpdateReport: () =>
            Effect.sync(() => {
              reports += 1;
            }),
          updateRequests: Stream.fromQueue(requests),
          updateCommits: Stream.fromQueue(commits),
          updateCancellations: Stream.fromQueue(cancellations),
        });

        yield* Queue.offer(requests, {
          version: 1,
          type: "requestDesktopUpdate",
          requestId: "req-1",
        });
        yield* DesktopRemoteUpdates.listen.pipe(
          Effect.provideService(DesktopHostMonitor.DesktopHostMonitor, publisher),
        );

        assert.equal(yield* Queue.size(requests), 1);
        assert.equal(yield* Queue.size(commits), 0);
        assert.equal(yield* Queue.size(cancellations), 0);
        assert.equal(reports, 0);
      }),
  );
});
