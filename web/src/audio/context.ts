let context: AudioContext | null = null;

/** The one audio clock everything plays on. Call it from a click, or the browser keeps it silent. */
export function getAudio(): AudioContext {
  context ??= new AudioContext({ latencyHint: 'interactive' });
  if (context.state !== 'running') void context.resume();
  return context;
}
