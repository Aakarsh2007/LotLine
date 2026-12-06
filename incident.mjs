import { DatabaseSync } from 'node:sqlite';
import { randomInt } from 'node:crypto';

export const branches = ['Central', 'Northside', 'Riverside'];
export const dishes = [
  { name: 'Green Sauce Bowl', batch: 'GS-12' },
  { name: 'Green Sauce Wrap', batch: 'GS-12' },
  { name: 'Tomato Soup', batch: null },
];
export const recall = { lot: 'HERB-427', batch: 'GS-12' };
const prepBatches = [{ id: 'GS-12', inputs: ['HERB-427'] }];

function affectedDishes(lot, localBatches) {
  const seen = new Set([lot]);
  let added;
  do {
    added = false;
    for (const batch of prepBatches) {
      if (!seen.has(batch.id) && batch.inputs.some(input => seen.has(input))) {
        seen.add(batch.id);
        added = true;
      }
    }
  } while (added);
  return dishes.filter(dish => localBatches.includes(dish.batch) && seen.has(dish.batch)).map(dish => dish.name);
}

export function openStore(path) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA busy_timeout = 5000; CREATE TABLE IF NOT EXISTS incidents (code TEXT PRIMARY KEY, data TEXT NOT NULL)');
  db.exec('CREATE TABLE IF NOT EXISTS callback_limits (destination TEXT PRIMARY KEY, next_allowed INTEGER NOT NULL)');
  const read = db.prepare('SELECT data FROM incidents WHERE code = ?');
  const write = db.prepare('UPDATE incidents SET data = ? WHERE code = ?');
  const add = db.prepare('INSERT INTO incidents VALUES (?, ?)');
  const get = code => {
    const row = read.get(code);
    return row && JSON.parse(row.data);
  };

  function update(code, change) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const state = get(code);
      const result = state && change(state);
      if (state) write.run(JSON.stringify(state), code);
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  return {
    get,
    update,
    reserveCallback(destination, now = Date.now()) {
      const statement = db.prepare(`INSERT INTO callback_limits VALUES (?, ?)
        ON CONFLICT(destination) DO UPDATE SET next_allowed = excluded.next_allowed
        WHERE callback_limits.next_allowed <= ?`);
      return statement.run(destination, now + 60_000, now).changes === 1;
    },
    create() {
      let code;
      do { code = String(randomInt(10000000, 100000000)); } while (get(code));
      const state = {
        ...recall,
        locations: { Central: {
          checkout: 'verified',
          stock: 'awaiting confirmation',
          heldDishes: affectedDishes(recall.lot, [recall.batch]),
        } },
        events: [],
      };
      log(state, 'Recall authorized', `${recall.lot} → ${recall.batch} → Central`);
      add.run(code, JSON.stringify(state));
      return code;
    },
    confirm(code, branch) {
      if (!branches.slice(1).includes(branch)) return false;
      return update(code, state => {
        if (state.locations[branch]) return false;
        const heldDishes = affectedDishes(state.lot, [state.batch]);
        if (heldDishes.length === 0) return false;
        state.locations[branch] = { checkout: 'verified', stock: 'awaiting confirmation', followUp: 'queued', heldDishes };
        log(state, 'Transfer confirmed and checkout hold applied', `${state.lot} → ${state.batch} → ${branch} → ${heldDishes.join(', ')}`);
        return true;
      });
    },
    order(code, branch, name) {
      const dish = dishes.find(item => item.name === name);
      if (!branches.includes(branch) || !dish) return null;
      return update(code, state => {
        const location = state.locations[branch];
        const heldDishes = location?.heldDishes ?? affectedDishes(state.lot, [state.batch]);
        const blocked = location?.checkout === 'verified' && heldDishes.includes(dish.name);
        log(state, blocked ? 'Checkout rejected' : 'Demo order accepted', `${branch} · ${name}`);
        return { blocked };
      });
    },
  };
}

export function log(state, title, detail) {
  state.events.push({ title, detail, at: new Date().toISOString() });
}
