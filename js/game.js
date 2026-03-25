// ===== Main Game Controller =====
class Game {
    constructor() {
        // Canvas
        this.hexCanvas = document.getElementById('hex-canvas');
        this.particleCanvas = document.getElementById('particle-canvas');

        // Systems
        this.grid = new HexGrid(this.hexCanvas, 8, 7);
        this.particles = new ParticleSystem(this.particleCanvas);
        this.battle = new BattleEngine(this.grid, this.particles);

        // State
        this.state = 'start'; // start, prep, battle, result
        this.round = 0;
        this.mana = 5;
        this.maxMana = 10;
        this.manaRegen = 1; // per second during prep
        this.playerLevel = 3;
        this.playerHp = 100;
        this.maxPlayerHp = 100;
        this.gold = 0;
        this.maxUnits = 4; // based on level

        // Cards in hand
        this.handCards = [];

        // Bench units
        this.benchUnits = new Array(7).fill(null);

        // Enemies
        this.enemies = [
            { name: 'fandy', hp: 100, icon: '🦊', color: '#e91e63' },
            { name: 'Shadow', hp: 100, icon: '🐺', color: '#ff9800' },
            { name: 'Kalidor', hp: 100, icon: '🐋', color: '#2196f3' },
        ];
        this.currentEnemy = null;

        // Timer
        this.phaseTimer = 30;
        this.timerInterval = null;

        // Animation
        this.lastTime = 0;
        this.animFrame = null;

        // Dragging
        this.dragUnit = null;
        this.dragSource = null;

        this._init();
    }

    _init() {
        // Resize
        this._resize();
        window.addEventListener('resize', () => this._resize());

        // Start button
        document.getElementById('start-btn').addEventListener('click', () => this._startGame());

        // Shop buttons
        document.getElementById('refresh-btn').addEventListener('click', () => this._refreshShop());
        document.getElementById('levelup-btn').addEventListener('click', () => this._levelUp());

        // Canvas interaction
        this.hexCanvas.addEventListener('mousemove', (e) => this._onMouseMove(e));
        this.hexCanvas.addEventListener('click', (e) => this._onCanvasClick(e));
        this.hexCanvas.addEventListener('touchstart', (e) => this._onTouch(e), { passive: false });
        this.hexCanvas.addEventListener('touchmove', (e) => this._onTouchMove(e), { passive: false });
        this.hexCanvas.addEventListener('touchend', (e) => this._onTouchEnd(e));

        // Battle callbacks
        this.battle.onBattleEnd = (winner, remaining) => this._onBattleEnd(winner, remaining);
        this.battle.onDamageDealt = (x, y, dmg, isCrit, isHeal) => this._showDamageNumber(x, y, dmg, isCrit, isHeal);
        this.battle.onUnitDeath = (unit) => { /* sound effect placeholder */ };

        // Start render loop
        this._render(0);
    }

    _resize() {
        this.grid.resize();
        this.particles.resize();
    }

    _startGame() {
        document.getElementById('start-screen').classList.add('hidden');
        this.state = 'prep';
        this.round = 0;
        this.playerHp = 100;
        this.mana = 5;
        this.playerLevel = 3;
        this.maxUnits = 4;
        this._nextRound();
    }

    _nextRound() {
        this.round++;
        this.state = 'prep';
        this.phaseTimer = 30;
        this.mana = Math.min(this.mana + 2, this.maxMana);

        // Update UI
        document.getElementById('round-num').textContent = this.round;
        document.getElementById('phase-text').textContent = '准备阶段';

        // Pick random enemy
        this.currentEnemy = this.enemies[Math.floor(Math.random() * this.enemies.length)];
        document.getElementById('opponent-name').textContent = `对手: ${this.currentEnemy.name}`;

        // Generate shop cards
        this._refreshShopFree();

        // Enable placement
        this.grid.setValidPlacements(true);

        // Clear enemy units from grid
        for (const cell of this.grid.cells) {
            if (cell.unit && cell.unit.team === 'enemy') {
                cell.unit = null;
            }
        }

        // Reset player units
        for (const cell of this.grid.cells) {
            if (cell.unit && cell.unit.team === 'player') {
                cell.unit.hp = cell.unit.maxHp;
                cell.unit.mana = 0;
                cell.unit.isDead = false;
                cell.unit.shield = 0;
                cell.unit.buffs = [];
                cell.unit.target = null;
                cell.unit.attackCooldown = 0;
                cell.unit.animX = cell.x;
                cell.unit.animY = cell.y;
            }
        }

        // Update player HP display
        this._updatePlayerHP();
        this._updateManaDisplay();
        this._updateSynergyDisplay();

        // Start timer
        this._startTimer();
    }

