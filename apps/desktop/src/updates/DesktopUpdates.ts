import type {
  DesktopUpdateActionResult,
  DesktopUpdateChannel,
  DesktopUpdateCheckResult,
  DesktopUpdateState,
} from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as PubSub from "effect/PubSub";
import * as Ref from "effect/Ref";
import type * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";

import * as DesktopEnvironment from "../app/DesktopEnvironment.ts";
import * as DesktopState from "../app/DesktopState.ts";
import * as ElectronWindow from "../electron/ElectronWindow.ts";
import * as IpcChannels from "../ipc/channels.ts";
import * as DesktopAppSettings from "../settings/DesktopAppSettings.ts";
import { createInitialDesktopUpdateState } from "./updateMachine.ts";

export const DESKTOP_UPDATES_DISABLED_REASON = "Updates are disabled in this fork.";

export interface DesktopPreparedUpdateInstallResult extends DesktopUpdateActionResult {
  readonly failed: boolean;
}

/**
 * Updates are disabled in this fork: there is no feed, poller, check, download or install path.
 * The service shape remains so unchanged IPC, menu and recovery callers still compile; every
 * update action returns a refused result and the state stays disabled.
 */
export class DesktopUpdates extends Context.Service<
  DesktopUpdates,
  {
    readonly getState: Effect.Effect<DesktopUpdateState>;
    readonly isActionActive: Effect.Effect<boolean>;
    readonly isInstallActive: Effect.Effect<boolean>;
    readonly subscribe: Effect.Effect<
      {
        readonly latest: DesktopUpdateState;
        readonly changes: Stream.Stream<DesktopUpdateState>;
      },
      never,
      Scope.Scope
    >;
    readonly emitState: Effect.Effect<void>;
    readonly disabledReason: Effect.Effect<Option.Option<string>>;
    readonly configure: Effect.Effect<void>;
    readonly setChannel: (
      channel: DesktopUpdateChannel,
      options?: { readonly minimumVersion?: string | undefined },
    ) => Effect.Effect<DesktopUpdateState>;
    readonly check: (
      reason: string,
      options?: { readonly allowDowngrade?: boolean },
    ) => Effect.Effect<DesktopUpdateCheckResult>;
    readonly download: Effect.Effect<DesktopUpdateActionResult>;
    readonly install: Effect.Effect<DesktopUpdateActionResult>;
    readonly installPrepared: (
      expectedVersion: string,
    ) => Effect.Effect<DesktopPreparedUpdateInstallResult>;
  }
>()("@t3tools/desktop/updates/DesktopUpdates") {}

/** @public */
export const make = Effect.gen(function* () {
  const environment = yield* DesktopEnvironment.DesktopEnvironment;
  const desktopState = yield* DesktopState.DesktopState;
  const desktopSettings = yield* DesktopAppSettings.DesktopAppSettings;
  const electronWindow = yield* ElectronWindow.ElectronWindow;

  const stateChanges = yield* PubSub.sliding<DesktopUpdateState>(16);
  const initialState = createInitialDesktopUpdateState(
    environment.appVersion,
    environment.runtimeInfo,
    environment.defaultDesktopSettings.updateChannel,
  );
  const stateRef = yield* Ref.make<DesktopUpdateState>({
    ...initialState,
    message: DESKTOP_UPDATES_DISABLED_REASON,
  });

  const setState = (state: DesktopUpdateState): Effect.Effect<void> =>
    Ref.set(stateRef, state).pipe(
      Effect.andThen(PubSub.publish(stateChanges, state)),
      Effect.andThen(electronWindow.sendAll(IpcChannels.UPDATE_STATE_CHANNEL, state)),
    );

  const refusedAction: Effect.Effect<DesktopUpdateActionResult> = Ref.get(stateRef).pipe(
    Effect.map((state) => ({ accepted: false, completed: false, state })),
  );
  const refusedPrepared: Effect.Effect<DesktopPreparedUpdateInstallResult> = Ref.get(stateRef).pipe(
    Effect.map((state) => ({ accepted: false, completed: false, failed: false, state })),
  );

  return DesktopUpdates.of({
    getState: Ref.get(stateRef),
    isActionActive: Effect.succeed(false),
    isInstallActive: Effect.succeed(false),
    subscribe: Effect.gen(function* () {
      const subscription = yield* PubSub.subscribe(stateChanges);
      const latest = yield* Ref.get(stateRef);
      return { latest, changes: Stream.fromSubscription(subscription) };
    }),
    emitState: Ref.get(stateRef).pipe(
      Effect.flatMap((state) => electronWindow.sendAll(IpcChannels.UPDATE_STATE_CHANNEL, state)),
    ),
    disabledReason: Effect.succeedSome(DESKTOP_UPDATES_DISABLED_REASON),
    configure: Effect.gen(function* () {
      yield* Ref.set(desktopState.canInstallUpdates, false);
      const settings = yield* desktopSettings.get;
      yield* setState({
        ...(yield* Ref.get(stateRef)),
        channel: settings.updateChannel,
      });
    }),
    setChannel: Effect.fn("DesktopUpdates.setChannel")(function* (channel: DesktopUpdateChannel) {
      yield* desktopSettings.setUpdateChannel(channel).pipe(Effect.ignore);
      const state = yield* Ref.get(stateRef);
      const nextState = { ...state, channel };
      yield* setState(nextState);
      return nextState;
    }),
    check: Effect.fn("DesktopUpdates.check")(function* () {
      const state = yield* Ref.get(stateRef);
      return { checked: false, state };
    }),
    download: refusedAction,
    install: refusedAction,
    installPrepared: Effect.fn("DesktopUpdates.installPrepared")(function* () {
      return yield* refusedPrepared;
    }),
  });
});

export const layer = Layer.effect(DesktopUpdates, make);
