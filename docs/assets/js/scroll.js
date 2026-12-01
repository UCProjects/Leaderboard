function markScrolled() {
  document.documentElement.classList.toggle('scrolled-x', window.scrollX > 0);
}

window.addEventListener('scroll', markScrolled, { passive: true });
markScrolled();