    _startTimer() {
        clearInterval(this.timerInterval);
        this.timerInterval = setInterval(() => {
            this.phaseTimer--;
            document.getElementById('timer-num').textContent = this.phaseTimer;

            if (this.state === 'prep') {
                // Mana regen
                this.mana = Math.min(this.mana + 0.05, this.maxMana);
                this._updateManaDisplay();
            }

            if (this.phaseTimer <= 0) {
                if (this.state === 'prep') {
                    this._startBattle();
                }
            }
        }, 1000);
    }

    _startBattle() {
        this.state = 'battle';
        this.phaseTimer = 60;
        document.getElementById('phase-text').textContent = '对战阶段';
        this.grid.clearValidPlacements();

        // Place enemy units
        const enemyComp = generateEnemyComp(this.round);
        const enemyCells = this.grid.cells.filter(c => !c.isPlayerSide && !c.unit);
        for (let i = 0; i < enemyComp.length && i < enemyCells.length; i++) {
            const cell = enemyCells[Math.floor(Math.random() * enemyCells.length)];
            if (!cell.unit) {
                cell.unit = enemyComp[i];
                cell.unit.animX = cell.x;
                cell.unit.animY = cell.y;
                this.particles.emit(cell.x, cell.y, 'spawn', 8);
                enemyCells.splice(enemyCells.indexOf(cell), 1);
            }
        }

        // Apply synergy bonuses
        const playerSyn = this.battle.applySynergyBonuses('player');
        this.battle.applySynergyBonuses('enemy');

        // Start battle
        this.battle.start();
        this._updateSynergyDisplay();
    }

    _onBattleEnd(winner, remainingCount) {
        this.state = 'result';
        clearInterval(this.timerInterval);

        const resultEl = document.getElementById('battle-result');
        const iconEl = document.getElementById('result-icon');
        const textEl = document.getElementById('result-text');
        const dmgEl = document.getElementById('result-damage');

        resultEl.classList.remove('hidden', 'result-win', 'result-lose');

        if (winner === 'player') {
            resultEl.classList.add('result-win');
            iconEl.textContent = '🏆';
            textEl.textContent = '胜利!';
            dmgEl.textContent = `+${remainingCount} 金币`;
            this.gold += remainingCount;

            // Damage enemy
            const dmg = 2 + this.round;
            this.currentEnemy.hp = Math.max(0, this.currentEnemy.hp - dmg);
        } else if (winner === 'enemy') {
            resultEl.classList.add('result-lose');
            iconEl.textContent = '💀';
            textEl.textContent = '战败';
            const dmg = 2 + remainingCount;
            dmgEl.textContent = `-${dmg} HP`;
            this.playerHp = Math.max(0, this.playerHp - dmg);
        } else {
            iconEl.textContent = '⚖️';
            textEl.textContent = '平局';
            dmgEl.textContent = '';
        }

        this._updatePlayerHP();
        this._updateEnemyHP();

        // Check game over
        if (this.playerHp <= 0) {
            setTimeout(() => {
                textEl.textContent = '游戏结束';
                dmgEl.textContent = `你坚持了 ${this.round} 轮`;
                setTimeout(() => {
                    resultEl.classList.add('hidden');
                    document.getElementById('start-screen').classList.remove('hidden');
                    this._resetGame();
                }, 3000);
            }, 1500);
            return;
        }

        // Eliminate dead enemies
        this.enemies = this.enemies.filter(e => e.hp > 0);
        if (this.enemies.length === 0) {
            setTimeout(() => {
                iconEl.textContent = '👑';
                textEl.textContent = '最终胜利!';
                dmgEl.textContent = `${this.round} 轮通关`;
                setTimeout(() => {
                    resultEl.classList.add('hidden');
                    document.getElementById('start-screen').classList.remove('hidden');
                    this._resetGame();
                }, 3000);
            }, 1500);
            return;
        }

        // Next round
        setTimeout(() => {
            resultEl.classList.add('hidden');
            this._nextRound();
        }, 2000);
    }

