/*! royashbrook/quarry · src/engine.ts · MIT
MIT License

Copyright (c) 2026 Roy Ashbrook

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
const ORES = {
    stone: {
        value: 1,
        hp: 4
    },
    coal: {
        value: 2,
        hp: 5
    },
    copper: {
        value: 4,
        hp: 6
    },
    gold: {
        value: 8,
        hp: 8
    },
    crystal: {
        value: 20,
        hp: 10
    }
};
const UPGRADES = {
    pick: {
        base: 12,
        growth: 1.7,
        max: 8,
        stride: 4
    },
    pack: {
        base: 10,
        growth: 1.6,
        max: 10,
        stride: 5
    },
    boots: {
        base: 15,
        growth: 1.8,
        max: 6,
        stride: 3
    },
    swing: {
        base: 40,
        growth: 1.8,
        max: 5,
        stride: 3
    },
    reach: {
        base: 60,
        growth: 1.9,
        max: 4,
        stride: 2
    },
    cart: {
        base: 80,
        growth: 1.9,
        max: 4,
        stride: 2
    }
};
const defaultSave = ()=>({
        version: 2,
        coins: 0,
        upgrades: {
            pick: 0,
            pack: 0,
            boots: 0,
            swing: 0,
            reach: 0,
            cart: 0
        },
        lifetime: 0,
        contract: null,
        contractsDone: 0,
        monument: 0,
        monumentPaid: 0,
        mine: 0,
        mines: [
            {
                helpers: 0,
                gates: 0,
                gatePaid: 0
            }
        ],
        prestige: 0
    });
const currentMine = (save)=>save.mines[save.mine];
const mineMultiplier = (mine)=>Math.pow(3, mine);
const prestigeMultiplier = (save)=>1 + save.prestige * 0.5;
const earnScale = (state)=>mineMultiplier(state.save.mine) * prestigeMultiplier(state.save);
const pickDamage = (state)=>1 + state.save.upgrades.pick;
const capacity = (state)=>8 + state.save.upgrades.pack * 4;
const walkSpeed = (state)=>200 + state.save.upgrades.boots * 30;
const swingSeconds = (state)=>0.32 * Math.pow(0.92, state.save.upgrades.swing);
const mineReach = (state)=>54 + state.save.upgrades.reach * 14;
const distance = (a, b)=>Math.hypot(a.x - b.x, a.y - b.y);
function upgradeMax(id, minesUnlocked) {
    return UPGRADES[id].max + UPGRADES[id].stride * Math.max(0, minesUnlocked - 1);
}
function upgradePrice(id, level) {
    const rule = UPGRADES[id];
    return Math.round(rule.base * Math.pow(rule.growth, level));
}
function buyUpgrade(state, id) {
    const level = state.save.upgrades[id];
    if (level >= upgradeMax(id, state.save.mines.length)) return false;
    const price = upgradePrice(id, level);
    if (state.save.coins < price) return false;
    state.save.coins -= price;
    state.save.upgrades[id] = level + 1;
    state.pings.push('buy');
    return true;
}
function nextContract(contractsDone, gates, mine = 0, legacy = 1) {
    const pool = [
        'stone',
        'coal'
    ].concat(gates >= 1 ? [
        'coal',
        'copper',
        'gold'
    ] : []).concat(gates >= 2 ? [
        'gold',
        'crystal'
    ] : []);
    const ore = pool[(contractsDone * 31 + 17) % pool.length];
    const need = 4 + contractsDone * 7 % 4 * 2 + gates * 5 + mine * 5;
    const reward = Math.round(need * ORES[ore].value * 2 * mineMultiplier(mine) * legacy);
    return {
        ore,
        need,
        done: 0,
        reward
    };
}
function creditContract(state, ore) {
    const contract = state.save.contract;
    if (!contract || ore !== contract.ore) return;
    contract.done += 1;
    if (contract.done < contract.need) return;
    state.save.coins += contract.reward;
    state.save.lifetime += contract.reward;
    state.save.contractsDone += 1;
    state.floats.push({
        x: DEPOT.x,
        y: DEPOT.y - 96,
        text: `奖励 +${contract.reward}!`,
        age: 0,
        kind: 'coin'
    });
    state.save.contract = nextContract(state.save.contractsDone, currentMine(state.save).gates, state.save.mine, prestigeMultiplier(state.save));
    state.shake = 0.2;
    state.pings.push('contract');
}
function mine(state, dt) {
    const target = state.rocks.find((rock)=>rock.respawn === 0 && distance(rock, state.player) < mineReach(state));
    state.player.swinging = Boolean(target) && state.stack.length < capacity(state);
    if (!target || !state.player.swinging) {
        state.player.swing = 0;
        return;
    }
    state.player.swing += dt;
    if (state.player.swing < swingSeconds(state)) return;
    state.player.swing = 0;
    target.wobble = 1;
    state.pings.push('swing');
    const damage = Math.min(pickDamage(state), target.hp);
    const chunks = Math.min(damage, capacity(state) - state.stack.length);
    target.hp -= damage;
    for(let i = 0; i < chunks; i++){
        state.stack.push(target.ore);
        state.chips.push({
            x: target.x,
            y: target.y - 20,
            vx: -40 + i * 37 % 80,
            vy: -170 - i * 23 % 60,
            age: 0,
            ore: target.ore
        });
    }
    for(let i = 0; i < 5; i++){
        state.sparks.push({
            x: target.x,
            y: target.y - 26,
            vx: -110 + i * 55,
            vy: -160 - i * 31 % 70,
            age: 0
        });
    }
    state.floats.push({
        x: target.x,
        y: target.y - 55,
        text: `+${chunks}`,
        age: 0,
        kind: 'ore'
    });
    if (target.hp <= 0) {
        target.respawn = 9;
        state.shake = 0.28;
        state.pings.push('break');
    }
}
function sell(state, dt) {
    if (distance(DEPOT, state.player) > 80 || state.stack.length === 0) {
        state.sellTimer = 0;
        return;
    }
    state.sellTimer += dt;
    if (state.sellTimer < 0.09) return;
    state.sellTimer = 0;
    const ore = state.stack.pop();
    const value = Math.round(ORES[ore].value * earnScale(state));
    state.save.coins += value;
    state.save.lifetime += value;
    state.pings.push('coin');
    state.floats.push({
        x: DEPOT.x,
        y: DEPOT.y - 60,
        text: `+${value}`,
        age: 0,
        kind: 'coin'
    });
    creditContract(state, ore);
}
function updateChips(state, dt) {
    for (const chip of state.chips){
        chip.age += dt;
        chip.vy += 420 * dt;
        chip.x += chip.vx * dt;
        chip.y += chip.vy * dt;
    }
    state.chips = state.chips.filter((chip)=>chip.age < 0.75);
}
