import * as Effect from "effect/Effect";

/**
 * Remote update requests, commits, cancellations and status streams are gone:
 * updates disabled in this fork. Kept as an empty listener so unchanged startup code compiles.
 */
export const listen: Effect.Effect<void> = Effect.void;
