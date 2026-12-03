'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const mobileCss = fs.readFileSync(path.join(root, 'mobile.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function extractFunction(name) {
  const start = source.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `${name} exists`);
  const open = source.indexOf('{', start);
  let depth = 1, index = open + 1;
  while (depth && index < source.length) {
    if (source[index] === '{') depth++;
    if (source[index] === '}') depth--;
    index++;
  }
  return source.slice(start, index);
}

class Element {
  constructor() {
    this.attrs = {};
    this.dataset = {};
    this.properties = new Map();
    this.style = {
      setProperty: (key, value) => this.properties.set(key, value),
      getPropertyValue: key => this.properties.get(key) || '',
    };
    this.classes = new Set();
    this.classList = {
      add: value => this.classes.add(value),
      remove: value => this.classes.delete(value),
      toggle: (value, enabled) => enabled ? this.classes.add(value) : this.classes.delete(value),
      contains: value => this.classes.has(value),
    };
    this.clientWidth = 340;
    this.clientHeight = 310;
    this.offsetHeight = 0;
    this.documentTop = 0;
    this.inert = true;
    this.lastChild = { textContent: '' };
    this.pieces = Array.from({ length: 4 }, () => ({ style: {} }));
    this.children = new Map();
  }
  setAttribute(key, value) { this.attrs[key] = value; }
  removeAttribute(key) { delete this.attrs[key]; }
  contains() { return false; }
  querySelector(selector) {
    if (!this.children.has(selector)) this.children.set(selector, new Element());
    return this.children.get(selector);
  }
  querySelectorAll() { return this.pieces; }
  getBoundingClientRect() {
    return { top: this.documentTop - env.window.scrollY, height: this.offsetHeight, bottom: this.documentTop - env.window.scrollY + this.offsetHeight };
  }
}

const nodes = new Map();
const get = selector => {
  if (!nodes.has(selector)) nodes.set(selector, new Element());
  return nodes.get(selector);
};
const pages = Array.from({ length: 5 }, (_, index) => {
  const element = new Element();
  element.documentTop = [0, 950, 2050, 3250, 4450][index];
  element.offsetHeight = index === 4 ? 3500 : 950;
  return element;
});
pages[4].querySelector('.studio-sticky').offsetHeight = 548;
get('.header').offsetHeight = 72;
const poses = Array.from({ length: 4 }, () => new Element());
const pickerButtons = Array.from({ length: 4 }, () => new Element());
let currentChapter = -1;
let assemblyPhase = -1;
let progressValue = -1;
const env = {
  console, Math,
  $: get,
  $$: selector => selector === '.assembly-pose' ? poses : pickerButtons,
  pages,
  deck: new Element(),
  galleryChapterIndex: 4,
  totalScrollUnits: 8,
  reduceMotion: { matches: false },
  mobileLayoutQuery: { matches: true },
  stableViewportHeight: 0,
  stableViewportWidth: 0,
  window: { scrollY: 0, innerHeight: 700, innerWidth: 390, visualViewport: { height: 700 }, scrollTo(...args) { this.lastScroll = args; } },
  document: { documentElement: { scrollHeight: 8000, style: { setProperty(key, value) { get(':root').properties.set(key, value); } } } },
  getComputedStyle: () => ({ top: '72px' }),
  clamp: (value, min, max) => Math.max(min, Math.min(max, value)),
  updateActiveChapter: index => { currentChapter = index; },
  renderAssembly: phase => { assemblyPhase = phase; },
  setProgress: value => { progressValue = value; },
};
vm.createContext(env);
for (const name of ['onMediaChange', 'viewportHeight', 'updateStableViewport', 'isMobileLayout', 'scrollToPosition', 'mobileGalleryMetrics', 'chapterPosition', 'fitMobileAssembly', 'renderMobileDeck', 'goToAssembly']) {
  vm.runInContext(extractFunction(name), env);
}

// Older Safari must not stop at a missing MediaQueryList.addEventListener.
let legacyCallback;
env.listener = () => {};
env.legacyQuery = { addListener(callback) { legacyCallback = callback; } };
vm.runInContext('onMediaChange(legacyQuery, listener)', env);
assert.equal(legacyCallback, env.listener);

// Browser toolbar resizing must not constantly rescale the pinned gallery.
vm.runInContext('updateStableViewport(true)', env);
assert.equal(get(':root').properties.get('--mobile-vh'), '7px');
env.window.visualViewport.height = 780;
vm.runInContext('updateStableViewport()', env);
assert.equal(get(':root').properties.get('--mobile-vh'), '7px');
env.window.innerWidth = 844;
env.window.visualViewport.height = 390;
vm.runInContext('updateStableViewport()', env);
assert.equal(get(':root').properties.get('--mobile-vh'), '3.9px');
env.window.innerWidth = 390;
env.window.visualViewport.height = 700;

// Normal touch scrolling exposes all sections in document/accessibility order.
env.window.scrollY = 800;
vm.runInContext('renderMobileDeck()', env);
assert.equal(currentChapter, 1);
assert.equal(assemblyPhase, 0);
for (const page of pages) {
  assert.equal(page.inert, false);
  assert.equal(page.attrs['aria-hidden'], undefined);
  assert.equal(page.properties.get('--opacity'), '1');
}
assert(progressValue > 0 && progressValue < 1);
assert.equal(get('.assembly-stage').properties.get('--mobile-assembly-size'), '264px');

