// Sound, synthesized live with WebAudio — no audio files, no network. Every sound
// is a short oscillator envelope, created only after the first user gesture so the
// browser's autoplay rules never block the game. All calls are safe before that:
// they simply do nothing until the context exists.
export function createAudio() {
  let context = null;
  let thrustOsc = null;
  let thrustGain = null;
  let lastDockTick = 0;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, volume, slideTo) {
    if (!context) return;
    try {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, context.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + dur);
      gain.gain.setValueAtTime(volume, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + dur);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start();
      osc.stop(context.currentTime + dur);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  return {
    /** Call from any user gesture; unlocks sound for the rest of the visit. */
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    /** A soft click for starting, pausing and confirming. */
    confirm() {
      tone(660, 0.09, 'sine', 0.12);
    },
    /** Rising two-note chime when a scan completes and pays out. */
    discovery() {
      tone(523, 0.14, 'sine', 0.14);
      setTimeout(() => tone(784, 0.22, 'sine', 0.14), 110);
    },
    /** A low shimmer when the monolith is revealed. */
    reveal() {
      tone(196, 0.5, 'triangle', 0.12, 392);
    },
    /** The scan's ticking while it runs; called every step, throttled inside. */
    scanTick(progress) {
      if (!context) return;
      const now = performance.now();
      if (now - lastDockTick < 240) return;
      lastDockTick = now;
      tone(880 + progress * 440, 0.05, 'sine', 0.05);
    },
    /** Refuel clunk, at most twice a second while docked. */
    dockTick() {
      if (!context) return;
      const now = performance.now();
      if (now - lastDockTick < 500) return;
      lastDockTick = now;
      tone(220, 0.08, 'square', 0.05);
    },
    /** A sad descending pair when the mission ends out of fuel or time. */
    missionEnd() {
      tone(392, 0.2, 'triangle', 0.12, 262);
      setTimeout(() => tone(262, 0.35, 'triangle', 0.12, 175), 180);
    },
    /** Continuous engine hum that follows the thrust; call every frame. */
    thrust(on) {
      if (!context) return;
      try {
        if (on && !thrustOsc) {
          thrustOsc = context.createOscillator();
          thrustGain = context.createGain();
          thrustOsc.type = 'sawtooth';
          thrustOsc.frequency.value = 52;
          thrustGain.gain.value = 0;
          thrustOsc.connect(thrustGain);
          thrustGain.connect(context.destination);
          thrustOsc.start();
        }
        if (thrustGain) {
          thrustGain.gain.setTargetAtTime(on ? 0.035 : 0, context.currentTime, 0.08);
        }
        if (!on && thrustOsc) {
          const osc = thrustOsc;
          thrustOsc = null;
          thrustGain = null;
          setTimeout(() => { try { osc.stop(); } catch { /* already stopped */ } }, 300);
        }
      } catch {
        // See tone(): sound never breaks the game.
      }
    },
  };
}
