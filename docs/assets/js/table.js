import { extra } from './formatter.js';

const headerKeys = {
  Wins: 'winsRanked',
  Losses: 'lossesRanked',
};

export function addHeaders(table) {
  const header = table.querySelector('thead tr');
  extra.forEach(({ name }) => {
    const el = document.createElement('th');
    el.textContent = name;
    header.append(el);
  });
}

function markScrolled() {
  document.documentElement.classList.toggle('scrolled-x', window.scrollX > 0);
}

window.addEventListener('scroll', markScrolled, { passive: true });
markScrolled();

export function stickyColumns(table) {
  const rank = table.querySelector('thead th');
  if (!rank) return;
  const observer = new ResizeObserver(() => {
    table.style.setProperty('--sticky-left', `${rank.offsetWidth}px`);
  });
  observer.observe(rank);
}

export function extendTable(table) {
  if (table.dataset.extended) return;
  table.dataset.extended = 'true';
  stickyColumns(table);
  const keys = [...table.querySelectorAll('thead th')]
    .map((el) => headerKeys[el.textContent.trim()]);
  addHeaders(table);
  table.querySelectorAll('tbody span[title^="ID: "]').forEach((span) => {
    const link = document.createElement('a');
    link.href = `${playerURL}?id=${span.title.slice(4)}`;
    link.title = span.title;
    link.textContent = span.textContent;
    span.replaceWith(link);
  });
  table.querySelectorAll('tbody tr').forEach((row) => {
    const entry = {};
    [...row.children].forEach((cell, i) => {
      if (keys[i]) entry[keys[i]] = Number(cell.textContent);
    });
    row.insertAdjacentHTML('beforeend', extra.map(({ format }) => `<td>${format(entry)}</td>`).join(''));
  });
}
