export class AudioSystem {
  constructor() {
    this.settings = { music: true, sfx: true, volume: 70 };
    this.sounds = {};
    this.music = null;
    this.musicSource = null;
    this.files = {};
    this.available = new Set();
    this.loadPromise = Promise.resolve();
    this.context = null;
  }

  updateSettings(settings) {
    this.settings = { ...this.settings, ...settings };
    if (this.music) this.music.volume = this.settings.volume / 100 * 0.35;
  }

  load() {
    this.loadPromise = (async () => {
      for (const [name, src] of Object.entries(this.files)) {
        const audio = new Audio(src);
        audio.preload = "none";
        this.sounds[name] = audio;
      }
      if (this.musicSource) this.available.add("music");
    })();
  }

  play(name) {
    if (!this.settings.sfx) return;
    if (this.sounds[name]) {
      const sound = this.sounds[name].cloneNode();
      sound.volume = this.settings.volume / 100;
      sound.play().catch(() => {});
      return;
    }
    this.playSynth(name);
  }

  playMusic() {
    if (!this.settings.music || this.settings.volume <= 0) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      if (!this.context) this.context = new AudioContextClass();
      if (this.context.state === "suspended") this.context.resume().catch(() => {});
      if (this.musicTimer) return;
      const notes = [55, 82.41, 110, 82.41, 65.41, 98, 130.81, 98];
      let step = 0;
      const playStep = () => {
        if (!this.settings.music || this.context.state === "closed") return;
        const now = this.context.currentTime;
        const osc = this.context.createOscillator();
        const gain = this.context.createGain();
        osc.type = step % 4 === 0 ? "triangle" : "sine";
        osc.frequency.value = notes[step % notes.length];
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, this.settings.volume / 100 * 0.035), now + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
        osc.connect(gain); gain.connect(this.context.destination);
        osc.start(now); osc.stop(now + 0.3); step++;
      };
      playStep();
      this.musicTimer = window.setInterval(playStep, 300);
    } catch (error) { console.warn("Unable to start synthesized music.", error); }
  }

  playSynth(name) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass || this.settings.volume <= 0) return;
    try {
      if (!this.context) this.context = new AudioContextClass();
      if (this.context.state === "suspended") this.context.resume().catch(() => {});

      const presets = {
        menu: [680, 920, 0.045, "sine"],
        punch: [190, 95, 0.07, "triangle"],
        punchHit: [145, 58, 0.11, "triangle"],
        kick: [130, 65, 0.11, "sawtooth"],
        kickHit: [105, 42, 0.15, "sawtooth"],
        special: [420, 100, 0.2, "square"],
        specialHit: [280, 65, 0.19, "triangle"],
        hit: [125, 55, 0.12, "sine"],
        block: [520, 230, 0.09, "square"],
        jump: [260, 440, 0.1, "sine"],
        victory: [440, 660, 0.24, "triangle"]
      };
      const [startFrequency, endFrequency, duration, type] = presets[name] || presets.hit;
      const now = this.context.currentTime;
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(startFrequency, now);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), now + duration);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, this.settings.volume / 100 * 0.16), now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain);
      gain.connect(this.context.destination);
      oscillator.start(now);
      oscillator.stop(now + duration + 0.01);
    } catch (error) {
      console.warn("Unable to play the synthesized combat sound.", error);
    }
  }

  async startMusic() {
    if (!this.settings.music) return;
    if (!this.musicSource) { this.playMusic(); return; }
    await this.loadPromise;
    if (!this.available.has("music")) return;
    if (!this.music) {
      this.music = new Audio(this.musicSource);
      this.music.loop = true;
    }
    this.music.volume = this.settings.volume / 100 * 0.35;
    this.music.play().catch(() => {});
  }

  stopMusic() {
    if (this.music) this.music.pause();
    if (this.musicTimer) { window.clearInterval(this.musicTimer); this.musicTimer = null; }
  }
}
