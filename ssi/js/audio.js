// Sons du simulateur (Web Audio, aucun fichier) :
// - buzzer de la centrale : bips courts (alarme restreinte, dérangement) ;
// - signal d'évacuation : son bitonal inspiré du signal normalisé français NF S 32-001
//   (554 Hz pendant 100 ms puis 440 Hz pendant 400 ms, en boucle).
export class Sounds {
  constructor() { this.ctx = null; this.muted = localStorage.getItem('ssi-mute') === '1'; this.mode = null; this.timer = null; }

  unlock() {
    if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) this.ctx = new AC(); }
    this.ctx?.resume?.();
  }

  setMuted(m) { this.muted = m; localStorage.setItem('ssi-mute', m ? '1' : '0'); if (m) this.stop(); }

  tone(freq, start, dur, vol = 0.12, type = 'square') {
    const c = this.ctx; if (!c) return;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.01);
    g.gain.setValueAtTime(vol, start + dur - 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g).connect(c.destination); o.start(start); o.stop(start + dur + 0.02);
  }

  // mode : null | 'buzzer' | 'evac'
  set(mode) {
    if (this.muted || !this.ctx) mode = null;
    if (mode === this.mode) return;
    this.stop(); this.mode = mode;
    if (!mode) return;
    const cycle = () => {
      const t = this.ctx.currentTime + 0.02;
      if (this.mode === 'evac') { for (let i = 0; i < 2; i++) { this.tone(554, t + i * 0.5, 0.1, 0.14); this.tone(440, t + i * 0.5 + 0.1, 0.4, 0.14); } }
      else if (this.mode === 'buzzer') { this.tone(2400, t, 0.12, 0.05, 'sine'); this.tone(2400, t + 0.5, 0.12, 0.05, 'sine'); }
    };
    cycle(); this.timer = setInterval(cycle, 1000);
  }

  stop() { clearInterval(this.timer); this.timer = null; this.mode = null; }
}
