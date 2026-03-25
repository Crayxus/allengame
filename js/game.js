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
        this.playerLevel = 3;
        this.playerHp = 100;
        this.maxPlayerHp = 100;
        this.gold = 0;
        this.maxUnits = 4;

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

        // ===== Drag & Drop State =====
        this.dragging = false;
        this.dragUnit = null;
        this.dragSourceType = null; // 'board' | 'bench'
        this.dragSourceCell = null; // hex cell (if from board)
        this.dragSourceBenchIdx = -1; // bench index (if from bench)
        this.dragGhostX = 0;
        this.dragGhostY = 0;
        this.dragStartX = 0;
        this.dragStartY = 0;
        this.dragMoved = false; // distinguish click vs drag

        this._init();
    }

    _init() {
        this._resize();
        window.addEventListener('resize', () => this._resize());

        document.getElementById('start-btn').addEventListener('click', () => { sfx.play('click'); this._startGame(); });
        document.getElementById('refresh-btn').addEventListener('click', () => { sfx.play('click'); this._refreshShop(); });
        document.getElementById('levelup-btn').addEventListener('click', () => { sfx.play('click'); this._levelUp(); });

        // Tooltip
        this.tooltipEl = document.getElementById('unit-tooltip');
        this.tooltipUnit = null;
        this.tooltipTimer = null;

        // ===== Mouse Events (Desktop) =====
        this.hexCanvas.addEventListener('mousedown', (e) => this._onPointerDown(e.clientX, e.clientY, e));
        window.addEventListener('mousemove', (e) => {
            this._onPointerMove(e.clientX, e.clientY, e);
            this._handleTooltip(e.clientX, e.clientY);
        });
        window.addEventListener('mouseup', (e) => this._onPointerUp(e.clientX, e.clientY, e));

        // ===== Touch Events (Mobile) =====
        this.hexCanvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            const t = e.touches[0];
            this._onPointerDown(t.clientX, t.clientY, e);
        }, { passive: false });
        window.addEventListener('touchmove', (e) => {
            if (this.dragging) e.preventDefault();
            const t = e.touches[0];
            this._onPointerMove(t.clientX, t.clientY, e);
        }, { passive: false });
        window.addEventListener('touchend', (e) => {
            const t = e.changedTouches[0];
            this._onPointerUp(t.clientX, t.clientY, e);
        });

        // ===== Bench drag events =====
        this._initBenchDrag();

        // Battle callbacks
        this.battle.onBattleEnd = (winner, remaining) => this._onBattleEnd(winner, remaining);
        this.battle.onDamageDealt = (x, y, dmg, isCrit, isHeal) => this._showDamageNumber(x, y, dmg, isCrit, isHeal);
        this.battle.onUnitDeath = () => {};

        this._render(0);
    }

    // ===== Unified Pointer Handling =====
    _getCanvasPos(clientX, clientY) {
        const rect = this.hexCanvas.getBoundingClientRect();
        return { x: clientX - rect.left, y: clientY - rect.top };
    }

    _getBenchSlotAt(clientX, clientY) {
        const slots = document.querySelectorAll('.bench-slot');
        for (let i = 0; i < slots.length; i++) {
            const rect = slots[i].getBoundingClientRect();
            if (clientX >= rect.left && clientX <= rect.right &&
                clientY >= rect.top && clientY <= rect.bottom) {
                return i;
            }
        }
        return -1;
    }

    _onPointerDown(clientX, clientY, e) {
        if (this.state !== 'prep') return;

        const pos = this._getCanvasPos(clientX, clientY);
        const cell = this.grid.getCellAt(pos.x, pos.y);

        if (cell && cell.unit && cell.unit.team === 'player') {
            sfx.play('pickup');
            this.dragging = true;
            this.dragUnit = cell.unit;
            this.dragSourceType = 'board';
            this.dragSourceCell = cell;
            this.dragSourceBenchIdx = -1;
            this.dragGhostX = pos.x;
            this.dragGhostY = pos.y;
            this.dragStartX = clientX;
            this.dragStartY = clientY;
            this.dragMoved = false;

            this._hideTooltip();
            this.grid.dragUnit = this.dragUnit;
            this.grid.dragGhostX = pos.x;
            this.grid.dragGhostY = pos.y;
            this.grid.dragSourceCell = cell;
        }
    }

    _onPointerMove(clientX, clientY, e) {
        const pos = this._getCanvasPos(clientX, clientY);

        if (this.dragging) {
            const dx = clientX - this.dragStartX;
            const dy = clientY - this.dragStartY;
            if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
                this.dragMoved = true;
            }

            this.dragGhostX = pos.x;
            this.dragGhostY = pos.y;
            this.grid.dragGhostX = pos.x;
            this.grid.dragGhostY = pos.y;

            // Highlight target cell
            const targetCell = this.grid.getCellAt(pos.x, pos.y);
            this.grid.hoveredCell = targetCell;

            // Check if hovering over a bench slot
            this.grid.dragOverBench = this._getBenchSlotAt(clientX, clientY);
        } else {
            this.grid.hoveredCell = this.grid.getCellAt(pos.x, pos.y);
        }
    }

    _onPointerUp(clientX, clientY, e) {
        if (!this.dragging) return;

        const pos = this._getCanvasPos(clientX, clientY);

        if (!this.dragMoved) {
            // It was a click/tap, not a drag → no action (or could show info)
            this._cancelDrag();
            return;
        }

        // Where did we drop?
        const targetCell = this.grid.getCellAt(pos.x, pos.y);
        const benchIdx = this._getBenchSlotAt(clientX, clientY);

        let handled = false;

        if (this.dragSourceType === 'board') {
            if (targetCell && targetCell !== this.dragSourceCell) {
                handled = this._handleBoardDrop(targetCell);
            } else if (benchIdx >= 0) {
                handled = this._handleDropToBench(benchIdx);
            }
        } else if (this.dragSourceType === 'bench') {
            if (targetCell) {
                handled = this._handleBenchToBoard(targetCell);
            } else if (benchIdx >= 0 && benchIdx !== this.dragSourceBenchIdx) {
                handled = this._handleBenchToBench(benchIdx);
            }
        }

        if (handled) {
            sfx.play('drop');
        } else {
            this._returnToSource();
        }

        this._cancelDrag();
        this._renderBench();
        this._updateSynergyDisplay();
    }

    // Drop board unit onto another board cell
    _handleBoardDrop(targetCell) {
        if (!targetCell.isPlayerSide) return false;

        if (targetCell.unit && targetCell.unit.team === 'player') {
            // Check merge: same id, same star level
            if (this._canMerge(this.dragUnit, targetCell.unit)) {
                this._mergeUnits(this.dragSourceCell, targetCell);
                return true;
            }
            // Swap positions
            this.dragSourceCell.unit = targetCell.unit;
            this.dragSourceCell.unit.animX = this.dragSourceCell.x;
            this.dragSourceCell.unit.animY = this.dragSourceCell.y;
            targetCell.unit = this.dragUnit;
            this.dragUnit.animX = targetCell.x;
            this.dragUnit.animY = targetCell.y;
            return true;
        }

        // Empty cell - move there
        targetCell.unit = this.dragUnit;
        this.dragUnit.animX = targetCell.x;
        this.dragUnit.animY = targetCell.y;
        this.dragSourceCell.unit = null;
        this.particles.emit(targetCell.x, targetCell.y, 'spawn', 6);
        return true;
    }

    // Drop board unit onto bench
    _handleDropToBench(benchIdx) {
        if (this.benchUnits[benchIdx]) {
            // Check merge with bench unit
            if (this._canMerge(this.dragUnit, this.benchUnits[benchIdx])) {
                const newStars = this.dragUnit.stars + 1;
                const def = UNIT_DEFS.find(d => d.id === this.dragUnit.id);
                const upgraded = createUnit(def, 'player', newStars);
                this.benchUnits[benchIdx] = upgraded;
                this.dragSourceCell.unit = null;
                this._showMergeEffect_bench(benchIdx);
                return true;
            }
            // Swap: bench unit goes to board, board unit goes to bench
            const benchUnit = this.benchUnits[benchIdx];
            this.dragSourceCell.unit = benchUnit;
            benchUnit.animX = this.dragSourceCell.x;
            benchUnit.animY = this.dragSourceCell.y;
            this.benchUnits[benchIdx] = this.dragUnit;
            return true;
        }
        // Empty bench slot
        this.benchUnits[benchIdx] = this.dragUnit;
        this.dragSourceCell.unit = null;
        return true;
    }

    // Drop bench unit onto board cell
    _handleBenchToBoard(targetCell) {
        if (!targetCell.isPlayerSide) return false;

        if (targetCell.unit && targetCell.unit.team === 'player') {
            // Check merge
            if (this._canMerge(this.dragUnit, targetCell.unit)) {
                const newStars = this.dragUnit.stars + 1;
                const def = UNIT_DEFS.find(d => d.id === this.dragUnit.id);
                const upgraded = createUnit(def, 'player', newStars);
                targetCell.unit = upgraded;
                upgraded.animX = targetCell.x;
                upgraded.animY = targetCell.y;
                this.benchUnits[this.dragSourceBenchIdx] = null;
                this.particles.emit(targetCell.x, targetCell.y, 'spawn', 20);
                this._showMergeText(targetCell.x, targetCell.y, newStars);
                return true;
            }
            // Swap: board unit → bench, bench unit → board
            const boardUnit = targetCell.unit;
            targetCell.unit = this.dragUnit;
            this.dragUnit.animX = targetCell.x;
            this.dragUnit.animY = targetCell.y;
            this.benchUnits[this.dragSourceBenchIdx] = boardUnit;
            return true;
        }

        // Check unit cap
        const boardCount = this.grid.cells.filter(c => c.unit && c.unit.team === 'player').length;
        if (boardCount >= this.maxUnits) return false;

        // Empty cell
        targetCell.unit = this.dragUnit;
        this.dragUnit.animX = targetCell.x;
        this.dragUnit.animY = targetCell.y;
        this.benchUnits[this.dragSourceBenchIdx] = null;
        this.particles.emit(targetCell.x, targetCell.y, 'spawn', 8);
        return true;
    }

    // Bench to bench swap/merge
    _handleBenchToBench(targetIdx) {
        const targetUnit = this.benchUnits[targetIdx];
        if (targetUnit) {
            if (this._canMerge(this.dragUnit, targetUnit)) {
                const newStars = this.dragUnit.stars + 1;
                const def = UNIT_DEFS.find(d => d.id === this.dragUnit.id);
                const upgraded = createUnit(def, 'player', newStars);
                this.benchUnits[targetIdx] = upgraded;
                this.benchUnits[this.dragSourceBenchIdx] = null;
                this._showMergeEffect_bench(targetIdx);
                return true;
            }
            // Swap
            this.benchUnits[this.dragSourceBenchIdx] = targetUnit;
            this.benchUnits[targetIdx] = this.dragUnit;
            return true;
        }
        // Empty slot
        this.benchUnits[targetIdx] = this.dragUnit;
        this.benchUnits[this.dragSourceBenchIdx] = null;
        return true;
    }

    // ===== Merge Logic =====
    _canMerge(unit1, unit2) {
        return unit1 && unit2 &&
               unit1.id === unit2.id &&
               unit1.stars === unit2.stars &&
               unit1.stars < 3 &&
               unit1 !== unit2;
    }

    _mergeUnits(sourceCell, targetCell) {
        const newStars = targetCell.unit.stars + 1;
        const def = UNIT_DEFS.find(d => d.id === targetCell.unit.id);
        const upgraded = createUnit(def, 'player', newStars);
        upgraded.animX = targetCell.x;
        upgraded.animY = targetCell.y;
        targetCell.unit = upgraded;
        sourceCell.unit = null;

        // Big merge effect
        sfx.play('merge');
        this.particles.emit(targetCell.x, targetCell.y, 'spawn', 25);
        this.particles.emit(targetCell.x, targetCell.y, 'shield', 15);
        this._showMergeText(targetCell.x, targetCell.y, newStars);
    }

    _showMergeText(x, y, stars) {
        const layer = document.getElementById('damage-layer');
        const el = document.createElement('div');
        el.className = 'damage-number heal';
        el.style.fontSize = '22px';
        el.textContent = `⭐ ${stars}星升级!`;
        el.style.left = `${x - 40}px`;
        el.style.top = `${y - 20}px`;
        layer.appendChild(el);
        setTimeout(() => el.remove(), 1500);
    }

    _showMergeEffect_bench(benchIdx) {
        const slot = document.querySelectorAll('.bench-slot')[benchIdx];
        if (slot) {
            slot.classList.add('merge-flash');
            setTimeout(() => slot.classList.remove('merge-flash'), 600);
        }
    }

    _returnToSource() {
        if (this.dragSourceType === 'board' && this.dragSourceCell) {
            this.dragUnit.animX = this.dragSourceCell.x;
            this.dragUnit.animY = this.dragSourceCell.y;
        }
    }

    _cancelDrag() {
        this.dragging = false;
        this.dragUnit = null;
        this.dragSourceType = null;
        this.dragSourceCell = null;
        this.dragSourceBenchIdx = -1;
        this.dragMoved = false;
        this.grid.dragUnit = null;
        this.grid.dragSourceCell = null;
        this.grid.dragOverBench = -1;
        this.grid.hoveredCell = null;
    }

    // ===== Bench Drag Init =====
    _initBenchDrag() {
        const benchContainer = document.getElementById('bench-slots');

        benchContainer.addEventListener('mousedown', (e) => {
            const slot = e.target.closest('.bench-slot');
            if (!slot || this.state !== 'prep') return;
            const idx = parseInt(slot.dataset.slot);
            if (this.benchUnits[idx]) {
                this._startBenchDrag(idx, e.clientX, e.clientY);
            }
        });

        benchContainer.addEventListener('touchstart', (e) => {
            e.preventDefault();
            const slot = e.target.closest('.bench-slot');
            if (!slot || this.state !== 'prep') return;
            const idx = parseInt(slot.dataset.slot);
            if (this.benchUnits[idx]) {
                const t = e.touches[0];
                this._startBenchDrag(idx, t.clientX, t.clientY);
            }
        }, { passive: false });
    }

    _startBenchDrag(benchIdx, clientX, clientY) {
        const unit = this.benchUnits[benchIdx];
        if (!unit) return;

        const pos = this._getCanvasPos(clientX, clientY);

        this.dragging = true;
        this.dragUnit = unit;
        this.dragSourceType = 'bench';
        this.dragSourceCell = null;
        this.dragSourceBenchIdx = benchIdx;
        this.dragGhostX = pos.x;
        this.dragGhostY = pos.y;
        this.dragStartX = clientX;
        this.dragStartY = clientY;
        this.dragMoved = false;

        this.grid.dragUnit = unit;
        this.grid.dragGhostX = pos.x;
        this.grid.dragGhostY = pos.y;
        this.grid.dragSourceCell = null;

        // Show valid placements
        this.grid.setValidPlacements(true);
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

        document.getElementById('round-num').textContent = this.round;
        document.getElementById('phase-text').textContent = '准备阶段';

        this.currentEnemy = this.enemies[Math.floor(Math.random() * this.enemies.length)];
        document.getElementById('opponent-name').textContent = `对手: ${this.currentEnemy.name}`;

        this._refreshShopFree();
        this.grid.setValidPlacements(true);

        // Clear enemy units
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

        this._updatePlayerHP();
        this._updateManaDisplay();
        this._updateSynergyDisplay();
        this._renderBench();
        this._startTimer();
    }

    _startTimer() {
        clearInterval(this.timerInterval);
        this.timerInterval = setInterval(() => {
            this.phaseTimer--;
            document.getElementById('timer-num').textContent = this.phaseTimer;

            if (this.state === 'prep') {
                this.mana = Math.min(this.mana + 0.05, this.maxMana);
                this._updateManaDisplay();
            }

            if (this.phaseTimer <= 0 && this.state === 'prep') {
                this._startBattle();
            }
        }, 1000);
    }

    _startBattle() {
        this.state = 'battle';
        this.phaseTimer = 60;
        document.getElementById('phase-text').textContent = '对战阶段';
        this.grid.clearValidPlacements();

        const enemyComp = generateEnemyComp(this.round);
        const enemyCells = this.grid.cells.filter(c => !c.isPlayerSide && !c.unit);
        for (let i = 0; i < enemyComp.length && i < enemyCells.length; i++) {
            const idx = Math.floor(Math.random() * enemyCells.length);
            const cell = enemyCells[idx];
            if (!cell.unit) {
                cell.unit = enemyComp[i];
                cell.unit.animX = cell.x;
                cell.unit.animY = cell.y;
                this.particles.emit(cell.x, cell.y, 'spawn', 8);
                enemyCells.splice(idx, 1);
            }
        }

        this.battle.applySynergyBonuses('player');
        this.battle.applySynergyBonuses('enemy');
        this.battle.start();
        this._updateSynergyDisplay();
        sfx.play('round');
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
            const dmg = 2 + this.round;
            this.currentEnemy.hp = Math.max(0, this.currentEnemy.hp - dmg);
            sfx.play('win');
        } else if (winner === 'enemy') {
            resultEl.classList.add('result-lose');
            iconEl.textContent = '💀';
            textEl.textContent = '战败';
            const dmg = 2 + remainingCount;
            dmgEl.textContent = `-${dmg} HP`;
            this.playerHp = Math.max(0, this.playerHp - dmg);
            sfx.play('lose');
        } else {
            iconEl.textContent = '⚖️';
            textEl.textContent = '平局';
            dmgEl.textContent = '';
        }

        this._updatePlayerHP();
        this._updateEnemyHP();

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

        setTimeout(() => {
            resultEl.classList.add('hidden');
            this._nextRound();
        }, 2000);
    }

    _resetGame() {
        for (const cell of this.grid.cells) { cell.unit = null; }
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
        if (!def || this.mana < def.cost || this.state !== 'prep') return;

        // Check for 3-way merge (2 existing + this buy = upgrade)
        if (this._tryStarUpgrade(def)) {
            this.mana -= def.cost;
            this.handCards[index] = null;
            this._updateManaDisplay();
            this._renderCards();
            this._renderBench();
            this._updateSynergyDisplay();
            return;
        }

        const emptyBench = this.benchUnits.findIndex(u => u === null);
        if (emptyBench === -1) return;

        sfx.play('buy');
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
        const matching = [];
        for (let i = 0; i < this.benchUnits.length; i++) {
            const u = this.benchUnits[i];
            if (u && u.id === def.id && u.stars === 1) {
                matching.push({ type: 'bench', index: i });
            }
        }
        for (const cell of this.grid.cells) {
            if (cell.unit && cell.unit.team === 'player' && cell.unit.id === def.id && cell.unit.stars === 1) {
                matching.push({ type: 'board', cell });
            }
        }

        if (matching.length >= 2) {
            const target = matching[0];
            const toRemove = matching[1];

            if (toRemove.type === 'bench') this.benchUnits[toRemove.index] = null;
            else toRemove.cell.unit = null;

            const upgraded = createUnit(UNIT_DEFS.find(d => d.id === def.id), 'player', 2);
            if (target.type === 'bench') {
                this.benchUnits[target.index] = upgraded;
                this._showMergeEffect_bench(target.index);
            } else {
                target.cell.unit = upgraded;
                upgraded.animX = target.cell.x;
                upgraded.animY = target.cell.y;
                this.particles.emit(target.cell.x, target.cell.y, 'spawn', 20);
                this._showMergeText(target.cell.x, target.cell.y, 2);
            }
            return true;
        }
        return false;
    }

    // ===== UI Updates =====
    _updateManaDisplay() {
        document.getElementById('mana-fill').style.width = `${(this.mana / this.maxMana) * 100}%`;
        document.getElementById('mana-text').textContent = `${Math.floor(this.mana)}/${this.maxMana}`;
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
                slot.style.opacity = enemy.hp <= 0 ? '0.3' : '1';
            }
        }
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
            div.innerHTML = `<span class="synergy-icon">${syn.icon}</span><span class="synergy-count">${count}/${threshold}</span>`;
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
            slot.classList.toggle('occupied', !!unit);

            if (unit) {
                const starsHtml = unit.stars > 1 ? `<span class="bench-stars">${'⭐'.repeat(unit.stars)}</span>` : '';
                slot.innerHTML = `<span class="unit-mini">${unit.icon}</span>${starsHtml}`;
            } else {
                slot.innerHTML = '';
            }
        }
    }

    // ===== Tooltip =====
    _handleTooltip(clientX, clientY) {
        if (this.dragging) {
            this._hideTooltip();
            return;
        }

        const pos = this._getCanvasPos(clientX, clientY);
        const cell = this.grid.getCellAt(pos.x, pos.y);

        if (cell && cell.unit && !cell.unit.isDead) {
            const unit = cell.unit;
            if (this.tooltipUnit !== unit) {
                this.tooltipUnit = unit;
                this._showTooltip(unit, clientX, clientY);
            } else {
                this._moveTooltip(clientX, clientY);
            }
        } else {
            this._hideTooltip();
        }
    }

    _showTooltip(unit, cx, cy) {
        const t = this.tooltipEl;
        t.classList.remove('hidden');

        document.getElementById('tooltip-icon').textContent = unit.icon;
        document.getElementById('tooltip-name').textContent = unit.name;
        document.getElementById('tooltip-stars').textContent = '⭐'.repeat(unit.stars);
        document.getElementById('tooltip-hp').textContent = `${unit.hp}/${unit.maxHp}`;
        document.getElementById('tooltip-atk').textContent = unit.atk;
        document.getElementById('tooltip-def').textContent = unit.def;
        document.getElementById('tooltip-spd').textContent = unit.atkSpeed.toFixed(1);
        document.getElementById('tooltip-range').textContent = unit.range;

        // Synergies
        const synEl = document.getElementById('tooltip-synergies');
        synEl.innerHTML = unit.synergies.map(s => {
            const syn = SYNERGIES[s];
            return syn ? `<span class="tooltip-synergy-tag">${syn.icon} ${syn.name}</span>` : '';
        }).join('');

        // Skill
        const skillEl = document.getElementById('tooltip-skill');
        if (unit.skill) {
            const sk = unit.skill;
            let desc = `🔮 ${sk.name}`;
            if (sk.dmg) desc += ` (${sk.dmg}伤害)`;
            if (sk.heal) desc += ` (${sk.heal}治疗)`;
            if (sk.shield) desc += ` (${sk.shield}护盾)`;
            if (sk.aoe) desc += ' [范围]';
            if (sk.stun) desc += ` [眩晕${sk.stun}s]`;
            desc += ` | ${unit.mana}/${unit.maxMana}蓝`;
            skillEl.textContent = desc;
        } else {
            skillEl.textContent = '';
        }

        this._moveTooltip(cx, cy);
    }

    _moveTooltip(cx, cy) {
        const container = document.getElementById('game-container').getBoundingClientRect();
        const t = this.tooltipEl;
        let left = cx - container.left + 15;
        let top = cy - container.top - 10;

        // Keep in bounds
        if (left + 200 > container.width) left = cx - container.left - 210;
        if (top + 180 > container.height) top = container.height - 180;
        if (top < 0) top = 5;

        t.style.left = left + 'px';
        t.style.top = top + 'px';
    }

    _hideTooltip() {
        this.tooltipEl.classList.add('hidden');
        this.tooltipUnit = null;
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

        if (this.state === 'battle') {
            this.battle.update(dt, time);
        }

        this.particles.update(dt);
        this.grid.draw(time);
        this.particles.draw();

        this.animFrame = requestAnimationFrame((t) => this._render(t));
    }
}

// ===== Launch =====
window.addEventListener('DOMContentLoaded', () => {
    const segments = document.getElementById('mana-segments');
    for (let i = 0; i < 10; i++) {
        segments.appendChild(document.createElement('div'));
    }
    window.game = new Game();
});
