export class AudioEngine {
  muted = false;
  private ac?: AudioContext;
  private eng?: OscillatorNode;
  private engG?: GainNode;
  private master?: GainNode;
  private noise?: AudioBuffer;

  resume(): void {
    if (this.ac) {
      void this.ac.resume();
      return;
    }
    const ac = new AudioContext();
    this.ac = ac;
    const master = ac.createGain();
    this.master = master;
    master.gain.value = this.muted ? 0 : 1;
    master.connect(ac.destination);
    const filter = ac.createBiquadFilter();
    filter.frequency.value = 500;
    const engG = ac.createGain();
    this.engG = engG;
    engG.gain.value = 0;
    const eng = ac.createOscillator();
    this.eng = eng;
    eng.type = 'sawtooth';
    eng.connect(filter).connect(engG).connect(master);
    eng.start();

    const noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
    this.noise = noise;
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  tone(f0: number, f1: number, dur: number, type: OscillatorType = 'sine', vol = .2, at = 0): void {
    if (!this.ac || !this.master) return;
    const o = this.ac.createOscillator();
    const g = this.ac.createGain();
    const t = this.ac.currentTime + at;
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur);
  }

  whoosh(dur: number, f0: number, f1: number, vol: number): void {
    if (!this.ac || !this.master || !this.noise) return;
    const s = this.ac.createBufferSource();
    const f = this.ac.createBiquadFilter();
    const g = this.ac.createGain();
    const t = this.ac.currentTime;
    s.buffer = this.noise;
    f.type = 'bandpass';
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start();
    s.stop(t + dur);
  }

  silence(): void {
    if (!this.ac || !this.engG) return;
    this.engG.gain.setTargetAtTime(0, this.ac.currentTime, .05);
  }

  updateEngine(speedAbs: number, gas: boolean, playing: boolean, fuelOk: boolean): void {
    if (!this.ac || !this.eng || !this.engG) return;
    this.eng.frequency.setTargetAtTime(45 + (speedAbs % 11) * 5 + speedAbs * 2.5 + (gas ? 20 : 0), this.ac.currentTime, .05);
    this.engG.gain.setTargetAtTime(playing && fuelOk ? (gas ? .12 : .06) : 0, this.ac.currentTime, .1);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 1;
  }
}
