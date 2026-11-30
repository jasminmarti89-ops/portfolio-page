/* =========================================================
   Jasmin Marti – Portfolio
   Loaded in <head> (not deferred) so the "js" class is set before the page is drawn;
   everything that needs the page content waits for DOMContentLoaded.
   ========================================================= */

// Lets the CSS hide sections until they fade in. Without JavaScript all content stays visible.
document.documentElement.classList.add('js');

// ---------- Translations (texts live in translations.js) ----------
// i18n.t('form.send') returns the text in the current language; {name} placeholders are filled from params.
// map.js and form.js use it too.
window.i18n = (() => {
  const T = window.TRANSLATIONS || { page: {}, ui: { de: {}, en: {} } };
  return {
    lang: 'de',
    page: (key) => T.page[key],
    t(key, params = {}) {
      const text = T.ui[this.lang][key] ?? T.ui.de[key] ?? key;
      return text.replace(/\{(\w+)\}/g, (m, name) => (name in params ? params[name] : m));
    }
  };
})();

document.addEventListener('DOMContentLoaded', () => {
  const header = document.getElementById('header');
  const menuBtn = document.getElementById('menu_btn');
  const upBlock = document.getElementById('up_block');
  const langSwitch = document.getElementById('lang_switch');

  // ---------- Language (DE / EN) ----------
  // German is written in the HTML. Elements with a translation key get the English text from translations.js:
  // data-i18n       -> text of the element
  // data-i18n-label -> aria-label (read by screen readers)
  // data-i18n-alt   -> alt text of an image
  // The German original is remembered on the element the first time, so switching back needs no second copy.
  function translate(selector, attr, read, write) {
    document.querySelectorAll(selector).forEach((el) => {
      if (el.dataset[attr + 'De'] === undefined) el.dataset[attr + 'De'] = read(el);
      const en = i18n.page(el.dataset[attr]);
      write(el, i18n.lang === 'en' && en !== undefined ? en : el.dataset[attr + 'De']);
    });
  }

  function setLang(next) {
    i18n.lang = next;
    document.documentElement.lang = next;
    translate('[data-i18n]', 'i18n', (el) => el.textContent, (el, v) => { el.textContent = v; });
    translate('[data-i18n-label]', 'i18nLabel', (el) => el.getAttribute('aria-label'), (el, v) => el.setAttribute('aria-label', v));
    translate('[data-i18n-alt]', 'i18nAlt', (el) => el.alt, (el, v) => { el.alt = v; });
    document.title = i18n.t('meta.title');
    document.querySelector('meta[name="description"]').setAttribute('content', i18n.t('meta.description'));
    menuBtn.setAttribute('aria-label', i18n.t(header.classList.contains('open') ? 'menu.close' : 'menu.open'));
    langSwitch.setAttribute('aria-label', i18n.t('lang.switch'));
    langSwitch.querySelectorAll('[data-lang]').forEach((s) => s.classList.toggle('active', s.dataset.lang === next));
    try { localStorage.setItem('lang', next); } catch (e) { /* storage blocked: language is simply not remembered */ }
    document.dispatchEvent(new CustomEvent('langchange', { detail: next }));   // map.js and form.js update their texts
  }
  langSwitch.addEventListener('click', () => setLang(i18n.lang === 'de' ? 'en' : 'de'));
  let saved = null;
  try { saved = localStorage.getItem('lang'); } catch (e) { /* ignore */ }
  setLang(saved === 'en' ? 'en' : 'de');

  // ---------- Menu open / close ----------
  function setMenu(open) {
    header.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', open);
    menuBtn.setAttribute('aria-label', i18n.t(open ? 'menu.close' : 'menu.open'));
    document.body.style.overflow = open ? 'hidden' : '';
  }
  menuBtn.addEventListener('click', () => setMenu(!header.classList.contains('open')));
  document.querySelectorAll('.menu a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  // ---------- Solid header and up arrow once the intro is scrolled past ----------
  function onScroll() {
    header.classList.toggle('solid', window.scrollY > 40);
    upBlock.classList.toggle('show', window.scrollY > window.innerHeight * 0.8);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ---------- Project tiles: open the matching detail pop-up; close with the X, Escape or a click on the dark background ----------
  document.querySelectorAll('.tile_open').forEach((btn) => btn.addEventListener('click', () => document.getElementById(btn.dataset.project).showModal()));
  document.querySelectorAll('.project_dialog').forEach((dlg) => {
    dlg.querySelector('.dlg_close').addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  });

  // ---------- Project tiles wiggle once when at least half of a tile is on screen ----------
  const tiles = [...document.querySelectorAll('.tile')];
  // two tiles side by side (from 720px): the right one starts a little later
  tiles.forEach((t, i) => t.style.setProperty('--i', window.innerWidth >= 720 ? i % 2 : 0));
  const tileObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('nudge');
      tileObserver.unobserve(entry.target);   // only once per visit
    });
  }, { threshold: 0.5 });
  tiles.forEach((t) => {
    tileObserver.observe(t);
    t.addEventListener('animationend', () => t.classList.remove('nudge'));
  });

  // ---------- Fade sections in as they enter the screen ----------
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('in'); observer.unobserve(entry.target); }
    });
  }, { threshold: 0.15 });
  document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
});
