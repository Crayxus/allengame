// ===== Battle Engine =====
class BattleEngine {
    constructor(grid, particles) {
        this.grid = grid;
        this.particles = particles;
        this.isRunning = false;
        this.battleTime = 0;
        this.onUnitDeath = null;
        this.onBattleEnd = null;
        this.onDamageDealt = null;
    }

    start() {
        this.isRunning = true;
        this.battleTime = 0;
    }

    stop() {
        this.isRunning = false;
    }

    getUnits(team) {
        return this.grid.cells
            .filter(c => c.unit && c.unit.team === team && !c.unit.isDead)
            .map(c => ({ cell: c, unit: c.unit }));
    }

    update(dt, time) {
        if (!this.isRunning) return;
        this.battleTime += dt;

        const playerUnits = this.getUnits('player');
        const enemyUnits = this.getUnits('enemy');

        // Check battle end
        if (playerUnits.length === 0 || enemyUnits.length === 0) {
            this.isRunning = false;
            const winner = playerUnits.length > 0 ? 'player' : enemyUnits.length > 0 ? 'enemy' : 'draw';
            const remaining = winner === 'player' ? playerUnits : enemyUnits;
            if (this.onBattleEnd) {
                this.onBattleEnd(winner, remaining.length);
            }
            return;
        }

        // Update each unit
        for (const { cell, unit } of [...playerUnits, ...enemyUnits]) {
            if (unit.isDead) continue;

            // Update buffs
            this._updateBuffs(unit, dt);

            // Attack cooldown
            unit.attackCooldown -= dt;

            // Find target
            const enemies = unit.team === 'player' ? enemyUnits : playerUnits;
            if (enemies.length === 0) continue;

            const target = this._findTarget(cell, unit, enemies);
            if (!target) continue;

            const dist = this._hexDist(cell, target.cell);

            if (dist <= unit.range) {
                // In range - attack
                if (unit.attackCooldown <= 0) {
                    this._attack(cell, unit, target.cell, target.unit, time);
                    unit.attackCooldown = 1.0 / unit.atkSpeed;
                }
                // Reset animation position
                unit.animX = cell.x;
                unit.animY = cell.y;
            } else {
                // Move towards target
                this._moveTowards(cell, unit, target.cell, dt, time);
            }
        }
    }

    _findTarget(fromCell, unit, enemies) {
        let closest = null;
        let closestDist = Infinity;

        for (const enemy of enemies) {
            if (enemy.unit.isDead) continue;
            const dist = this._hexDist(fromCell, enemy.cell);
            if (dist < closestDist) {
                closestDist = dist;
                closest = enemy;
            }
        }
        return closest;
    }

    _hexDist(cell1, cell2) {
        // Offset to cube coordinates
        const cube1 = this._offsetToCube(cell1.row, cell1.col);
        const cube2 = this._offsetToCube(cell2.row, cell2.col);
        return Math.max(
            Math.abs(cube1.x - cube2.x),
            Math.abs(cube1.y - cube2.y),
            Math.abs(cube1.z - cube2.z)
        );
    }

    _offsetToCube(row, col) {
        const x = col - Math.floor(row / 2);
        const z = row;
        const y = -x - z;
        return { x, y, z };
    }

    _moveTowards(fromCell, unit, toCell, dt, time) {
        // Find best adjacent cell closer to target
        const neighbors = this._getNeighbors(fromCell);
        let bestCell = null;
        let bestDist = this._hexDist(fromCell, toCell);

        for (const n of neighbors) {
            if (n.unit && n.unit !== unit) continue;
            const dist = this._hexDist(n, toCell);
            if (dist < bestDist) {
                bestDist = dist;
                bestCell = n;
            }
        }

        if (bestCell && !bestCell.unit) {
            // Smooth animation
            const moveSpeed = 60; // pixels per second
            if (unit.animX === undefined) {
                unit.animX = fromCell.x;
                unit.animY = fromCell.y;
            }

            const dx = bestCell.x - unit.animX;
            const dy = bestCell.y - unit.animY;
            const pixDist = Math.sqrt(dx * dx + dy * dy);

            if (pixDist < 2) {
                // Arrived at new cell
                fromCell.unit = null;
                bestCell.unit = unit;
                unit.animX = bestCell.x;
                unit.animY = bestCell.y;
            } else {
                const step = Math.min(moveSpeed * dt, pixDist);
                unit.animX += (dx / pixDist) * step;
                unit.animY += (dy / pixDist) * step;

                // Temporarily keep unit in original cell
                // (will move on arrival)
            }
        }
    }

