// ===== Unit & Card Definitions =====

const SYNERGIES = {
    warrior: { name: '战士', icon: '⚔️', thresholds: [2, 4], bonuses: ['攻击+15%', '攻击+35%'] },
    mage:    { name: '法师', icon: '🔮', thresholds: [2, 4], bonuses: ['法强+20%', '法强+45%'] },
    ranger:  { name: '游侠', icon: '🏹', thresholds: [2, 3], bonuses: ['攻速+25%', '攻速+50%'] },
    tank:    { name: '守护', icon: '🛡️', thresholds: [2, 4], bonuses: ['护甲+30', '护甲+60'] },
    assassin:{ name: '刺客', icon: '🗡️', thresholds: [2, 3], bonuses: ['暴击+25%', '暴击+50%'] },
    healer:  { name: '治疗', icon: '💚', thresholds: [2],    bonuses: ['全体每秒回复3%HP'] },
    dragon:  { name: '龙族', icon: '🐉', thresholds: [2],    bonuses: ['技能伤害+50%'] },
    elemental:{ name: '元素', icon: '🌀', thresholds: [2, 4], bonuses: ['减伤10%', '减伤25%'] },
};

const UNIT_DEFS = [
    // Cost 1 - Common
    {
        id: 'swordsman', name: '剑士', icon: '🗡️', cost: 1, rarity: 'common',
        synergies: ['warrior'],
        hp: 500, atk: 45, def: 20, atkSpeed: 1.0, range: 1,
        mana: 0, maxMana: 60, skill: { name: '旋风斩', dmg: 80, aoe: true, range: 1 }
    },
    {
        id: 'archer', name: '弓箭手', icon: '🏹', cost: 1, rarity: 'common',
        synergies: ['ranger'],
        hp: 350, atk: 55, def: 10, atkSpeed: 1.2, range: 3,
        mana: 0, maxMana: 50, skill: { name: '穿透箭', dmg: 120, aoe: false, range: 4 }
    },
    {
        id: 'goblin', name: '哥布林', icon: '👺', cost: 1, rarity: 'common',
        synergies: ['assassin'],
        hp: 300, atk: 60, def: 8, atkSpeed: 1.5, range: 1,
        mana: 0, maxMana: 40, skill: { name: '毒刃', dmg: 70, dot: true }
    },
    {
        id: 'slime', name: '史莱姆', icon: '🟢', cost: 1, rarity: 'common',
        synergies: ['elemental'],
        hp: 450, atk: 30, def: 15, atkSpeed: 0.8, range: 1,
        mana: 0, maxMana: 70, skill: { name: '分裂', summon: true }
    },

    // Cost 2 - Common/Rare
    {
        id: 'knight', name: '骑士', icon: '🛡️', cost: 2, rarity: 'common',
        synergies: ['warrior', 'tank'],
        hp: 750, atk: 40, def: 45, atkSpeed: 0.7, range: 1,
        mana: 0, maxMana: 80, skill: { name: '盾击', dmg: 60, stun: 1.5 }
    },
    {
        id: 'mage', name: '法师', icon: '🧙', cost: 2, rarity: 'rare',
        synergies: ['mage'],
        hp: 380, atk: 70, def: 12, atkSpeed: 0.9, range: 3,
        mana: 0, maxMana: 60, skill: { name: '火球术', dmg: 200, aoe: true, range: 3 }
    },
    {
        id: 'wolf', name: '战狼', icon: '🐺', cost: 2, rarity: 'common',
        synergies: ['ranger', 'assassin'],
        hp: 420, atk: 65, def: 15, atkSpeed: 1.3, range: 1,
        mana: 0, maxMana: 50, skill: { name: '撕咬', dmg: 150, lifesteal: 0.3 }
    },
    {
        id: 'priest', name: '牧师', icon: '⛪', cost: 2, rarity: 'rare',
        synergies: ['healer'],
        hp: 400, atk: 30, def: 15, atkSpeed: 0.8, range: 2,
        mana: 0, maxMana: 70, skill: { name: '治愈之光', heal: 200, aoe: true, range: 2 }
    },

    // Cost 3 - Rare
    {
        id: 'berserker', name: '狂战士', icon: '🪓', cost: 3, rarity: 'rare',
        synergies: ['warrior'],
        hp: 650, atk: 90, def: 18, atkSpeed: 1.1, range: 1,
        mana: 0, maxMana: 50, skill: { name: '狂暴', selfBuff: { atk: 1.5, speed: 1.5, duration: 4 } }
    },
    {
        id: 'warlock', name: '术士', icon: '🔮', cost: 3, rarity: 'rare',
        synergies: ['mage', 'dragon'],
        hp: 450, atk: 80, def: 15, atkSpeed: 0.8, range: 3,
        mana: 0, maxMana: 80, skill: { name: '暗影爆发', dmg: 280, aoe: true, range: 2 }
    },
    {
        id: 'paladin', name: '圣骑士', icon: '⚜️', cost: 3, rarity: 'rare',
        synergies: ['tank', 'healer'],
        hp: 900, atk: 50, def: 50, atkSpeed: 0.6, range: 1,
        mana: 0, maxMana: 90, skill: { name: '神圣护盾', shield: 300, aoe: true, range: 2 }
    },
    {
        id: 'ninja', name: '忍者', icon: '🥷', cost: 3, rarity: 'rare',
        synergies: ['assassin'],
        hp: 400, atk: 100, def: 10, atkSpeed: 1.4, range: 1,
        mana: 0, maxMana: 40, skill: { name: '影分身', clone: true }
    },

    // Cost 4 - Epic
    {
        id: 'dragon_knight', name: '龙骑士', icon: '🐲', cost: 4, rarity: 'epic',
        synergies: ['dragon', 'warrior'],
        hp: 1000, atk: 95, def: 40, atkSpeed: 0.8, range: 1,
        mana: 0, maxMana: 100, skill: { name: '龙息', dmg: 350, aoe: true, range: 2, cone: true }
    },
    {
        id: 'archmage', name: '大魔导师', icon: '🌟', cost: 4, rarity: 'epic',
        synergies: ['mage', 'elemental'],
        hp: 500, atk: 110, def: 20, atkSpeed: 0.7, range: 4,
        mana: 0, maxMana: 80, skill: { name: '陨石术', dmg: 450, aoe: true, range: 3 }
    },
    {
        id: 'golem', name: '岩石巨人', icon: '🗿', cost: 4, rarity: 'epic',
        synergies: ['tank', 'elemental'],
        hp: 1800, atk: 40, def: 70, atkSpeed: 0.4, range: 1,
        mana: 0, maxMana: 120, skill: { name: '地震', dmg: 200, aoe: true, range: 2, stun: 1 }
    },

    // Cost 5 - Legendary
    {
        id: 'phoenix', name: '凤凰', icon: '🔥', cost: 5, rarity: 'legendary',
        synergies: ['dragon', 'elemental'],
        hp: 800, atk: 130, def: 25, atkSpeed: 1.0, range: 2,
        mana: 0, maxMana: 100, skill: { name: '涅槃', revive: true, dmg: 400, aoe: true }
    },
    {
        id: 'shadow_lord', name: '暗影领主', icon: '👿', cost: 5, rarity: 'legendary',
        synergies: ['assassin', 'mage'],
        hp: 700, atk: 150, def: 20, atkSpeed: 1.2, range: 2,
        mana: 0, maxMana: 60, skill: { name: '暗影风暴', dmg: 500, aoe: true, range: 3 }
    },
];

