// ===== Hex Grid System =====
class HexGrid {
    constructor(canvas, rows, cols) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.rows = rows;
        this.cols = cols;
        this.hexSize = 28;
        this.cells = [];
        this.offsetX = 0;
        this.offsetY = 0;
        this.hoveredCell = null;
        this.selectedUnit = null;
        this.validPlacements = new Set();

        // Drag state (set by Game)
        this.dragUnit = null;
        this.dragGhostX = 0;
        this.dragGhostY = 0;
        this.dragSourceCell = null;
        this.dragOverBench = -1;

        this._initCells();
    }

    resize() {
        const dpr = window.devicePixelRatio || 1;
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.canvasW = rect.width;
        this.canvasH = rect.height;

        // Calculate hex size to fit
        const availW = this.canvasW - 80; // leave room for towers
        const availH = this.canvasH - 20;
        const hexW = availW / (this.cols + 0.5);
        const hexH = availH / (this.rows * 0.75 + 0.25);
        this.hexSize = Math.min(hexW / Math.sqrt(3), hexH / 2, 30);

        // Center the grid
        const gridW = this.cols * this.hexSize * Math.sqrt(3) + this.hexSize * Math.sqrt(3) / 2;
        const gridH = this.rows * this.hexSize * 1.5 + this.hexSize * 0.5;
        this.offsetX = (this.canvasW - gridW) / 2 + this.hexSize * Math.sqrt(3) / 2;
        this.offsetY = (this.canvasH - gridH) / 2 + this.hexSize;

        this._updateCellPositions();
    }

    _initCells() {
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                this.cells.push({
                    row: r, col: c,
                    x: 0, y: 0,
                    unit: null,
                    isPlayerSide: r >= Math.floor(this.rows / 2)
                });
            }
        }
    }

    _updateCellPositions() {
        const sqrt3 = Math.sqrt(3);
        for (const cell of this.cells) {
            const xOff = cell.row % 2 === 1 ? this.hexSize * sqrt3 / 2 : 0;
            cell.x = this.offsetX + cell.col * this.hexSize * sqrt3 + xOff;
            cell.y = this.offsetY + cell.row * this.hexSize * 1.5;
        }
    }

    getCell(row, col) {
        return this.cells.find(c => c.row === row && c.col === col);
    }

    getCellAt(px, py) {
        let best = null, bestDist = Infinity;
        for (const cell of this.cells) {
            const dx = px - cell.x;
            const dy = py - cell.y;
            const dist = dx * dx + dy * dy;
            if (dist < bestDist && dist < (this.hexSize * this.hexSize * 1.2)) {
                bestDist = dist;
                best = cell;
            }
        }
        return best;
    }

    setValidPlacements(isPlayerSide) {
        this.validPlacements.clear();
        for (const cell of this.cells) {
            if (cell.isPlayerSide === isPlayerSide && !cell.unit) {
                this.validPlacements.add(cell);
            }
        }
    }

    clearValidPlacements() {
        this.validPlacements.clear();
    }

    draw(time) {
        this.ctx.clearRect(0, 0, this.canvasW, this.canvasH);

        // Draw border walls
        this._drawBorders();

        // Draw hex cells
        for (const cell of this.cells) {
            this._drawHex(cell, time);
        }

        // Draw units (skip dragged unit from source)
        for (const cell of this.cells) {
            if (cell.unit && cell !== this.dragSourceCell) {
                this._drawUnit(cell, time);
            }
        }

        // Draw drag ghost
        if (this.dragUnit) {
            this._drawDragGhost(time);
        }
    }

    _drawBorders() {
        const ctx = this.ctx;

        // Top border (wooden planks look)
        const midY = this.offsetY + (Math.floor(this.rows / 2) - 0.5) * this.hexSize * 1.5;
        ctx.save();
        ctx.fillStyle = 'rgba(139, 90, 43, 0.6)';
        ctx.fillRect(40, midY - 6, this.canvasW - 80, 12);

        // Plank lines
        ctx.strokeStyle = 'rgba(100, 60, 20, 0.8)';
        ctx.lineWidth = 1;
        const plankW = (this.canvasW - 80) / 7;
        for (let i = 1; i < 7; i++) {
            ctx.beginPath();
            ctx.moveTo(40 + i * plankW, midY - 6);
            ctx.lineTo(40 + i * plankW, midY + 6);
            ctx.stroke();
        }
        ctx.restore();
    }

    _drawHex(cell, time) {
        const ctx = this.ctx;
        const { x, y } = cell;
        const s = this.hexSize;
        const sqrt3 = Math.sqrt(3);

        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const angle = Math.PI / 6 + i * Math.PI / 3;
            const hx = x + s * Math.cos(angle);
            const hy = y + s * Math.sin(angle);
            if (i === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
        }
        ctx.closePath();

        // Check if this cell is a merge target
        const isMergeTarget = this.dragUnit && this.hoveredCell === cell &&
            cell.unit && cell.unit.team === 'player' &&
            cell.unit.id === this.dragUnit.id &&
            cell.unit.stars === this.dragUnit.stars &&
            cell.unit.stars < 3;

        // Fill based on state
        if (isMergeTarget) {
            // Golden merge highlight
            const pulse = 0.3 + 0.2 * Math.sin(time / 200);
            ctx.fillStyle = `rgba(255, 215, 0, ${pulse})`;
            ctx.fill();
            ctx.strokeStyle = '#ffd700';
            ctx.lineWidth = 3;
            ctx.stroke();
        } else if (this.dragUnit && this.hoveredCell === cell && cell.isPlayerSide) {
            // Drop target highlight
            ctx.fillStyle = 'rgba(76, 175, 80, 0.3)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(76, 175, 80, 0.8)';
            ctx.lineWidth = 2;
            ctx.stroke();
        } else if (this.validPlacements.has(cell)) {
            const pulse = 0.15 + 0.1 * Math.sin(time / 300);
            ctx.fillStyle = `rgba(76, 175, 80, ${pulse})`;
            ctx.fill();
            ctx.strokeStyle = 'rgba(76, 175, 80, 0.6)';
            ctx.lineWidth = 2;
            ctx.stroke();
        } else if (this.hoveredCell === cell) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
        } else {
            // Different shade for player/enemy side
            if (cell.isPlayerSide) {
                ctx.fillStyle = 'rgba(27, 67, 50, 0.25)';
            } else {
                ctx.fillStyle = 'rgba(67, 27, 50, 0.15)';
            }
            ctx.fill();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.lineWidth = 0.5;
            ctx.stroke();
        }
    }

    _drawUnit(cell, time) {
        const ctx = this.ctx;
        const unit = cell.unit;
        if (!unit || unit.isDead) return;

        const { x, y } = cell;

        // Animate position if moving
        let drawX = x, drawY = y;
        if (unit.animX !== undefined && unit.animY !== undefined) {
            drawX = unit.animX;
            drawY = unit.animY;
        }

        // Shadow
        ctx.beginPath();
        ctx.ellipse(drawX, drawY + this.hexSize * 0.6, this.hexSize * 0.4, this.hexSize * 0.15, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fill();

        // Idle bob animation
        const bob = Math.sin(time / 400 + cell.row * 0.5 + cell.col * 0.3) * 2;

        // Attack animation
        let attackScale = 1;
        if (unit.attackAnim) {
            const progress = (time - unit.attackAnim) / 300;
            if (progress < 1) {
                attackScale = 1 + 0.3 * Math.sin(progress * Math.PI);
            } else {
                unit.attackAnim = null;
            }
        }

        // Hit flash
        let hitBrightness = '';
        if (unit.hitAnim) {
            const progress = (time - unit.hitAnim) / 200;
            if (progress < 1) {
                hitBrightness = `brightness(${1 + 2 * (1 - progress)})`;
            } else {
                unit.hitAnim = null;
            }
        }

        ctx.save();
        ctx.translate(drawX, drawY + bob);
        ctx.scale(attackScale, attackScale);

        if (hitBrightness) {
            ctx.filter = hitBrightness;
        }

        // Team color ring
        ctx.beginPath();
        ctx.arc(0, 0, this.hexSize * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = unit.team === 'player'
            ? 'rgba(33, 150, 243, 0.3)'
            : 'rgba(244, 67, 54, 0.3)';
        ctx.fill();
        ctx.strokeStyle = unit.team === 'player'
            ? 'rgba(33, 150, 243, 0.6)'
            : 'rgba(244, 67, 54, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Unit emoji
        ctx.font = `${this.hexSize * 0.9}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(unit.icon, 0, -2);

        // Star level
        if (unit.stars > 1) {
            ctx.font = '8px serif';
            const starStr = '⭐'.repeat(unit.stars);
            ctx.fillText(starStr, 0, -this.hexSize * 0.55);
        }

        ctx.restore();

        // HP bar
        const hpBarW = this.hexSize * 0.9;
        const hpBarH = 3;
        const hpBarX = drawX - hpBarW / 2;
        const hpBarY = drawY + bob + this.hexSize * 0.45;
        const hpPct = unit.hp / unit.maxHp;

        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(hpBarX, hpBarY, hpBarW, hpBarH);

        ctx.fillStyle = hpPct > 0.5 ? '#4caf50' : hpPct > 0.25 ? '#ff9800' : '#f44336';
        ctx.fillRect(hpBarX, hpBarY, hpBarW * hpPct, hpBarH);

        // Mana bar (below HP)
        if (unit.maxMana > 0) {
            const manaY = hpBarY + hpBarH + 1;
            const manaPct = unit.mana / unit.maxMana;
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(hpBarX, manaY, hpBarW, 2);
            ctx.fillStyle = '#536dfe';
            ctx.fillRect(hpBarX, manaY, hpBarW * manaPct, 2);
        }
    }

    _drawDragGhost(time) {
        const ctx = this.ctx;
        const unit = this.dragUnit;
        const gx = this.dragGhostX;
        const gy = this.dragGhostY;

        ctx.save();
        ctx.globalAlpha = 0.7;
        ctx.translate(gx, gy);

        // Glow circle
        const glowSize = this.hexSize * 0.6 + 2 * Math.sin(time / 200);
        ctx.beginPath();
        ctx.arc(0, 0, glowSize, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 215, 0, 0.2)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 215, 0, 0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Unit emoji (larger for drag)
        ctx.font = `${this.hexSize * 1.1}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(unit.icon, 0, -2);

        // Stars
        if (unit.stars > 1) {
            ctx.font = '10px serif';
            ctx.fillText('⭐'.repeat(unit.stars), 0, -this.hexSize * 0.6);
        }

        ctx.restore();

        // Draw faded unit at source
        if (this.dragSourceCell) {
            ctx.save();
            ctx.globalAlpha = 0.25;
            ctx.translate(this.dragSourceCell.x, this.dragSourceCell.y);
            ctx.beginPath();
            ctx.arc(0, 0, this.hexSize * 0.5, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(33, 150, 243, 0.2)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(33, 150, 243, 0.3)';
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 4]);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.font = `${this.hexSize * 0.8}px serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(unit.icon, 0, -2);
            ctx.restore();
        }
    }
}
