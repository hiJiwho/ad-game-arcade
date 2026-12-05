// Shared Juice & Visual Feedback Helpers (floating banners, popups, flashes)
window.Juice = (() => {
  function banner(container, text, color = '#fde047') {
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'juice-banner';
    el.textContent = text;
    el.style.color = color;
    container.appendChild(el);
    setTimeout(() => el.remove(), 950);
  }

  function floatText(host, text, xPct = 50, yPct = 42, color = '#fde047') {
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'juice-float';
    el.textContent = text;
    el.style.left = `${xPct}%`;
    el.style.top = `${yPct}%`;
    el.style.color = color;
    host.appendChild(el);
    setTimeout(() => el.remove(), 800);
  }

  function flash(host, color = 'rgba(250, 204, 21, 0.35)') {
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'juice-flash';
    el.style.background = color;
    host.appendChild(el);
    setTimeout(() => el.remove(), 260);
  }

  return { banner, floatText, flash };
})();
