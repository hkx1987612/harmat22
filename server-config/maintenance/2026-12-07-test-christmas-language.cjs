'use strict';
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const root = path.resolve(__dirname, '../..');
const { JSDOM } = require(path.join(root, 'outputs/2026-10-17-chinese-switch/node_modules/jsdom'));
const lang = path.join(root, 'wp-mu-plugins/harmat-internal-language');
const runtime = fs.readFileSync(path.join(lang, 'runtime.js'), 'utf8');
const bootstrap = fs.readFileSync(path.join(lang, 'bootstrap.js'), 'utf8');
const patterns = fs.readFileSync(path.join(lang, 'patterns.js'), 'utf8');
const dictionary = JSON.parse(fs.readFileSync(path.join(lang, 'zh-Hans.json'), 'utf8'));
const source = path.join(root, 'wp-mu-plugins/zz-harmat-home-christmas-offer.php');
const resources = execFileSync('php', ['-r',
  'define("ABSPATH", __DIR__); function add_action(...$a){} function content_url($p){return "https://harmat22.hu/wp-content".$p;}'
  + 'function esc_url($p){return $p;} require $argv[1]; echo harmat_hco_resources();', source],
{ encoding: 'utf8' });
const promotion = resources.match(/<script id="hco-script">([\s\S]*?)<\/script>/)[1];

const settle = () => new Promise(resolve => setImmediate(resolve));
async function setup(stored = false, surface = 'harmat-christmas-offer') {
  const dom = new JSDOM('<html lang="hu"><body><main id="harmat-home-family">'
    + '<h1>Harmat Lakópark</h1><section id="'+surface+'" lang="hu" data-language-protect="">'
    + '<h3><span data-hco-zh="圣诞购房特惠" data-hco-en="Christmas offer">Karácsonyi lakásajánlat</span></h3>'
    + '<span data-hco-zh="可售" data-hco-en="Available">Elérhető</span></section></main>'
    + '<div id="harmat-internal-language"><button data-hil-language="hu">Magyar</button>'
    + '<button data-hil-language="zh-Hans" disabled>中文</button><span data-hil-status></span></div>'
    + '<script id="harmat-internal-language-config" type="application/json">'
    + '{"dictionary":"/wp-content/mu-plugins/harmat-internal-language/zh-Hans.json?v=test"}</script></body></html>',
  { url: 'https://harmat22.hu/', runScripts: 'outside-only' });
  const w = dom.window;
  const d = w.document;
  const NativeObserver = w.MutationObserver;
  const observers = [];
  let iterations = 0;
  let loop = false;
  let loads = 0;
  w.MutationObserver = function (callback) {
    const observer = new NativeObserver((records, instance) => {
      // Bound the old microtask feedback loop so this regression fails instead of hanging.
      if (++iterations > 40) {
        loop = true;
        observers.forEach(item => item.disconnect());
      } else {
        callback(records, instance);
      }
    });
    observers.push(observer);
    return observer;
  };
  w.Date.now = () => Date.parse('2026-12-07T10:00:00Z');
  w.fetch = async url => {
    assert.match(url, /\/zh-Hans\.json\?v=test$/);
    ++loads;
    return { ok: true, json: async () => dictionary };
  };
  if (stored) w.sessionStorage.setItem('harmat.public.language.v1', 'zh-Hans');
  w.eval(promotion);
  w.eval(runtime);
  w.eval(patterns);
  w.eval(bootstrap);
  await settle();
  return {
    w, d, healthy() { assert.equal(loop, false, 'promotion and site language observers must settle'); },
    loads: () => loads,
    close() { observers.forEach(observer => observer.disconnect()); w.close(); },
  };
}

test('real language button loads the dictionary, changes the promo and switches back', async () => {
  const f = await setup();
  try {
    assert.equal(f.loads(), 0);
    f.d.querySelector('button[lang="zh-Hans"], button[data-hil-language="zh-Hans"]').click();
    await settle();
    f.healthy();
    assert.equal(f.d.documentElement.lang, 'zh-Hans');
    assert.equal(f.d.querySelector('#harmat-christmas-offer h3').textContent, '圣诞购房特惠');
    assert.equal(f.d.querySelector('#harmat-christmas-offer > span').textContent, '可售');
    f.d.querySelector('[data-hil-language="hu"]').click();
    await settle();
    f.healthy();
    assert.equal(f.d.documentElement.lang, 'hu');
    assert.equal(f.d.querySelector('#harmat-christmas-offer h3').textContent, 'Karácsonyi lakásajánlat');
    assert.equal(f.loads(), 1);
  } finally { f.close(); }
});

test('saved Chinese preferences settle on load, and restored expired offers disappear', async () => {
  const f = await setup(true);
  try {
    f.healthy();
    assert.equal(f.d.documentElement.lang, 'zh-Hans');
    assert.equal(f.loads(), 1);
    f.w.Date.now = () => Date.parse('2026-12-31T23:00:00Z');
    f.w.dispatchEvent(new f.w.Event('pageshow'));
    await settle();
    f.healthy();
    assert.equal(f.d.getElementById('harmat-christmas-offer'), null);
    assert.equal(f.d.documentElement.lang, 'zh-Hans');
  } finally { f.close(); }
});

test('property prices localize without reintroducing a feedback loop and expire independently', async () => {
  const id = 'harmat-christmas-detail';
  const f = await setup(true, id);
  try {
    f.healthy();
    assert.equal(f.d.querySelector('#'+id+' h3').textContent, '圣诞购房特惠');
    f.d.querySelector('[data-hil-language="hu"]').click();
    await settle();
    f.healthy();
    assert.equal(f.d.querySelector('#'+id+' h3').textContent, 'Karácsonyi lakásajánlat');
    f.w.Date.now = () => Date.parse('2026-12-31T23:00:00Z');
    f.w.dispatchEvent(new f.w.Event('pageshow'));
    await settle();
    f.healthy();
    assert.equal(f.d.getElementById(id), null);
    assert.equal(f.d.querySelector('main > h1').textContent, 'Harmat Lakópark');
  } finally { f.close(); }
});
