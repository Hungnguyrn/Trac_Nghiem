/* Quản lý giao diện: Monokai, Nord, Tokyo Night. */
var THEME_KEY = 'quiz_theme_v1';
var THEMES = ['monokai', 'nord', 'tokyo-night'];
var LABELS = { monokai: 'Monokai', nord: 'Nord', 'tokyo-night': 'Tokyo Night' };

function validTheme(value) { return THEMES.indexOf(value) >= 0 ? value : 'monokai'; }
export function currentTheme() {
  return validTheme(document.documentElement.dataset.theme || 'monokai');
}
function syncControls(theme) {
  document.querySelectorAll('[data-theme-select]').forEach(function (select) {
    select.value = theme;
  });
}
export function setTheme(value, persist) {
  var theme = validTheme(value);
  document.documentElement.dataset.theme = theme;
  syncControls(theme);
  if (persist !== false) {
    try { localStorage.setItem(THEME_KEY, theme); } catch (error) { /* Storage may be disabled. */ }
  }
  return theme;
}
export function themeControl(compact) {
  var active = currentTheme();
  return '<label class="theme-control' + (compact ? ' theme-control-compact' : '') + '" title="Giao diện: ' + LABELS[active] + '">' +
    '<i class="ph ph-palette" aria-hidden="true"></i>' +
    '<span class="theme-caption">Theme</span>' +
    '<select class="theme-select" data-theme-select aria-label="Chọn giao diện">' +
      THEMES.map(function (theme) {
        return '<option value="' + theme + '"' + (theme === active ? ' selected' : '') + '>' + LABELS[theme] + '</option>';
      }).join('') +
    '</select></label>';
}
export function initTheme() {
  var saved = 'monokai';
  try { saved = validTheme(localStorage.getItem(THEME_KEY)); } catch (error) { /* Keep default. */ }
  setTheme(saved, false);
  document.addEventListener('change', function (event) {
    var target = event.target;
    if (target && target.matches && target.matches('[data-theme-select]')) setTheme(target.value, true);
  });
}
