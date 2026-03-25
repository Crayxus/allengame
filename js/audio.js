// ===== Web Audio Sound Effects (No external files needed) =====
class SFX {
    constructor() {
        this.ctx = null;
        this.enabled = true;
        this.volume = 0.3;
    }

    _ensure() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    // Generate sounds programmatically using Web Audio API
    play(type) {
        if (!this.enabled) return;
        this._ensure();

        switch (type) {
            case 'click': this._click(); break;
            case 'buy': this._buy(); break;
            case 'place': this._place(); break;
            case 'merge': this._merge(); break;
            case 'hit': this._hit(); break;
            case 'crit': this._crit(); break;
            case 'skill': this._skill(); break;
            case 'death': this._death(); break;
            case 'win': this._win(); break;
            case 'lose': this._lose(); break;
            case 'round': this._roundStart(); break;
            case 'pickup': this._pickup(); break;
            case 'drop': this._drop(); break;
            case 'error': this._error(); break;
        }
    }

    _makeOsc(freq, type, duration, vol = this.volume) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    _makeNoise(duration, vol = this.volume * 0.5) {
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.max(0, 1 - i / bufferSize);
        }
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        const gain = this.ctx.createGain();
        gain.gain.value = vol;
        source.connect(gain);
        gain.connect(this.ctx.destination);
        source.start();
    }

    _click() {
        this._makeOsc(800, 'sine', 0.08, this.volume * 0.3);
    }

    _buy() {
        this._makeOsc(500, 'sine', 0.1);
        setTimeout(() => this._makeOsc(700, 'sine', 0.1), 50);
        setTimeout(() => this._makeOsc(900, 'sine', 0.15), 100);
    }

    _place() {
        this._makeOsc(400, 'sine', 0.1);
        setTimeout(() => this._makeOsc(600, 'sine', 0.15), 60);
    }

    _merge() {
        // Ascending sparkle
        this._makeOsc(400, 'sine', 0.1, this.volume * 0.4);
        setTimeout(() => this._makeOsc(600, 'sine', 0.1, this.volume * 0.4), 80);
        setTimeout(() => this._makeOsc(800, 'sine', 0.1, this.volume * 0.5), 160);
        setTimeout(() => this._makeOsc(1200, 'sine', 0.3, this.volume * 0.6), 240);
        setTimeout(() => this._makeOsc(1600, 'triangle', 0.4, this.volume * 0.3), 320);
    }

    _hit() {
        this._makeNoise(0.08, this.volume * 0.3);
        this._makeOsc(200, 'square', 0.06, this.volume * 0.2);
    }

    _crit() {
        this._makeNoise(0.12, this.volume * 0.5);
        this._makeOsc(300, 'sawtooth', 0.1, this.volume * 0.3);
        setTimeout(() => this._makeOsc(150, 'square', 0.08, this.volume * 0.2), 50);
    }

    _skill() {
        this._makeOsc(600, 'sine', 0.15, this.volume * 0.4);
        this._makeOsc(900, 'triangle', 0.2, this.volume * 0.3);
        setTimeout(() => {
            this._makeOsc(1200, 'sine', 0.3, this.volume * 0.3);
            this._makeNoise(0.15, this.volume * 0.2);
        }, 100);
    }

    _death() {
        this._makeOsc(300, 'sawtooth', 0.15, this.volume * 0.3);
        setTimeout(() => this._makeOsc(150, 'sawtooth', 0.3, this.volume * 0.3), 100);
    }

    _win() {
        const notes = [523, 659, 784, 1047]; // C E G C
        notes.forEach((f, i) => {
            setTimeout(() => this._makeOsc(f, 'sine', 0.3, this.volume * 0.4), i * 150);
        });
    }

    _lose() {
        this._makeOsc(400, 'sawtooth', 0.3, this.volume * 0.3);
        setTimeout(() => this._makeOsc(300, 'sawtooth', 0.3, this.volume * 0.3), 200);
        setTimeout(() => this._makeOsc(200, 'sawtooth', 0.5, this.volume * 0.3), 400);
    }

    _roundStart() {
        this._makeOsc(440, 'triangle', 0.15, this.volume * 0.3);
        setTimeout(() => this._makeOsc(660, 'triangle', 0.2, this.volume * 0.3), 120);
    }

    _pickup() {
        this._makeOsc(500, 'sine', 0.06, this.volume * 0.25);
        this._makeOsc(700, 'sine', 0.08, this.volume * 0.2);
    }

    _drop() {
        this._makeOsc(400, 'sine', 0.08, this.volume * 0.25);
    }

    _error() {
        this._makeOsc(200, 'square', 0.15, this.volume * 0.3);
        setTimeout(() => this._makeOsc(150, 'square', 0.2, this.volume * 0.3), 100);
    }
}

// Global instance
const sfx = new SFX();
