/**
 * DesktopUpdatePolicy - what the administrator's managed policy allows the desktop updater to do.
 * Updates are disabled in this fork; the policy no longer supplies an updater feed or enables any
 * check/download/install path.
 *
 * @module DesktopUpdatePolicy
 */
import {
  managedUpdatesMessage,
  type ManagedPolicyDocument,
  type ManagedUpdatesMode,
} from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as DesktopManagedPolicy from "../app/DesktopManagedPolicy.ts";
import * as DesktopObservability from "../app/DesktopObservability.ts";

export interface UpdatePolicy {
  readonly mode: ManagedUpdatesMode;
  readonly allowNightly: boolean;
  /** Why the updater is restricted, shown in place of update actions; `null` when unmanaged. */
  readonly message: string | null;
}

export class DesktopUpdatePolicy extends Context.Service<DesktopUpdatePolicy, UpdatePolicy>()(
  "@t3tools/desktop/updates/DesktopUpdatePolicy",
) {}

const unmanagedUpdatePolicy: UpdatePolicy = {
  mode: "auto",
  allowNightly: true,
  message: null,
};

function resolveUpdatePolicy(document: ManagedPolicyDocument | undefined): UpdatePolicy {
  const updates = document?.limits?.updates;
  if (document === undefined || updates === undefined) return unmanagedUpdatePolicy;
  return {
    mode: updates.mode,
    allowNightly: updates.allowNightly ?? true,
    message: managedUpdatesMessage(document.organization),
  };
}

const { logInfo, logError } = DesktopObservability.makeComponentLogger("desktop-update-policy");

const make = Effect.gen(function* () {
  return yield* (yield* DesktopManagedPolicy.DesktopManagedPolicy).read.pipe(
    Effect.map((found) => resolveUpdatePolicy(found?.document)),
    Effect.tap((policy) =>
      policy.message === null
        ? Effect.void
        : logInfo("managed policy restricts updates", {
            mode: policy.mode,
            allowNightly: policy.allowNightly,
          }),
    ),
    Effect.catchTags({
      ManagedPolicyFileError: (error) =>
        logError("updates are off because the managed policy cannot be used", {
          path: error.path,
          reason: error.reason,
        }).pipe(
          Effect.as<UpdatePolicy>({
            mode: "off",
            allowNightly: false,
            message: `Updates are off because M3 Code cannot use the managed policy at ${error.path}. Contact your administrator.`,
          }),
        ),
    }),
  );
});

export const layer = Layer.effect(DesktopUpdatePolicy, make);
