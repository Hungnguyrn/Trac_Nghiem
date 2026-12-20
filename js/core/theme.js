/* Quản lý giao diện 3 theme: Monokai (mặc định), Arctic Slate (nord), Matcha Paper (paper) */
import {store} from './storage.js';

var KEY = 'app_theme_v1';
var ANIM_T = null;

export var THEMES = [
  {
    id: 'monokai',
    name: 'Monokai',
    title: 'Monokai (nền xám ấm, vàng amber – san hô)',
    meta: '#151418',
    branches: ['#ffd866', '#fc9867', '#a9dc76', '#78dce8', '#f5b971', '#ff7b89']
  },
  {
    id: 'nord',
    name: 'Arctic',
    title: 'Arctic Slate (tối xanh băng dịu mắt)',
    meta: '#0f141a',
    branches: ['#7dd3fc', '#5eead4', '#6ee7b7', '#fbbf24', '#93c5fd', '#fda4af']
  },
  {
    id: 'paper',
    name: 'Paper',
    title: 'Matcha Paper (nền giấy sáng ấm)',
    meta: '#f5f0e6',
    branches: ['#c85a32', '#2f6f52', '#2c6e8f', '#b4690e', '#9c4221', '#3b7a57']
  }
];

function validTheme(id) {
  return THEMES.some(function(t) { return t.id === id; }) ? id : 'monokai';
}

export function getTheme() {
  var cur = document.documentElement.dataset.theme;
  if (cur) return validTheme(cur);
  try {
    return validTheme(store.get(KEY));
  } catch (e) {
    return 'monokai';
  }
}

export function getThemeMeta(id) {
  id = validTheme(id || getTheme());
  for (var i = 0; i < THEMES.length; i++) {
    if (THEMES[i].id === id) return THEMES[i];
  }
  return THEMES[0];
}

export function getMindmapColors() {
  return getThemeMeta().branches;
}

export function syncThemeButtons() {
  var cur = getTheme();
  var btns = document.querySelectorAll('[data-theme-set]');
  for (var i = 0; i < btns.length; i++) {
    btns[i].setAttribute('aria-pressed', String(btns[i].dataset.themeSet === cur));
  }
}

export function setTheme(id, animate) {
  var next = validTheme(id);
  var meta = getThemeMeta(next);
  var root = document.documentElement;
  var prev = root.dataset.theme;

  if (animate !== false && prev !== next) {
    root.classList.add('theme-anim');
    clearTimeout(ANIM_T);
    ANIM_T = setTimeout(function() {
      root.classList.remove('theme-anim');
    }, 360);
  }

  root.dataset.theme = next;
  var mc = document.querySelector('meta[name="theme-color"]');
  if (mc) mc.setAttribute('content', meta.meta);

  try {
    store.set(KEY, next);
  } catch (e) {
    /* Bỏ qua nếu trình duyệt chặn localStorage */
  }

  syncThemeButtons();
  try {
    document.dispatchEvent(new CustomEvent('app-theme-change', {detail: {theme: next}}));
  } catch (e) { /* noop */ }
}

export function initTheme() {
  var initial = 'monokai';
  try {
    initial = validTheme(store.get(KEY));
  } catch (e) {
    initial = 'monokai';
  }
  setTheme(initial, false);
}

export function themeSwitchHTML() {
  var cur = getTheme();
  return '<div class="theme-sw" role="group" aria-label="Chọn giao diện màu">' +
    THEMES.map(function(t) {
      return '<button type="button" class="theme-btn" data-theme-set="' + t.id + '"' +
        ' aria-pressed="' + (t.id === cur) + '"' +
        ' title="' + t.title + '" aria-label="Giao diện ' + t.name + '">' +
        '<span class="theme-dot ' + t.id + '" aria-hidden="true"></span>' +
        '<span class="theme-lbl">' + t.name + '</span></button>';
    }).join('') + '</div>';
}

export function bindThemeSwitch(root) {
  var scope = root || document;
  var btns = scope.querySelectorAll('[data-theme-set]');
  for (var i = 0; i < btns.length; i++) {
    btns[i].onclick = function() {
      setTheme(this.dataset.themeSet, true);
    };
  }
}
