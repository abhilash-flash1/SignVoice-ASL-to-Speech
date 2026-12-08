let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined" || !("AudioContext" in window)) return null;
  audioContext ??= new window.AudioContext();
  return audioContext;
}

/** Call directly from the Start button gesture so later beeps are permitted. */
export async function prepareLetterFeedbackAudio(): Promise<void> {
  try {
    const context = getAudioContext();
    if (context?.state === "suspended") await context.resume();
  } catch {
    // Visual confirmation remains available if the device blocks audio.
  }
}

/** A brief, quiet confirmation tone for a letter accepted into the buffer. */
export async function playLetterCommitBeep(): Promise<void> {
  try {
    const context = getAudioContext();
    if (!context) return;
    if (context.state === "suspended") await context.resume();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(880, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.12);
  } catch {
    // Never interrupt recognition because audio feedback is unavailable.
  }
}
