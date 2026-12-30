/**
 * The shape a workflow form action returns, kept out of actions.ts because a
 * `'use server'` module may export only async functions (Next's rule). Shared
 * by the actions and the client forms that bind to them.
 */

/** The state a workflow form shows after a submit. */
export type ActionState = { error: string | null; ok: boolean };

/** The initial, pre-submit state. */
export const idle: ActionState = { error: null, ok: false };