// Mobile anchors refer to real section offsets, not the desktop deck ratio.
const learningPosition = vm.runInContext('chapterPosition(1)', env);
assert.equal(learningPosition, 950 - 72 - 10);
const metrics = vm.runInContext('mobileGalleryMetrics()', env);
const firstPosePosition = vm.runInContext('chapterPosition(4)', env);
assert.equal(firstPosePosition, metrics.top + metrics.distance * .60 / 4);
for (let index = 0; index < 4; index++) {
  vm.runInContext(`goToAssembly(${index})`, env);
  assert.equal(env.window.lastScroll[0].top, metrics.top + metrics.distance * (index + .60) / 4);
}
env.window.scrollY = metrics.top + metrics.distance;
vm.runInContext('renderMobileDeck()', env);
assert.equal(currentChapter, 4);
assert.equal(assemblyPhase, 4);

// Reduced motion uses the supported numeric scrolling API with no animation.
env.reduceMotion.matches = true;
vm.runInContext('scrollToPosition(123)', env);
assert.equal(env.window.lastScroll[0], 0);
assert.equal(env.window.lastScroll[1], 123);
env.reduceMotion.matches = false;

// Portrait and landscape iPhones all get bounded gallery targets and a fitting image.
for (const [width, height] of [[320, 568], [375, 667], [390, 844], [430, 932], [844, 390]]) {
  env.window.innerWidth = width;
  env.window.innerHeight = height;
  env.window.visualViewport.height = height;
  pages[4].offsetHeight = height * 5;
  pages[4].querySelector('.studio-sticky').offsetHeight = height - 138;
  get('.studio-art').clientWidth = width < height ? width - 40 : width * .45;
  get('.studio-art').clientHeight = width < height ? height - 330 : height - 160;
  vm.runInContext('updateStableViewport(true); fitMobileAssembly()', env);
  const fitted = parseInt(get('.assembly-stage').properties.get('--mobile-assembly-size'), 10);
  assert(fitted <= get('.studio-art').clientWidth);
  assert(fitted <= get('.studio-art').clientHeight);
  const geometry = vm.runInContext('mobileGalleryMetrics()', env);
  let previous = -Infinity;
  for (let index = 0; index < 4; index++) {
    vm.runInContext(`goToAssembly(${index})`, env);
    const target = env.window.lastScroll[0].top;
    assert(target > previous);
    assert(target >= geometry.top && target <= geometry.top + geometry.distance);
    previous = target;
  }
}

// Four independent pieces must actually join on all four poses.
vm.runInContext(extractFunction('assemblyState'), env);
vm.runInContext(extractFunction('renderAssembly'), env);
for (let index = 0; index < 4; index++) {
  vm.runInContext(`renderAssembly(${index + .60}, true)`, env);
  assert.equal(get('.assembly-stage').dataset.assemblyIndex, String(index));
  assert.equal(poses.filter(pose => pose.classes.has('is-current')).length, 1);
  for (const piece of poses[index].pieces) assert.equal(piece.style.transform, 'translate3d(0%,0%,0) rotate(0deg)');
}
env.reduceMotion.matches = true;
vm.runInContext('renderAssembly(1.1, true)', env);
for (const piece of poses[1].pieces) assert.equal(piece.style.transform, 'translate3d(0%,0%,0) rotate(0deg)');

// Switching back to desktop restores a single active deck page and its pose state.
env.reduceMotion.matches = false;
env.mobileLayoutQuery.matches = false;
env.window.innerHeight = 900;
env.deck.offsetHeight = 8100;
env.window.scrollY = 4140;
vm.runInContext(extractFunction('renderDesktopDeck'), env);
vm.runInContext('renderDesktopDeck()', env);
assert.equal(currentChapter, 4);
assert.equal(get('.assembly-stage').dataset.assemblyIndex, '0');
assert.equal(pages[4].inert, false);
assert(pages.slice(0, 4).every(page => page.inert));
assert(Math.abs(progressValue - .575) < .001);

// The desktop viewport remains pinned; mobile explicitly removes nested panel scrolling.
assert(html.includes('href="mobile.css"'));
assert(html.includes('viewport-fit=cover'));
assert(html.includes('class="studio-sticky"'));
assert(mobileCss.includes('.studio-sticky{display:contents}'));
assert(mobileCss.includes('.mobile-layout.deck-enabled .deck{height:auto'));
assert(mobileCss.includes('max-height:none;overflow:visible'));
assert(mobileCss.includes('position:static;top:auto;height:auto'));
assert(mobileCss.includes('env(safe-area-inset-bottom,0px)'));
assert(mobileCss.includes('min-height:44px'));
assert(mobileCss.includes('prefers-reduced-motion'));
assert(source.includes("leoCharacter.addEventListener('pointerdown'"));
assert(!source.includes("reduceMotion.addEventListener('change'"));
assert(!source.includes('.at(-1)'));
console.log('PASS: iPhone native scrolling, Safari listener fallback, stable viewport, section anchors, four-pose gallery, touch hooks, reduced motion and responsive CSS.');