    _getNeighbors(cell) {
        const { row, col } = cell;
        const isOdd = row % 2 === 1;
        const dirs = isOdd
            ? [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]]
            : [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]];

        return dirs
            .map(([dr, dc]) => this.grid.getCell(row + dr, col + dc))
            .filter(c => c != null);
    }

    _attack(fromCell, attacker, toCell, defender, time) {
        attacker.attackAnim = time;

        // Calculate damage
        const isCrit = Math.random() < 0.15;
        let baseDmg = attacker.atk;

        // Apply buffs
        for (const buff of attacker.buffs) {
            if (buff.atk) baseDmg *= buff.atk;
        }

        const dmgReduction = defender.def / (defender.def + 100);
        let damage = Math.round(baseDmg * (1 - dmgReduction) * (isCrit ? 2 : 1));

        // Shield absorb
        if (defender.shield > 0) {
            const absorbed = Math.min(defender.shield, damage);
            defender.shield -= absorbed;
            damage -= absorbed;
        }

        defender.hp -= damage;
        defender.hitAnim = time;

        // Gain mana
        attacker.mana = Math.min(attacker.mana + 10, attacker.maxMana);
        defender.mana = Math.min(defender.mana + 5, defender.maxMana);

        // Particles & SFX
        const px = toCell.unit ? (toCell.unit.animX || toCell.x) : toCell.x;
        const py = toCell.unit ? (toCell.unit.animY || toCell.y) : toCell.y;
        this.particles.emit(px, py, isCrit ? 'crit' : 'hit', isCrit ? 12 : 6);
        if (typeof sfx !== 'undefined') sfx.play(isCrit ? 'crit' : 'hit');

        // Projectile for ranged
        if (attacker.range > 1) {
            const ax = attacker.animX || fromCell.x;
            const ay = attacker.animY || fromCell.y;
            this.particles.emitLine(ax, ay, px, py, 'magic');
        }

        // Damage number
        if (this.onDamageDealt) {
            this.onDamageDealt(px, py, damage, isCrit);
        }

        // Check skill
        if (attacker.mana >= attacker.maxMana) {
            this._castSkill(fromCell, attacker, toCell, defender, time);
        }

        // Check death
        if (defender.hp <= 0) {
            defender.hp = 0;
            defender.isDead = true;
            this.particles.emit(px, py, 'death', 15);
            if (this.onUnitDeath) {
                this.onUnitDeath(defender);
            }
            // Small delay then remove
            setTimeout(() => {
                toCell.unit = null;
            }, 500);
        }
    }

    _castSkill(fromCell, caster, toCell, target, time) {
        caster.mana = 0;
        const skill = caster.skill;
        if (!skill) return;
        if (typeof sfx !== 'undefined') sfx.play('skill');

        const px = toCell.unit ? (toCell.unit.animX || toCell.x) : toCell.x;
        const py = toCell.unit ? (toCell.unit.animY || toCell.y) : toCell.y;

        // Damage skills
        if (skill.dmg) {
            if (skill.aoe) {
                // AOE damage to nearby enemies
                const enemies = caster.team === 'player'
                    ? this.getUnits('enemy')
                    : this.getUnits('player');

                const aoeRange = skill.range || 2;
                for (const e of enemies) {
                    if (this._hexDist(toCell, e.cell) <= aoeRange && !e.unit.isDead) {
                        const dmg = Math.round(skill.dmg * (1 - e.unit.def / (e.unit.def + 100)));
                        e.unit.hp -= dmg;
                        e.unit.hitAnim = time;
                        const ex = e.unit.animX || e.cell.x;
                        const ey = e.unit.animY || e.cell.y;
                        this.particles.emit(ex, ey, 'fire', 15);
                        if (this.onDamageDealt) {
                            this.onDamageDealt(ex, ey, dmg, true);
                        }
                        if (e.unit.hp <= 0) {
                            e.unit.hp = 0;
                            e.unit.isDead = true;
                            this.particles.emit(ex, ey, 'death', 15);
                            setTimeout(() => { e.cell.unit = null; }, 500);
                        }
                    }
                }
            } else {
                // Single target
                if (target && !target.isDead) {
                    const dmg = Math.round(skill.dmg * (1 - target.def / (target.def + 100)));
                    target.hp -= dmg;
                    target.hitAnim = time;
                    this.particles.emit(px, py, 'magic', 12);
                    if (this.onDamageDealt) {
                        this.onDamageDealt(px, py, dmg, true);
                    }
                    if (target.hp <= 0) {
                        target.hp = 0;
                        target.isDead = true;
                        this.particles.emit(px, py, 'death', 15);
                        setTimeout(() => { toCell.unit = null; }, 500);
                    }
                }
            }
        }

        // Heal skills
        if (skill.heal) {
            const allies = this.getUnits(caster.team);
            for (const a of allies) {
                if (this._hexDist(fromCell, a.cell) <= (skill.range || 2)) {
                    const healAmt = Math.min(skill.heal, a.unit.maxHp - a.unit.hp);
                    a.unit.hp += healAmt;
                    const ax = a.unit.animX || a.cell.x;
                    const ay = a.unit.animY || a.cell.y;
                    this.particles.emit(ax, ay, 'heal', 8);
                    if (this.onDamageDealt && healAmt > 0) {
                        this.onDamageDealt(ax, ay, healAmt, false, true);
                    }
                }
            }
        }

        // Shield skills
        if (skill.shield) {
            const allies = this.getUnits(caster.team);
            for (const a of allies) {
                if (this._hexDist(fromCell, a.cell) <= (skill.range || 2)) {
                    a.unit.shield += skill.shield;
                    const ax = a.unit.animX || a.cell.x;
                    const ay = a.unit.animY || a.cell.y;
                    this.particles.emit(ax, ay, 'shield', 10);
                }
            }
        }

        // Self buff
        if (skill.selfBuff) {
            caster.buffs.push({
                ...skill.selfBuff,
                remaining: skill.selfBuff.duration
            });
        }

        // Stun
        if (skill.stun && target && !target.isDead) {
            target.attackCooldown += skill.stun;
        }
    }

    _updateBuffs(unit, dt) {
        for (let i = unit.buffs.length - 1; i >= 0; i--) {
            unit.buffs[i].remaining -= dt;
            if (unit.buffs[i].remaining <= 0) {
                unit.buffs.splice(i, 1);
            }
        }
    }

    applySynergyBonuses(team) {
        const units = this.getUnits(team);
        const synergyCounts = {};

        for (const { unit } of units) {
            for (const syn of unit.synergies) {
                synergyCounts[syn] = (synergyCounts[syn] || 0) + 1;
            }
        }

        const activeSynergies = [];
        for (const [syn, count] of Object.entries(synergyCounts)) {
            const def = SYNERGIES[syn];
            if (!def) continue;

            let tier = -1;
            for (let i = def.thresholds.length - 1; i >= 0; i--) {
                if (count >= def.thresholds[i]) {
                    tier = i;
                    break;
                }
            }

            if (tier >= 0) {
                activeSynergies.push({ synergy: syn, tier, count });
                // Apply bonuses
                for (const { unit } of units) {
                    if (!unit.synergies.includes(syn)) continue;
                    switch (syn) {
                        case 'warrior':
                            unit.atk = Math.round(unit.atk * (tier === 0 ? 1.15 : 1.35));
                            break;
                        case 'mage':
                            // Increase skill damage
                            if (unit.skill && unit.skill.dmg) {
                                unit.skill.dmg = Math.round(unit.skill.dmg * (tier === 0 ? 1.2 : 1.45));
                            }
                            break;
                        case 'ranger':
                            unit.atkSpeed *= (tier === 0 ? 1.25 : 1.5);
                            break;
                        case 'tank':
                            unit.def += (tier === 0 ? 30 : 60);
                            break;
                        case 'assassin':
                            // Handled in crit calculation
                            break;
                        case 'healer':
                            // Handled in battle tick
                            break;
                        case 'dragon':
                            if (unit.skill && unit.skill.dmg) {
                                unit.skill.dmg = Math.round(unit.skill.dmg * 1.5);
                            }
                            break;
                        case 'elemental':
                            unit.def += (tier === 0 ? 10 : 25);
                            break;
                    }
                }
            }
        }

        return { synergyCounts, activeSynergies };
    }
}
