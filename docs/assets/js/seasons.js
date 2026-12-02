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

function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function playerNode(id, name) {
  const el = element('span', '', name);
  el.title = `ID: ${id}`;
  return el;
}

function divisionNode(label) {
  const { text, title } = divisionCell(label);
  const el = element('span', '', text);
  if (title) el.title = title;
  return el;
}

function tableNode(rows, limit) {
  const table = element('table', 'leaderboard');
  const head = table.createTHead().insertRow();
  columns.forEach((name) => head.append(element('th', '', name)));
  const body = table.createTBody();
  rows.slice(0, limit).forEach(([id, name, level, division, elo, wins, losses], i) => {
    const tr = body.insertRow();
    [i + 1, level, playerNode(id, name), divisionNode(division), elo, wins, losses]
      .forEach((value) => tr.insertCell().append(value));
  });
  extendTable(table);
  return table;
}

function showRows(target, rows, limit) {
  target.replaceChildren(tableNode(rows, limit));
  if (rows.length <= limit) return;
  const more = element('button', 'season-more', `Show all ${rows.length} players`);
  more.type = 'button';
  more.addEventListener('click', () => showRows(target, rows, rows.length));
  target.append(more);
}

function pickerNode(seasons) {
  const years = new Map();
  seasons.forEach((season) => {
    const [year, month] = season.split('-');
    if (!years.has(year)) years.set(year, new Map());
    years.get(year).set(Number(month), season);
  });
  const links = new Map();
  const groups = new Map();
  const list = element('div', 'season-years');
  [...years].sort(([a], [b]) => b.localeCompare(a)).forEach(([year, monthsOfYear]) => {
    const group = element('div', 'season-year');
    const heading = element('h3');
    const toggle = element('button', 'season-year-toggle', year);
    toggle.type = 'button';
    toggle.setAttribute('aria-expanded', 'true');
    toggle.addEventListener('click', () => {
      toggle.setAttribute('aria-expanded', `${toggle.getAttribute('aria-expanded') !== 'true'}`);
    });
    heading.append(toggle);
    groups.set(year, toggle);
    group.append(heading);
    const grid = element('div', 'season-months');
    months.forEach((name, i) => {
      const season = monthsOfYear.get(i + 1);
      if (!season) return;
      const link = element('a', 'season-month', name.slice(0, 3));
      link.href = `#${season}`;
      link.title = seasonLabel(season);
      links.set(season, link);
      grid.append(link);
    });
    group.append(grid);
    list.append(group);
  });
  return { list, links, groups };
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
  const { list, links, groups } = pickerNode(seasons);
  const toggle = element('button', 'season-toggle material-icons', 'calendar_month');
  toggle.type = 'button';
  toggle.title = 'Choose a season';
  toggle.setAttribute('aria-label', 'Choose a season');
  toggle.setAttribute('aria-expanded', 'false');
  const current = element('div', 'season-current');
  const toTop = element('button', '', 'Back to top');
  const toBottom = element('button', '', 'Go to bottom');
  const actions = element('div', 'season-actions');
  actions.append(toTop, toBottom);
  const panel = element('div', 'season-panel');
  panel.append(current, list, actions);
  const picker = element('nav', 'season-picker');
  picker.setAttribute('aria-label', 'Seasons');
  picker.append(toggle, panel);

  const title = element('h2', 'season-title');
  const note = element('p', 'season-note');
  const content = element('div', 'season-content');
  const view = element('section', 'season-view');
  view.append(title, note, content);
  root.replaceChildren(picker, view);

  function close() {
    toggle.setAttribute('aria-expanded', 'false');
  }

  toggle.addEventListener('click', () => {
    toggle.setAttribute('aria-expanded', `${toggle.getAttribute('aria-expanded') !== 'true'}`);
  });
  toTop.addEventListener('click', () => {
    close();
    window.scrollTo({ top: 0 });
  });
  toBottom.addEventListener('click', () => {
    close();
    window.scrollTo({ top: document.documentElement.scrollHeight });
  });
  document.addEventListener('click', (event) => {
    if (!picker.contains(event.target)) close();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || toggle.getAttribute('aria-expanded') !== 'true') return;
    close();
    toggle.focus();
  });

  const loaded = new Map();
  const state = { season: '' };

  async function select(season) {
    if (season === state.season) return;
    state.season = season;
    links.forEach((link, key) => {
      if (key === season) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    groups.forEach((yearToggle, year) => {
      yearToggle.setAttribute('aria-expanded', `${season.startsWith(`${year}-`)}`);
    });
    close();
    title.textContent = seasonLabel(season);
    current.textContent = seasonLabel(season);
    const time = element('span', '', formatTime(index[season].at));
    time.dataset.time = index[season].at;
    note.replaceChildren(`${index[season].players} players, standings as of `, time, '.');
    content.textContent = 'Loading...';
    try {
      if (!loaded.has(season)) loaded.set(season, fetchJson(`${baseUrl}/${season}.json`));
      const { rows } = await loaded.get(season);
      if (state.season === season) showRows(content, rows, pageSize);
    } catch (e) {
      loaded.delete(season);
      if (state.season === season) content.textContent = 'This season could not be loaded.';
    }
  }

  function fromHash() {
    const season = window.location.hash.slice(1);
    select(index[season] ? season : seasons[0]);
  }

  window.addEventListener('hashchange', fromHash);
  fromHash();
}

start();
