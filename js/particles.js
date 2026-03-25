// ===== Particle Effects System =====
class ParticleSystem {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.particles = [];
    }

    resize() {
        const dpr = window.devicePixelRatio || 1;
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.canvasW = rect.width;
        this.canvasH = rect.height;
    }

    emit(x, y, type, count = 10) {
        for (let i = 0; i < count; i++) {
            const p = this._createParticle(x, y, type);
            this.particles.push(p);
        }
    }

    emitLine(x1, y1, x2, y2, type) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const count = Math.max(3, Math.floor(dist / 15));

        for (let i = 0; i < count; i++) {
            const t = i / count;
            const px = x1 + dx * t + (Math.random() - 0.5) * 8;
            const py = y1 + dy * t + (Math.random() - 0.5) * 8;
            const p = this._createParticle(px, py, type);
            p.life = 0.3 + t * 0.5;
            this.particles.push(p);
        }
    }

    _createParticle(x, y, type) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 20 + Math.random() * 60;
        const base = {
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0.5 + Math.random() * 0.5,
            maxLife: 0.5 + Math.random() * 0.5,
            size: 2 + Math.random() * 4,
            type
        };

        switch (type) {
            case 'hit':
                base.color = '#ff5722';
                base.size = 3 + Math.random() * 5;
                break;
            case 'crit':
                base.color = '#ffd740';
                base.size = 4 + Math.random() * 6;
                break;
            case 'magic':
                base.color = '#7c4dff';
                base.vx *= 0.5;
                base.vy *= 0.5;
                base.size = 2 + Math.random() * 4;
                break;
            case 'heal':
                base.color = '#69f0ae';
                base.vy = -30 - Math.random() * 40;
                base.vx = (Math.random() - 0.5) * 20;
                base.size = 3 + Math.random() * 3;
                break;
            case 'death':
                base.color = '#b0bec5';
                base.size = 3 + Math.random() * 6;
                base.life = 0.8 + Math.random() * 0.4;
                base.maxLife = base.life;
                break;
            case 'spawn':
                base.color = '#64ffda';
                base.size = 2 + Math.random() * 4;
                break;
            case 'fire':
                base.color = Math.random() > 0.5 ? '#ff5722' : '#ff9800';
                base.vy = -40 - Math.random() * 60;
                base.vx = (Math.random() - 0.5) * 30;
                break;
            case 'shield':
                base.color = '#ffd700';
                base.size = 2 + Math.random() * 3;
                const r = 15 + Math.random() * 5;
                base.vx = Math.cos(angle) * r * 3;
                base.vy = Math.sin(angle) * r * 3;
                break;
            default:
                base.color = '#fff';
        }

        return base;
    }

    update(dt) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.life -= dt;
            if (p.life <= 0) {
                this.particles.splice(i, 1);
                continue;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vx *= 0.95;
            p.vy *= 0.95;

            if (p.type === 'fire' || p.type === 'heal') {
                p.vy -= 20 * dt; // rise
            }
        }
    }

    draw() {
        this.ctx.clearRect(0, 0, this.canvasW, this.canvasH);

        for (const p of this.particles) {
            const alpha = p.life / p.maxLife;
            this.ctx.globalAlpha = alpha;
            this.ctx.fillStyle = p.color;

            if (p.type === 'magic' || p.type === 'shield') {
                // Glow effect
                this.ctx.shadowColor = p.color;
                this.ctx.shadowBlur = 8;
            }

            this.ctx.beginPath();
            this.ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
            this.ctx.fill();

            this.ctx.shadowBlur = 0;
        }
        this.ctx.globalAlpha = 1;
    }
}