// Card pool weights by player level
const POOL_WEIGHTS = {
    1:  [100, 0,  0,  0,  0],
    2:  [100, 0,  0,  0,  0],
    3:  [75,  25, 0,  0,  0],
    4:  [55,  30, 15, 0,  0],
    5:  [45,  33, 20, 2,  0],
    6:  [30,  35, 25, 8,  2],
    7:  [20,  30, 30, 15, 5],
    8:  [15,  25, 30, 20, 10],
    9:  [10,  15, 25, 30, 20],
    10: [5,   10, 20, 35, 30],
};

function createUnit(def, team, stars = 1) {
    const starMult = stars === 2 ? 1.8 : stars === 3 ? 3.2 : 1;
    return {
        id: def.id,
        name: def.name,
        icon: def.icon,
        cost: def.cost,
        rarity: def.rarity,
        synergies: [...def.synergies],
        team: team,
        stars: stars,
        hp: Math.round(def.hp * starMult),
        maxHp: Math.round(def.hp * starMult),
        atk: Math.round(def.atk * starMult),
        def: def.def + (stars - 1) * 5,
        atkSpeed: def.atkSpeed,
        range: def.range,
        mana: 0,
        maxMana: def.maxMana,
        skill: { ...def.skill },
        // Animation state
        attackAnim: null,
        hitAnim: null,
        animX: undefined,
        animY: undefined,
        isDead: false,
        // Battle state
        target: null,
        attackCooldown: 0,
        buffs: [],
        shield: 0,
    };
}

function getRandomCards(level, count = 4) {
    const weights = POOL_WEIGHTS[Math.min(level, 10)];
    const cards = [];

    for (let i = 0; i < count; i++) {
        // Pick cost tier
        const roll = Math.random() * 100;
        let cumulative = 0;
        let costTier = 1;
        for (let t = 0; t < 5; t++) {
            cumulative += weights[t];
            if (roll < cumulative) {
                costTier = t + 1;
                break;
            }
        }

        // Pick random unit from that cost tier
        const pool = UNIT_DEFS.filter(u => u.cost === costTier);
        if (pool.length > 0) {
            cards.push(pool[Math.floor(Math.random() * pool.length)]);
        } else {
            // Fallback to cost 1
            const fallback = UNIT_DEFS.filter(u => u.cost === 1);
            cards.push(fallback[Math.floor(Math.random() * fallback.length)]);
        }
    }

    return cards;
}

function generateEnemyComp(round) {
    // Generate enemy army based on round number
    const budget = Math.min(3 + round * 2, 25);
    const units = [];
    let spent = 0;

    while (spent < budget && units.length < 6) {
        const maxCost = Math.min(budget - spent, Math.min(Math.ceil(round / 2), 5));
        const pool = UNIT_DEFS.filter(u => u.cost <= maxCost);
        if (pool.length === 0) break;

        const def = pool[Math.floor(Math.random() * pool.length)];
        const stars = round >= 6 && Math.random() < 0.3 ? 2 : 1;
        units.push(createUnit(def, 'enemy', stars));
        spent += def.cost;
    }

    return units;
}