    _resetGame() {
        for (const cell of this.grid.cells) {
            cell.unit = null;
        }
        this.benchUnits = new Array(7).fill(null);
        this.handCards = [];
        this.enemies = [
            { name: 'fandy', hp: 100, icon: '🦊', color: '#e91e63' },
            { name: 'Shadow', hp: 100, icon: '🐺', color: '#ff9800' },
            { name: 'Kalidor', hp: 100, icon: '🐋', color: '#2196f3' },
        ];
        this._updateEnemyHP();
        this._renderCards();
        this._renderBench();
    }

    // ===== Shop =====
    _refreshShopFree() {
        this.handCards = getRandomCards(this.playerLevel, 4);
        this._renderCards();
    }

    _refreshShop() {
        if (this.mana < 2) return;
        this.mana -= 2;
        this._updateManaDisplay();
        this.handCards = getRandomCards(this.playerLevel, 4);
        this._renderCards();
    }

    _levelUp() {
        if (this.mana < 4 || this.playerLevel >= 10) return;
        this.mana -= 4;
        this.playerLevel++;
        this.maxUnits = Math.min(3 + this.playerLevel, 9);
        this._updateManaDisplay();
        document.querySelector('.player-slot[data-player="0"] .player-level').textContent = `Lv.${this.playerLevel}`;
    }

    _buyCard(index) {
        const def = this.handCards[index];
        if (!def || this.mana < def.cost) return;
        if (this.state !== 'prep') return;

        // Check if we can hold more units
        const boardCount = this.grid.cells.filter(c => c.unit && c.unit.team === 'player').length;
        const benchCount = this.benchUnits.filter(u => u !== null).length;

        // Check for star upgrade first
        if (this._tryStarUpgrade(def)) {
            this.mana -= def.cost;
            this.handCards[index] = null;
            this._updateManaDisplay();
            this._renderCards();
            this._renderBench();
            return;
        }

        // Put on bench
        const emptyBench = this.benchUnits.findIndex(u => u === null);
        if (emptyBench === -1) return; // bench full

        const unit = createUnit(def, 'player');
        this.benchUnits[emptyBench] = unit;
        this.mana -= def.cost;
        this.handCards[index] = null;
        this._updateManaDisplay();
        this._renderCards();
        this._renderBench();
        this._updateSynergyDisplay();
    }

    _tryStarUpgrade(def) {
        // Count matching units
        const matching = [];

        // Check bench
        for (let i = 0; i < this.benchUnits.length; i++) {
            const u = this.benchUnits[i];
            if (u && u.id === def.id && u.stars === 1) {
                matching.push({ type: 'bench', index: i, unit: u });
            }
        }

        // Check board
        for (const cell of this.grid.cells) {
            if (cell.unit && cell.unit.team === 'player' && cell.unit.id === def.id && cell.unit.stars === 1) {
                matching.push({ type: 'board', cell, unit: cell.unit });
            }
        }

        if (matching.length >= 2) {
            // Upgrade first found to 2 star
            const target = matching[0];
            const toRemove = matching[1];

            // Remove second copy
            if (toRemove.type === 'bench') {
                this.benchUnits[toRemove.index] = null;
            } else {
                toRemove.cell.unit = null;
            }

            // Upgrade first
            const upgraded = createUnit(UNIT_DEFS.find(d => d.id === def.id), 'player', 2);
            if (target.type === 'bench') {
                this.benchUnits[target.index] = upgraded;
            } else {
                target.cell.unit = upgraded;
                upgraded.animX = target.cell.x;
                upgraded.animY = target.cell.y;
                this.particles.emit(target.cell.x, target.cell.y, 'spawn', 20);
            }

            return true;
        }

        return false;
    }

    // ===== UI Updates =====
    _updateManaDisplay() {
        const fill = document.getElementById('mana-fill');
        const text = document.getElementById('mana-text');
        fill.style.width = `${(this.mana / this.maxMana) * 100}%`;
        text.textContent = `${Math.floor(this.mana)}/${this.maxMana}`;
    }

