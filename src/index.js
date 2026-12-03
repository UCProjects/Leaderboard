const fs = require('fs');
const login = require('./login.js');
const log = require('./log.js');
const { updatePlayers } = require('./players.js');
const { updateNames } = require('./names.js');
const { packHourly } = require('./pack.js');
const { saveFinal } = require('./seasons.js');

const {
  access,
  readFile,
  writeFile,
  mkdir,
  readdir,
  rm,
} = fs.promises;

const from = 'https://undercards.net/Leaderboard?action=ranked';

const retentionDays = require('./retention.js');

const safeReadData = ['id', 'username', 'winsRanked', 'lossesRanked', 'division', 'level', 'eloRanked'];

async function loadPrevious(rankingsPath) {
  try {
    await access(rankingsPath, fs.constants.F_OK | fs.constants.W_OK);
    return JSON.parse(await readFile(rankingsPath));
  } catch (e) {
    if (e.code !== 'ENOENT') {
      throw new Error('Not writable');
    }
    return [];
  }
}

async function prune(type) {
  const days = retentionDays[type];
  if (!days) return;
  const dir = `./docs/assets/data/${type}`;
  const cutoff = Math.floor(Date.now() / 1000) - days * 24 * 60 * 60;
  const names = await readdir(dir).catch((e) => {
    if (e.code !== 'ENOENT') throw e;
    return [];
  });
  await Promise.all(names
    .filter((name) => parseInt(name, 10) < cutoff)
    .map((name) => rm(`${dir}/${name}`)));
}

async function loadChanges(type = 'daily', skipCommit = '') {
  const rankingsPath = `./data/rankings-${type}.json`;
  log(`Updating ${type}`);
  const { leaderboard } = await login(from);
  const rankings = JSON.parse(leaderboard)
    .map((data) => safeReadData.reduce((ret, key) => (ret[key] = data[key], ret), {}));
  const old = (await loadPrevious(rankingsPath))
    .reduce((ret, val, i) => (val.position = i, ret[val.id] = val, ret), {});

  if (!rankings.length) throw new Error('The leaderboard came back empty');
  log(`Ranked ${rankings.length} players`);

  rankings.forEach((data, position) => {
    const prev = old[data.id];
    if (prev) {
      data.eloChange = data.eloRanked - prev.eloRanked; // Higher elo is better
      data.rankChange = prev.position - position; // Lower position is better
      data.wins = data.winsRanked - prev.winsRanked;
      data.losses = data.lossesRanked - prev.lossesRanked;
    }
    data.rank = position + 1;
  });

  if (!skipCommit) {
    log(`Writing ${rankings.length} player files`);
    await Promise.all(rankings.map((data) => writeFile(`./data/users/${data.id}.json`, JSON.stringify(data, undefined, 2))));
    await writeFile(rankingsPath, JSON.stringify(rankings, undefined, 2));
    log('Wrote the player files and rankings');
  }

  const columns = [{
    key: 'rank',
    format: (text = '', { rankChange }) => change(text, rankChange),
  }, {
    key: 'level',
    name: 'LV',
  }, {
    key: 'username',
    name: 'Player',
    format: (text = '', { id }) => `<span title="ID: ${id}">${text}</span>`,
  }, {
    key: 'division',
    format: (text = '') => text.replace('_', ' '),
  }, {
    key: 'eloRanked',
    name: 'Elo',
    format: (text = '', { eloChange }) => change(text, eloChange),
  }, {
    key: 'winsRanked',
    name: 'Wins',
    format: (text = '', { wins }) => change(text, wins),
  }, {
    key: 'lossesRanked',
    name: 'Losses',
    format: (text = '', { losses }) => change(text, losses),
  }];

  const top5 = [
    `---`,
    `title: ${capitalize(type)} Update`,
    'layout: leaderboard',
    `category: ${type}`,
    `---`,
    '',
    '{: .leaderboard}',
    `| ${columns.map(({ name = '', key = '' }) => name || capitalize(key)).join(' | ')} |`,
    `| ${columns.map(() => '---').join(' | ')} |`,
    `${rankings.slice(0, 5).map((entry) => `| ${columns.map(({
      key = '',
      format = (text, entry) => text,
    }) => format(entry[key], entry)).join(' | ')} |`).join('\n')}`,
  ].join('\n');

  const slug = Math.floor(Date.now() / 1000);
  const postData = `./docs/assets/data/${type}`;
  const postPath = `./docs/_${type}`;
  await Promise.all([mkdir(postData, { recursive: true }), mkdir(postPath, { recursive: true })]);
  await Promise.all([
    writeFile(`${postData}/${slug}.json`, JSON.stringify(rankings)),
    writeFile(`${postPath}/${slug}.md`, top5),
  ]);

  log('Wrote the snapshot');

  if (!skipCommit) {
    log('Updating the player history');
    const ended = await updatePlayers(rankings, slug);
    if (ended) {
      log(`Season ${ended} ended, saving its final standings`);
      const final = await saveFinal(ended, slug);
      log(final ? `Saved ${final.players} players from ${final.at}` : 'No earlier hourly snapshot to save');
    }
    log('Updating the player name index');
    log(`Indexed ${await updateNames()} player names`);
    log('Pruning old snapshots');
    await prune(type);
    if (type === 'hourly') {
      log('Packing old hourly pages');
      await packHourly(retentionDays.hourly);
    }
  }
  log('Done');
}

function capitalize(text = '') {
  return text[0].toUpperCase() + text.substring(1);
}

function change(text, data) {
  return `<span data-change="${data === undefined ? '-' : data}">${text}</span>`;
}

loadChanges(...process.argv.slice(2)).catch((e) => {
  console.error(e);
  process.exit(1);
});
