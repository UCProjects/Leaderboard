import { extendTable } from './table.js';
import { divisionCell } from './division.js';

const months = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const columns = ['Rank', 'LV', 'Player', 'Division', 'Elo', 'Wins', 'Losses'];
const pageSize = 100;

function pad(value) {
  return `0${value}`.slice(-2);
}

function formatTime(timestamp) {
  const date = new Date(timestamp * 1000);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function seasonLabel(season) {
  const [year, month] = season.split('-');
  return `${months[Number(month) - 1]} ${year}`;
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}

function playerNode(id, name) {
  const el = document.createElement('span');
  el.title = `ID: ${id}`;
  el.textContent = name;
  return el;
}

function divisionNode(label) {
  const { text, title } = divisionCell(label);
  const el = document.createElement('span');
  el.textContent = text;
  if (title) el.title = title;
  return el;
}

function tableNode(rows, limit) {
  const table = document.createElement('table');
  table.className = 'leaderboard';
  const head = table.createTHead().insertRow();
  columns.forEach((name) => {
    const th = document.createElement('th');
    th.textContent = name;
    head.append(th);
  });
  const body = table.createTBody();
  rows.slice(0, limit).forEach(([id, name, level, division, elo, wins, losses], i) => {
    const tr = body.insertRow();
    [i + 1, level, playerNode(id, name), divisionNode(division), elo, wins, losses]
      .forEach((value) => tr.insertCell().append(value));
  });
  extendTable(table);
  return table;
}

function showRows(body, note, rows, limit) {
  body.replaceChildren(note, tableNode(rows, limit));
  if (rows.length <= limit) return;
  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'season-more';
  more.textContent = `Show all ${rows.length} players`;
  more.addEventListener('click', () => showRows(body, note, rows, rows.length));
  body.append(more);
}

async function loadSeason(entry, url) {
  const body = entry.querySelector('.archive-body');
  body.textContent = 'Loading...';
  try {
    const { at, rows } = await fetchJson(url);
    const note = document.createElement('p');
    note.className = 'season-note';
    note.textContent = `Standings as of ${formatTime(at)}.`;
    showRows(body, note, rows, pageSize);
  } catch (e) {
    body.textContent = 'This season could not be loaded.';
    delete entry.dataset.loaded;
  }
}

function seasonNode(baseUrl, season, { players }) {
  const entry = document.createElement('details');
  entry.className = 'archive-entry';
  entry.id = season;
  const summary = document.createElement('summary');
  summary.textContent = `${seasonLabel(season)} (${players} players)`;
  const body = document.createElement('div');
  body.className = 'archive-body';
  entry.append(summary, body);
  entry.addEventListener('toggle', () => {
    if (entry.open && !entry.dataset.loaded) {
      entry.dataset.loaded = 'true';
      loadSeason(entry, `${baseUrl}/${season}.json`);
    }
  });
  return entry;
}

function yearNode(year, entries) {
  const node = document.createElement('details');
  node.className = 'archive-month';
  const summary = document.createElement('summary');
  summary.textContent = `${year} (${entries.length})`;
  const list = document.createElement('div');
  list.className = 'archive-list';
  list.append(...entries);
  node.append(summary, list);
  return node;
}

function openSeason(entries, season) {
  const entry = entries.get(season);
  if (!entry) return false;
  entry.closest('.archive-month').open = true;
  entry.open = true;
  entry.scrollIntoView();
  return true;
}

async function start() {
  const root = document.getElementById('seasons');
  if (!root) return;
  const baseUrl = root.dataset.url;
  const index = await fetchJson(`${baseUrl}/index.json`).catch(() => undefined);
  if (!index || !Object.keys(index).length) {
    root.textContent = 'No seasons have finished yet.';
    return;
  }

  const seasons = Object.keys(index).sort((a, b) => b.localeCompare(a));
  const entries = new Map(seasons.map((season) => [season, seasonNode(baseUrl, season, index[season])]));
  const years = new Map();
  seasons.forEach((season) => {
    const year = season.slice(0, 4);
    if (!years.has(year)) years.set(year, []);
    years.get(year).push(entries.get(season));
  });
  years.forEach((list, year) => root.append(yearNode(year, list)));

  if (!openSeason(entries, window.location.hash.slice(1))) {
    root.querySelector('.archive-month').open = true;
    entries.get(seasons[0]).open = true;
  }
  window.addEventListener('hashchange', () => openSeason(entries, window.location.hash.slice(1)));
}

start();