    _updatePlayerHP() {
        const pct = this.playerHp / this.maxPlayerHp;
        document.querySelector('.player-slot[data-player="0"] .hp-fill').style.width = `${pct * 100}%`;
        document.querySelector('.tower-player .hp-fill').style.width = `${pct * 100}%`;
        document.getElementById('player-tower-hp').textContent = Math.round(this.playerHp * 20);
    }

    _updateEnemyHP() {
        for (let i = 0; i < 3; i++) {
            const enemy = this.enemies[i] || { hp: 0 };
            const slot = document.querySelector(`.player-slot[data-player="${i + 1}"]`);
            if (slot) {
                slot.querySelector('.hp-fill').style.width = `${enemy.hp}%`;
                if (enemy.hp <= 0) {
                    slot.style.opacity = '0.3';
                }
            }
        }

        // Enemy tower
        if (this.currentEnemy) {
            document.querySelector('.tower-enemy .hp-fill').style.width = `${this.currentEnemy.hp}%`;
            document.getElementById('enemy-tower-hp').textContent = Math.round(this.currentEnemy.hp * 20);
        }
    }

    _updateSynergyDisplay() {
        const units = [
            ...this.grid.cells.filter(c => c.unit && c.unit.team === 'player').map(c => c.unit),
            ...this.benchUnits.filter(u => u !== null)
        ];

        const counts = {};
        for (const unit of units) {
            for (const syn of unit.synergies) {
                counts[syn] = (counts[syn] || 0) + 1;
            }
        }

        const panel = document.getElementById('synergy-panel');
        panel.innerHTML = '';

        for (const [key, syn] of Object.entries(SYNERGIES)) {
            const count = counts[key] || 0;
            if (count === 0) continue;

            const threshold = syn.thresholds[0];
            const isActive = count >= threshold;
            const div = document.createElement('div');
            div.className = `synergy-item ${isActive ? 'active' : ''}`;
            div.innerHTML = `
                <span class="synergy-icon">${syn.icon}</span>
                <span class="synergy-count">${count}/${threshold}</span>
            `;
            panel.appendChild(div);
        }
    }

    _renderCards() {
        const hand = document.getElementById('card-hand');
        hand.innerHTML = '';

        for (let i = 0; i < 4; i++) {
            const def = this.handCards[i];
            if (!def) continue;

            const card = document.createElement('div');
            card.className = `card card-rarity-${def.rarity} ${this.mana < def.cost ? 'disabled' : ''}`;
            card.innerHTML = `
                <div class="card-bg"></div>
                <div class="card-content">
                    <div class="card-cost">${def.cost}</div>
                    <div class="card-icon">${def.icon}</div>
                    <div class="card-name">${def.name}</div>
                    <div class="card-stars">${'★'.repeat(1)}</div>
                    <div class="card-stats">
                        <span class="card-stat">⚔${def.atk}</span>
                        <span class="card-stat">❤${def.hp}</span>
                    </div>
                    <div class="card-synergy">${def.synergies.map(s => SYNERGIES[s]?.icon || '').join('')}</div>
                </div>
            `;
            card.addEventListener('click', () => this._buyCard(i));
            hand.appendChild(card);
        }
    }

    _renderBench() {
        const slots = document.querySelectorAll('.bench-slot');
        for (let i = 0; i < slots.length; i++) {
            const slot = slots[i];
            const unit = this.benchUnits[i];
            slot.innerHTML = '';
            slot.classList.toggle('occupied', !!unit);

            if (unit) {
                const stars = unit.stars > 1 ? '⭐'.repeat(unit.stars) : '';
                slot.innerHTML = `<span class="unit-mini">${unit.icon}</span>`;
                slot.onclick = () => this._deployFromBench(i);
            } else {
                slot.onclick = null;
            }
        }
    }

    _deployFromBench(benchIndex) {
        if (this.state !== 'prep') return;
        const unit = this.benchUnits[benchIndex];
        if (!unit) return;

        // Count board units
        const boardCount = this.grid.cells.filter(c => c.unit && c.unit.team === 'player').length;
        if (boardCount >= this.maxUnits) {
            // Show some feedback - board full
            return;
        }

        // Find empty player cell
        const emptyCells = this.grid.cells.filter(c => c.isPlayerSide && !c.unit);
        if (emptyCells.length === 0) return;

        const cell = emptyCells[Math.floor(Math.random() * emptyCells.length)];
        cell.unit = unit;
        unit.animX = cell.x;
        unit.animY = cell.y;
        this.benchUnits[benchIndex] = null;

        this.particles.emit(cell.x, cell.y, 'spawn', 10);
        this._renderBench();
        this._updateSynergyDisplay();
    }

