const fs = require('fs');
const { shardCount } = require('./players.js');

const { readFile, writeFile } = fs.promises;

const playersDir = 'docs/assets/data/players';

function nameKey(name) {
  return `${name}`.toLowerCase().replace(/\s+/g, '');
}

async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    return fallback;
  }
}

async function collectPlayers(dir) {
  const players = new Map();
  const shards = Array.from({ length: shardCount }, (_, shard) => shard);
  const [histories, currents] = await Promise.all([
    Promise.all(shards.map((shard) => readJson(`${dir}/${shard}.json`, {}))),
    Promise.all(shards.map((shard) => readJson(`${dir}/current/${shard}.json`, { players: {} }))),
  ]);
  histories.forEach((history) => Object.entries(history).forEach(([id, { n, a }]) => {
    players.set(id, { name: n, aliases: a || [], current: false });
  }));
  currents.forEach(({ players: current }) => Object.entries(current).forEach(([id, { n, a }]) => {
    const previous = players.get(id);
    const aliases = [...(a || []), ...(previous ? [previous.name, ...previous.aliases] : [])];
    players.set(id, { name: n, aliases, current: true });
  }));
  return players;
}

function buildIndex(players) {
  const keys = new Map();
  const add = (name, id, priority) => {
    if (!name) return;
    const key = nameKey(name);
    if (!key) return;
    if (!keys.has(key)) keys.set(key, new Map());
    const ids = keys.get(key);
    if (!ids.has(id) || priority < ids.get(id)) ids.set(id, priority);
  };
  players.forEach(({ name, aliases, current }, id) => {
    add(name, id, current ? 0 : 1);
    aliases.forEach((alias) => add(alias, id, 2));
  });
  const index = {};
  [...keys.keys()].sort().forEach((key) => {
    index[key] = [...keys.get(key)]
      .sort(([a, x], [b, y]) => x - y || Number(a) - Number(b))
      .map(([id]) => Number(id));
  });
  return index;
}

async function updateNames(dir = playersDir) {
  const index = buildIndex(await collectPlayers(dir));
  await writeFile(`${dir}/names.json`, JSON.stringify(index));
  return Object.keys(index).length;
}

module.exports = {
  nameKey,
  buildIndex,
  updateNames,
};
