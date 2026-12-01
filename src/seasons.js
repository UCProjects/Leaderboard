const fs = require('fs');

const {
  readdir,
  readFile,
  writeFile,
  mkdir,
} = fs.promises;

const seasonsDir = 'docs/assets/data/seasons';
const hourlyDir = 'docs/assets/data/hourly';

async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    return fallback;
  }
}

function toRows(rankings) {
  return rankings.map(({
    id, username, level, division, eloRanked, winsRanked, lossesRanked,
  }) => [id, username, level, division, eloRanked, winsRanked, lossesRanked]);
}

async function writeIndex(entries, dir = seasonsDir) {
  const index = await readJson(`${dir}/index.json`, {});
  entries.forEach(({ season, at, players }) => {
    index[season] = { at, players };
  });
  const sorted = Object.fromEntries(Object.entries(index).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(`${dir}/index.json`, `${JSON.stringify(sorted)}\n`);
}

async function writeSeasons(finals, dir = seasonsDir) {
  if (!finals.length) return;
  await mkdir(dir, { recursive: true });
  await Promise.all(finals.map(({ season, at, rankings }) => writeFile(
    `${dir}/${season}.json`,
    `${JSON.stringify({ season, at, rows: toRows(rankings) })}\n`,
  )));
  await writeIndex(finals.map(({ season, at, rankings }) => ({ season, at, players: rankings.length })), dir);
}

async function saveFinal(season, before, dir = seasonsDir) {
  const names = await readdir(hourlyDir).catch((e) => {
    if (e.code !== 'ENOENT') throw e;
    return [];
  });
  const at = names
    .map((name) => /^(\d+)\.json$/.exec(name))
    .filter(Boolean)
    .map(([, slug]) => Number(slug))
    .filter((slug) => slug < before)
    .reduce((latest, slug) => Math.max(latest, slug), 0);
  if (!at) return undefined;
  const rankings = await readJson(`${hourlyDir}/${at}.json`, []);
  if (!rankings.length) return undefined;
  await writeSeasons([{ season, at, rankings }], dir);
  return { at, players: rankings.length };
}

module.exports = {
  seasonsDir,
  toRows,
  writeSeasons,
  saveFinal,
};
