import * as Context from "effect/Context";
import * as Layer from "effect/Layer";

/**
 * Updates are disabled in this fork. The updater service has no operations: there is no feed URL,
 * no check/download/install entry, no event stream and no updater library import. The empty tag
 * stays only so unchanged layer wiring compiles.
 */
export class ElectronUpdater extends Context.Service<ElectronUpdater, Record<string, never>>()(
  "@t3tools/desktop/electron/ElectronUpdater",
) {}

/** @public */
export const make = ElectronUpdater.of({});

export const layer = Layer.succeed(ElectronUpdater, make);
