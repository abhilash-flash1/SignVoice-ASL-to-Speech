import type { TextBuffer } from "@/services/types";

/**
 * Keep unspaced letter sequences together for names/words. Explicit spaces
 * divide groups; a one-letter group stays uppercase so TTS reads it as a letter.
 */
export function letterSpeechText(tokens: TextBuffer["tokens"]): string {
  const groups: string[] = [];
  let current = "";

  const finishGroup = () => {
    if (!current) return;
    groups.push(current.length === 1 ? current.toUpperCase() : current.toLowerCase());
    current = "";
  };

  for (const token of tokens) {
    if (token.kind === "space") {
      finishGroup();
    } else if (token.kind === "letter") {
      current += token.value;
    }
  }
  finishGroup();

  return groups.join(" ");
}
