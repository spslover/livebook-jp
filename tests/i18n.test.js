import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getLang,
  isJa,
  setLang,
  registerDict,
  registerDictEn,
  tja,
  ten,
  T,
  tHTML,
} from '../src/i18n/i18n.js';
import ALL_JA from '../src/i18n/data/all.js';
import UI_JA from '../src/i18n/ui-ja.js';
import ALL_EN from '../src/i18n/data-en/all.js';
import UI_EN from '../src/i18n/ui-en.js';

function cjkCount(s) {
  return (s.match(/[\u4e00-\u9fff\u3000-\u30ff\uff00-\uffef]/g) || []).length;
}

test('setLang updates language state cleanly without reload when reload=false', () => {
  setLang('bi', { reload: false });
  assert.equal(getLang(), 'bi');
  assert.equal(isJa(), false);

  setLang('ja', { reload: false });
  assert.equal(getLang(), 'ja');
  assert.equal(isJa(), true);

  setLang('en', { reload: false });
  assert.equal(getLang(), 'en');
  assert.equal(isJa(), false);

  setLang('zh', { reload: false });
  assert.equal(getLang(), 'zh');
  assert.equal(T('活页课本'), '活页课本');

  setLang('invalid-lang', { reload: false });
  assert.equal(getLang(), 'zh');

  setLang('bi', { reload: false });
});

test('priority dictionaries lock keys against subsequent non-priority batches (JA & EN)', () => {
  registerDict({ '__优先级测试键_A__': '先登録_優先' }, { priority: true });
  registerDict({ '__优先级测试键_A__': '後登録_通常', '__普通测试键_A__': '通常のみ' });
  assert.equal(tja('__优先级测试键_A__'), '先登録_優先');
  assert.equal(tja('__普通测试键_A__'), '通常のみ');

  registerDict({ '__后锁定测试键_A__': '先通常' });
  registerDict({ '__后锁定测试键_A__': '後優先_上書' }, { priority: true });
  registerDict({ '__后锁定测试键_A__': '更後通常' });
  assert.equal(tja('__后锁定测试键_A__'), '後優先_上書');

  registerDictEn({ '__优先级测试键_E__': 'Priority EN' }, { priority: true });
  registerDictEn({ '__优先级测试键_E__': 'Override Attempt', '__普通测试键_E__': 'Normal EN' });
  assert.equal(ten('__优先级测试键_E__'), 'Priority EN');
  assert.equal(ten('__普通测试键_E__'), 'Normal EN');

  registerDictEn({ '__后锁定测试键_E__': 'First Normal' });
  registerDictEn({ '__后锁定测试键_E__': 'Pinned EN' }, { priority: true });
  registerDictEn({ '__后锁定测试键_E__': 'Blocked Normal' });
  assert.equal(ten('__后锁定测试键_E__'), 'Pinned EN');
});

