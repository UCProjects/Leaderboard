const root = document.documentElement;

function current() {
  const { theme } = root.dataset;
  return theme === 'light' || theme === 'dark' ? theme : 'system';
}

function store(theme) {
  try {
    if (theme === 'system') localStorage.removeItem('theme');
    else localStorage.setItem('theme', theme);
  } catch {}
}

function apply(theme) {
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
}

document.querySelectorAll('.theme-toggle').forEach((group) => {
  const buttons = group.querySelectorAll('[data-theme-option]');
  function render() {
    const theme = current();
    buttons.forEach((button) => button.setAttribute('aria-pressed', `${button.dataset.themeOption === theme}`));
  }
  buttons.forEach((button) => button.addEventListener('click', () => {
    const theme = button.dataset.themeOption;
    apply(theme);
    store(theme);
    render();
  }));
  render();
  group.hidden = false;
});
