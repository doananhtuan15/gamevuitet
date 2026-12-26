'use strict';
/* Âm thanh (tổng hợp + giọng gọi số), pháo giấy, biểu cảm, cánh hoa. */
const FX = (() => {
  let ac, voiceBuf, voiceMap, voiceRaw, voiceSrc;
  const on = () => { try { return localStorage.getItem('tet_sound') !== 'off'; } catch { return true; } };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function ctx() {
    if (!ac) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
      ac = new C();
    }
    return ac;
  }
  // điện thoại chỉ cho phát tiếng sau khi người dùng chạm màn hình
  async function unlock() {
    const c = ctx();
    if (!c) return;
    if (c.state !== 'running') await c.resume().catch(() => {});
    decode();
  }
  for (const ev of ['pointerdown', 'touchend', 'keydown']) document.addEventListener(ev, unlock, { passive: true });
  function loadVoice() {
    if (voiceMap) return;
    voiceMap = {};
    Promise.all([fetch('voice.json').then(r => r.json()), fetch('voice.mp3').then(r => r.arrayBuffer())])
      .then(([m, b]) => { voiceMap = m; voiceRaw = b; decode(); }).catch(() => { voiceMap = null; });
  }
  function decode() {
    if (!ac || !voiceRaw) return;
    const raw = voiceRaw; voiceRaw = null;
    ac.decodeAudioData(raw, b => { voiceBuf = b; }, () => {});
  }
  function say(key) {
    if (!on() || !voiceBuf || !voiceMap[key] || ac.state !== 'running') return false;
    try { voiceSrc?.stop(); } catch {}
    voiceSrc = ac.createBufferSource(); voiceSrc.buffer = voiceBuf; voiceSrc.connect(ac.destination);
    voiceSrc.start(0, ...voiceMap[key]);
    return true;
  }
  function tone(freq, at, dur, type = 'sine', vol = .15, to) {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
  }
  const SFX = {
    hop: () => tone(520, 0, .09, 'triangle', .2, 760),
    dice: () => { for (let i = 0; i < 9; i++) tone(150 + Math.random() * 500, i * .085, .04, 'square', .07); },
    exit: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .08, .18, 'triangle')),
    kick: () => { tone(500, 0, .45, 'sawtooth', .2, 60); tone(90, 0, .3, 'square', .2); },
    card: () => tone(1800, 0, .05, 'square', .06, 300),
    coin: () => { tone(988, 0, .1, 'square', .08); tone(1319, .09, .3, 'square', .08); },
    win: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i * .13, .25, 'triangle', .2)),
    lose: () => [392, 330, 262].forEach((f, i) => tone(f, i * .2, .3, 'sine')),
    tick: () => tone(1200, 0, .06, 'sine', .15),
    turn: () => { tone(880, 0, .12); tone(1175, .12, .2); navigator.vibrate?.(120); },
    stone: () => tone(300 + Math.random() * 100, 0, .06, 'triangle', .2),
  };
  function sfx(name) { if (on() && ac && ac.state === 'running') SFX[name]?.(); }

  function confetti(chars) {
    if (still) return;
    const colors = ['#f7cf73', '#e53935', '#ff8a65', '#43a047', '#1e88e5', '#fff'];
    for (let i = 0; i < 90; i++) {
      const p = document.createElement('i');
      p.className = 'confetti';
      if (chars) { p.textContent = chars[i % chars.length]; p.style.fontSize = '22px'; } else p.style.background = colors[i % colors.length];
      p.style.left = Math.random() * 100 + 'vw';
      p.style.animationDelay = Math.random() * .6 + 's';
      p.style.animationDuration = 2 + Math.random() * 2 + 's';
      document.body.append(p);
      setTimeout(() => p.remove(), 5000);
    }
  }
  function float(emoji, name) {
    const d = document.createElement('div');
    d.className = 'floater';
    d.style.left = 10 + Math.random() * 70 + 'vw';
    d.textContent = emoji;
    const s = document.createElement('small'); s.textContent = name; d.append(s);
    document.body.append(d);
    setTimeout(() => d.remove(), 2600);
  }
  if (!still) {
    const box = document.getElementById('petals');
    for (let i = 0; i < 16; i++) {
      const p = document.createElement('i');
      p.style.cssText = `left:${Math.random() * 100}vw;animation-delay:-${Math.random() * 14}s;animation-duration:${9 + Math.random() * 9}s;background:${i % 2 ? '#ffd54f' : '#f8a5b8'}`;
      box.append(p);
    }
  }
  return { loadVoice, say, sfx, confetti, float, still, ready: () => ac?.state === 'running' && !!voiceBuf };
})();