    // ===== Input Handling =====
    _getCanvasPos(e) {
        const rect = this.hexCanvas.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    }

    _onMouseMove(e) {
        const pos = this._getCanvasPos(e);
        this.grid.hoveredCell = this.grid.getCellAt(pos.x, pos.y);
    }

    _onCanvasClick(e) {
        if (this.state !== 'prep') return;
        const pos = this._getCanvasPos(e);
        const cell = this.grid.getCellAt(pos.x, pos.y);
        if (!cell) return;

        if (cell.unit && cell.unit.team === 'player') {
            // Pick up unit - move back to bench
            const emptyBench = this.benchUnits.findIndex(u => u === null);
            if (emptyBench !== -1) {
                this.benchUnits[emptyBench] = cell.unit;
                cell.unit = null;
                this._renderBench();
                this._updateSynergyDisplay();
            }
        }
    }

    _onTouch(e) {
        e.preventDefault();
        const touch = e.touches[0];
        const pos = this._getCanvasPos(touch);
        this.grid.hoveredCell = this.grid.getCellAt(pos.x, pos.y);

        if (this.state === 'prep') {
            const cell = this.grid.getCellAt(pos.x, pos.y);
            if (cell && cell.unit && cell.unit.team === 'player') {
                this.dragUnit = cell.unit;
                this.dragSource = cell;
            }
        }
    }

    _onTouchMove(e) {
        e.preventDefault();
        const touch = e.touches[0];
        const pos = this._getCanvasPos(touch);
        this.grid.hoveredCell = this.grid.getCellAt(pos.x, pos.y);
    }

    _onTouchEnd(e) {
        if (this.dragUnit && this.grid.hoveredCell) {
            const target = this.grid.hoveredCell;
            if (target.isPlayerSide && !target.unit) {
                target.unit = this.dragUnit;
                this.dragUnit.animX = target.x;
                this.dragUnit.animY = target.y;
                this.dragSource.unit = null;
                this.particles.emit(target.x, target.y, 'spawn', 8);
                this._updateSynergyDisplay();
            }
        }

        this.dragUnit = null;
        this.dragSource = null;
        this.grid.hoveredCell = null;

        // Also handle tap to deploy
        if (this.state === 'prep' && e.changedTouches) {
            const touch = e.changedTouches[0];
            const pos = this._getCanvasPos(touch);
            const cell = this.grid.getCellAt(pos.x, pos.y);
            if (cell && cell.unit && cell.unit.team === 'player' && !this.dragUnit) {
                this._onCanvasClick({ clientX: touch.clientX, clientY: touch.clientY });
            }
        }
    }

    _showDamageNumber(x, y, amount, isCrit, isHeal) {
        const layer = document.getElementById('damage-layer');
        const el = document.createElement('div');
        el.className = `damage-number ${isHeal ? 'heal' : isCrit ? 'crit' : 'damage'}`;
        el.textContent = `${isHeal ? '+' : '-'}${amount}`;
        el.style.left = `${x + (Math.random() - 0.5) * 20}px`;
        el.style.top = `${y - 10}px`;
        layer.appendChild(el);
        setTimeout(() => el.remove(), 1000);
    }

    // ===== Render Loop =====
    _render(time) {
        const dt = Math.min((time - this.lastTime) / 1000, 0.05);
        this.lastTime = time;

        // Update battle
        if (this.state === 'battle') {
            this.battle.update(dt, time);
        }

        // Update particles
        this.particles.update(dt);

        // Draw
        this.grid.draw(time);
        this.particles.draw();

        this.animFrame = requestAnimationFrame((t) => this._render(t));
    }
}

// ===== Launch =====
window.addEventListener('DOMContentLoaded', () => {
    // Generate mana segments
    const segments = document.getElementById('mana-segments');
    for (let i = 0; i < 10; i++) {
        segments.appendChild(document.createElement('div'));
    }

    window.game = new Game();
});
