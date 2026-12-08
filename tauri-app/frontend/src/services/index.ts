/**
 * SignVoice — API adapter selector (INTEGRATION POINT)
 * ============================================================
 *
 * This file is the ONLY place that decides which adapter the UI uses.
 *
 * Today it exports a `MockSignVoiceApi` so the frontend can be previewed
 * without the offline Python ML service. When the real backend is ready,
 * implement an `HttpSignVoiceApi` against the same `SignVoiceApi`
 * interface (see ./types.ts) and change the export below. No screen or
 * component imports the concrete adapter — they import `signVoiceApi`
 * from here.
 *
 * INTEGRATION POINT — not a visual file.
 */

import { HttpSignVoiceApi } from "./httpAdapter";
import type { SignVoiceApi } from "./types";

/**
 * Active adapter. Swap this single line to switch backends.
 *   import { HttpSignVoiceApi } from "./httpAdapter";
 *   export const signVoiceApi: SignVoiceApi = new HttpSignVoiceApi();
 */
export const signVoiceApi: SignVoiceApi = new HttpSignVoiceApi();

export type { SignVoiceApi } from "./types";
export * from "./types";
