import { getPref, setPref } from "../prefs";

export type Command = "claimCheck" | "derivation" | "readThrough";

/** Defaults are deliberately terse; users can rewrite them in Settings → AI Features. */
export const DEFAULT_PROMPTS: Record<Command, string> = {
  claimCheck:
    "Check if this claim from a paper is still current. Search the web for the newest results. " +
    "Reply in at most 2 short sentences: current best result, who, year. Say if it still stands. " +
    "Use $...$ for math. No preamble.",
  derivation:
    "Derive the claim. Stick to the math: LaTeX with $...$ inline and $$...$$ display. " +
    "Use as few words as possible. No preamble or summary.",
  readThrough:
    "Annotate this paper. Pick only what is truly important: subtle nuances, hidden assumptions, " +
    "and claims whose status may have changed (web-search those). At most {maxNotes} items, fewer is fine. " +
    'Return only a JSON array: [{"quote": "exact 5-25 word fragment copied from the paper", ' +
    '"kind": "nuance" or "claim", "note": "1-2 short sentences, $...$ for math; claims end with one source URL"}].',
};

export function getPrompt(cmd: Command): string {
  const custom = getPref<string>(`prompt.${cmd}`);
  return custom && custom.trim() ? custom : DEFAULT_PROMPTS[cmd];
}

export function resetPrompt(cmd: Command): void {
  setPref(`prompt.${cmd}`, "");
}