test('2-gram indexed fragment matching agrees with linear scan over full ALL_JA + UI_JA', () => {
  for (const d of Object.values(ALL_JA)) registerDict(d);
  registerDict(UI_JA, { priority: true });
  for (const d of Object.values(ALL_EN)) registerDictEn(d);
  registerDictEn(UI_EN, { priority: true });

  // Reference exact map matching loader precedence (priority wins)
  const ref = new Map();
  for (const d of Object.values(ALL_JA)) {
    for (const [k, v] of Object.entries(d || {})) {
      if (typeof v === 'string' && v && v !== k) ref.set(k, v);
    }
  }
  for (const [k, v] of Object.entries(UI_JA || {})) {
    if (typeof v === 'string' && v && v !== k) ref.set(k, v);
  }
  const bad = /\$\{|^\s*:\s*['"`]/;
  const refFrags = [...ref.keys()]
    .filter((z) => cjkCount(z) >= 2 && !bad.test(z))
    .sort((a, b) => b.length - a.length);

  const linearRef = (s) => {
    if (ref.has(s)) return ref.get(s);
    let out = s;
    for (const z of refFrags) if (out.indexOf(z) >= 0) out = out.split(z).join(ref.get(z));
    return out;
  };

  // Exact + idempotency
  setLang('ja', { reload: false });
  const jaBook = T('活页课本');
  assert.notEqual(jaBook, '活页课本');
  assert.equal(T(jaBook), jaBook);

  setLang('en', { reload: false });
  const enBook = T('活页课本');
  assert.notEqual(enBook, '活页课本');
  assert.equal(T(enBook), enBook);

  // Dynamic strings containing fragments from multiple domains (avoiding exact hits)
  const samples = [
    '测试动态文本 [01]：重力加速度 g = 9.8 m/s²，摩擦力方向相反',
    '测试动态文本 [02]：请拖动滑块改变电阻值与电压表读数',
    '测试动态文本 [03]：东经120度 北纬30度 季风气候与降水量分布图',
    '测试动态文本 [04]：第3步：连接电路开关并观察电流表示数变化',
    '测试动态文本 [05]：凸透镜成像规律：物距大于二倍焦距成倒立缩小实像',
    '测试动态文本 [06]：牛顿第一定律与惯性参考系受力分析示意图',
    '测试动态文本 [07]：活页课本 · 物理七年级 · 返回书架',
    '测试动态文本 [08]：纯ASCII_NO_CJK_12345',
  ];
  for (const s of samples) {
    assert.equal(tja(s), linearRef(s), `Fragment mismatch for sample: ${s}`);
  }

  setLang('bi', { reload: false });
});

test('tHTML handles inline HTML, block HTML (Node fallback & DOM leaf-block), and idempotency', () => {
  setLang('bi', { reload: false });
  registerDict({ '__块测试一__': 'ブロック一', '__块测试二__': 'ブロック二' });

  // Inline HTML in bi mode uses <span class="t-ja">
  const inlineOut = tHTML('<b>__块测试一__</b>');
  assert.equal(inlineOut, '<b>__块测试一__</b><span class="t-ja"><b>ブロック一</b></span>');
  assert.equal(tHTML(inlineOut), inlineOut);

  // Block HTML without DOM uses <div class="t-ja"> rather than wrapping block tags in <span>
  const prevDoc = globalThis.document;
  try {
    delete globalThis.document;
    const nodeBlockOut = tHTML('<p>__块测试一__</p>');
    assert.equal(nodeBlockOut, '<p>__块测试一__</p><div class="t-ja"><p>ブロック一</p></div>');
    assert.equal(tHTML(nodeBlockOut), nodeBlockOut);

    // Block HTML with lightweight <template> DOM mock translates only leaf blocks in place
    const makeEl = (tag, innerHTML, children = []) => ({
      tag,
      innerHTML,
      children,
      querySelector(sel) {
        const wanted = new Set(sel.split(',').map((x) => x.trim().toUpperCase()));
        const walk = (nodes) => {
          for (const n of nodes) {
            if (wanted.has(n.tag.toUpperCase())) return n;
            const nested = walk(n.children || []);
            if (nested) return nested;
          }
          return null;
        };
        return walk(this.children);
      },
    });
    const p1 = makeEl('p', '__块测试一__');
    const p2 = makeEl('p', '__块测试二__');
    const wrapper = makeEl('div', '', [p1, p2]);
    globalThis.document = {
      createElement(tag) {
        assert.equal(tag, 'template');
        return {
          _html: '',
          content: {
            querySelectorAll() {
              return [wrapper, p1, p2];
            },
          },
          set innerHTML(v) { this._html = v; },
          get innerHTML() {
            return `<div class="box"><p>${p1.innerHTML}</p><p>${p2.innerHTML}</p></div>`;
          },
        };
      },
    };

    const domBlockOut = tHTML('<div class="box"><p>__块测试一__</p><p>__块测试二__</p></div>');
    assert.equal(
      domBlockOut,
      '<div class="box"><p>__块测试一__<span class="t-ja">ブロック一</span></p><p>__块测试二__<span class="t-ja">ブロック二</span></p></div>',
    );
    assert.equal(tHTML(domBlockOut), domBlockOut);
  } finally {
    if (prevDoc !== undefined) globalThis.document = prevDoc;
    else delete globalThis.document;
  }

  // zh / ja / en modes in tHTML
  setLang('zh', { reload: false });
  assert.equal(tHTML('<p>__块测试一__</p>'), '<p>__块测试一__</p>');
  setLang('ja', { reload: false });
  assert.equal(tHTML('<p>__块测试一__</p>'), '<p>ブロック一</p>');
  setLang('bi', { reload: false });
});
