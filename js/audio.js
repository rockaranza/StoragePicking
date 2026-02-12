/**
 * Beep de éxito (Web Audio API) y vibración para feedback.
 */

function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 800;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.15);
  } catch (_) {
    // Fallback silencioso si no hay AudioContext
  }
}

function vibrateError() {
  if (navigator.vibrate) {
    navigator.vibrate([200, 100, 200]);
  }
}

function vibrateSuccess() {
  if (navigator.vibrate) {
    navigator.vibrate(50);
  }
}

window.playBeep = playBeep;
window.vibrateError = vibrateError;
window.vibrateSuccess = vibrateSuccess;
