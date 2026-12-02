// Synthesised sound effects, live with WebAudio: no audio files, no network. The context is
// created on the first user gesture, so the page stays silent until play starts.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext ?? window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') void context.resume();
    return context;
  }

  function blip(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
    paddle() { blip(220, 0.07, 'square', 0.12, 330); },
    brick(combo) { blip(440 + Math.min(combo, 5) * 90, 0.09, 'triangle', 0.16, 660 + Math.min(combo, 5) * 90); },
    power() { blip(520, 0.12, 'sine', 0.18, 1040); },
    life() { blip(660, 0.2, 'sine', 0.18, 1320); },
    lost() { blip(320, 0.35, 'sawtooth', 0.14, 90); },
    wave() { blip(392, 0.12, 'triangle', 0.16, 784); setTimeout(() => blip(523, 0.16, 'triangle', 0.16, 1046), 110); },
    over() { blip(392, 0.3, 'sawtooth', 0.14, 98); setTimeout(() => blip(262, 0.5, 'sawtooth', 0.14, 65), 260); },
  };
}
