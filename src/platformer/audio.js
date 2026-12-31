// Retro Web Audio sound effects for the platformer
class RetroAudio {
    constructor() {
        this.ctx = null;
        this.out = null;
        this.nextNote = 0;
        this.note = 0;
        try {
            this.muted = localStorage.getItem('konami_muted') === '1';
        } catch (e) {
            this.muted = false;
        }
    }

    init() {
        if (!this.ctx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) {
                this.ctx = new AudioContext();
                this.out = this.ctx.createGain();
                this.out.gain.value = this.muted ? 0 : 1;
                this.out.connect(this.ctx.destination);
            }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    toggleMute() {
        this.muted = !this.muted;
        if (this.out) this.out.gain.value = this.muted ? 0 : 1;
        try {
            localStorage.setItem('konami_muted', this.muted ? '1' : '0');
        } catch (e) {
            // ignore
        }
    }

    /** One note: from one pitch to another, fading out. */
    blip(type, from, to, length, volume, at = 0) {
        if (!this.ctx) return;
        const start = this.ctx.currentTime + at;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(from, start);
        osc.frequency.exponentialRampToValueAtTime(to, start + length);
        gain.gain.setValueAtTime(volume, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + length);
        osc.connect(gain);
        gain.connect(this.out);
        osc.start(start);
        osc.stop(start + length);
    }

    // Coins and bugs climb a scale as the combo grows
    comboPitch(combo) {
        const scale = [0, 2, 4, 7, 9];
        const step = Math.min(combo, 15);
        return 523.25 * 2 ** ((scale[step % 5] + 12 * Math.floor(step / 5)) / 12);
    }

    playCoin(combo) {
        const f = this.comboPitch(combo);
        this.blip('square', f, f, 0.05, 0.05);
        this.blip('square', f * 1.5, f * 1.5, 0.12, 0.05, 0.05);
    }

    playKill(combo) {
        const f = this.comboPitch(combo) / 2;
        this.blip('square', f * 2, f / 2, 0.12, 0.12);
        this.blip('triangle', f * 2, f * 2, 0.18, 0.14, 0.06);
    }

    playDash() {
        this.blip('sawtooth', 700, 120, 0.14, 0.07);
    }

    playSpring() {
        this.blip('sine', 180, 900, 0.22, 0.2);
    }

    playBreak() {
        this.blip('sawtooth', 160, 45, 0.14, 0.16);
        this.blip('square', 320, 70, 0.08, 0.08);
    }

    playBlast() {
        this.blip('sawtooth', 130, 28, 0.4, 0.3);
        this.blip('square', 75, 30, 0.3, 0.22);
        this.blip('triangle', 420, 50, 0.16, 0.16);
    }

    playPower() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.blip('square', f, f, 0.09, 0.07, i * 0.06));
    }

    /** The tune, a note at a time. Called on every step of play, so it stops when the game does. */
    tickMusic(stage) {
        if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
        const now = this.ctx.currentTime;
        if (now < this.nextNote - 0.05) return;
        const beat = Math.max(0.13, 0.18 - stage * 0.006);
        this.nextNote = Math.max(now, this.nextNote) + beat;
        const i = this.note++;
        const root = [0, 0, -4, -2][Math.floor(i / 16) % 4];
        const hz = (n) => 220 * 2 ** ((n + root) / 12);
        const tune = [12, null, 15, 12, 19, null, 17, 15, 12, null, 10, 12, 15, null, 10, null];
        if (i % 4 === 0 || i % 16 === 14) this.blip('triangle', hz(-12), hz(-12), beat * 1.8, 0.12);
        const n = tune[i % 16];
        if (n !== null) this.blip('square', hz(n), hz(n), beat * 1.3, 0.018);
        if (i % 4 === 2) this.blip('square', 5000, 3000, 0.02, 0.008);
    }

    playJump() {
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(450, now + 0.12);

        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

        osc.connect(gain);
        gain.connect(this.out);

        osc.start(now);
        osc.stop(now + 0.12);
    }

    playDoubleJump() {
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(680, now + 0.14);

        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

        osc.connect(gain);
        gain.connect(this.out);

        osc.start(now);
        osc.stop(now + 0.14);
    }

    playLand() {
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(90, now);
        osc.frequency.exponentialRampToValueAtTime(40, now + 0.06);

        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

        osc.connect(gain);
        gain.connect(this.out);

        osc.start(now);
        osc.stop(now + 0.06);
    }

    playFall() {
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(50, now + 0.25);

        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

        osc.connect(gain);
        gain.connect(this.out);

        osc.start(now);
        osc.stop(now + 0.25);
    }

    playMilestone() {
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(987.77, now);
        osc.frequency.setValueAtTime(1318.51, now + 0.08);

        gain.gain.setValueAtTime(0.14, now);
        gain.gain.setValueAtTime(0.14, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

        osc.connect(gain);
        gain.connect(this.out);

        osc.start(now);
        osc.stop(now + 0.24);
    }

    playVictory() {
        this.init();
        if (!this.ctx) return;

        // Triumphant 4-note victory arpeggio: C5 -> E5 -> G5 -> C6
        const notes = [
            { f: 523.25, d: 0.12, t: 0 },
            { f: 659.25, d: 0.12, t: 0.12 },
            { f: 783.99, d: 0.12, t: 0.24 },
            { f: 1046.50, d: 0.40, t: 0.36 }
        ];

        notes.forEach(({ f, d, t }) => {
            const now = this.ctx.currentTime + t;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(f, now);

            gain.gain.setValueAtTime(0.18, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + d);

            osc.connect(gain);
            gain.connect(this.out);

            osc.start(now);
            osc.stop(now + d);
        });
    }
}

export const sound = new RetroAudio();

