// 实验面板：① 预测 → ② 实验 → ③ 结论（掀开纸片看答案，盖章）。
// 面板只管流程和样式，具体的控件、数据表由各个实验自己往里填。
import { T, tHTML, tNode } from '../i18n/i18n.js';
import { getLocal, setLocal, removeLocal, getLocalJson } from './storage.js';

const STAMP_KEY = 'livebook.stamps';
export const stamps = {
  all() { return getLocalJson(STAMP_KEY, {}); },
  has(id) { return !!this.all()[id]; },
  give(id) { const s = this.all(); s[id] = Date.now(); setLocal(STAMP_KEY, JSON.stringify(s)); dispatchEvent(new CustomEvent('stamp')); },
};

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') { el.innerHTML = tHTML(v); for (const a of el.querySelectorAll('a[target="_blank"]')) a.rel = 'noopener noreferrer'; }
    else if (k === 'title' || k === 'aria-label' || k === 'placeholder') el.setAttribute(k, T(v));
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  if (tag === 'a' && attrs.target === '_blank') {
    const rel = new Set(String(attrs.rel || '').split(/\s+/).filter(Boolean));
    rel.add('noopener'); rel.add('noreferrer');
    el.setAttribute('rel', [...rel].join(' '));
  }
  for (const c of kids.flat()) if (c != null) el.append(c.nodeType ? c : tNode(c));
  return tag === 'canvas' ? sharp(el) : el;
}

// 侧栏里的画布（曲线、图表）按高清屏画：底下的像素是写的宽高的 2.5 倍，画的时候还按原来的宽高算（width、height、getContext 都照旧用）
function sharp(c) {
  const d = Math.min(3, Math.max(2, devicePixelRatio || 1) * 1.25), P = HTMLCanvasElement.prototype, W = Object.getOwnPropertyDescriptor(P, 'width'), H = Object.getOwnPropertyDescriptor(P, 'height');
  let lw = W.get.call(c), lh = H.get.call(c), ctx = null;
  const scaleOf = () => Math.min(d, 2048 / Math.max(1, lw, lh));
  const apply = () => { const s = scaleOf(); W.set.call(c, Math.round(lw * s)); H.set.call(c, Math.round(lh * s)); ctx?.setTransform(s, 0, 0, s, 0, 0); };
  Object.defineProperty(c, 'width', { get: () => lw, set: (v) => { lw = +v; apply(); } });
  Object.defineProperty(c, 'height', { get: () => lh, set: (v) => { lh = +v; apply(); } });
  const gc = c.getContext.bind(c);
  c.getContext = (type, o) => { const x = gc(type, o); if (type === '2d' && !ctx) { ctx = x; const s = scaleOf(); ctx.setTransform(s, 0, 0, s, 0, 0); } return x; };
  apply(); return c;
}

/** 从课本高清页里截一块：rect 是 PDF 点 [x0, y0, x1, y1] */
export function pageCrop(book, page, [x0, y0, x1, y1]) {
  // 按比例截取：宽度跟着纸卡走，背景图按同样的比例缩放，不会被裁掉
  const PH = book.PH || (book.PW * 737.008 / 521.575);
  const dw = book.PW - (x1 - x0), dh = PH - (y1 - y0);
  const el = h('div', { class: 'page-crop', title: T('课本原文') });
  Object.assign(el.style, {
    aspectRatio: `${x1 - x0} / ${y1 - y0}`,
    backgroundSize: `${(book.PW / (x1 - x0)) * 100}% auto`,
    backgroundPosition: `${dw > 1e-6 ? (x0 / dw) * 100 : 0}% ${dh > 1e-6 ? (y0 / dh) * 100 : 0}%`,
  });
  (book.pageUrl ? book.pageUrl(page) : Promise.resolve(`${book.base}hi/${String(page).padStart(3, '0')}.jpg`)).then((u) => { if (u) el.style.backgroundImage = `url("${u}")`; }).catch(() => {});
  return el;
}

export class Panel {
  constructor(el) {
    this.home = el;
    this.el = el;
    this._session = 0;
    this._unlockT = 0;
    this._sealT = 0;
  }

  /** 面板放到哪里：默认是页面左侧；立板模式下放进 3D 场景里的那块板上 */
  setHost(el) { this.el = el || this.home; }

  /** def：实验定义（predict / conclusion / need…）；返回给实验用的接口。 */
  open(def, { pageLabel, onClose, foldable = false, onFold, book, onStep, closeText /* 放回书里 */, crumb = null, links = null, figText = null } = {}) {
    const sid = ++this._session;
    clearTimeout(this._unlockT);
    clearTimeout(this._sealT);
    this._unlockT = this._sealT = 0;
    const el = this.el;
    const keep = [...el.querySelectorAll(':scope > .board-ear, :scope > .board-tab')];
    el.innerHTML = '';
    el.append(...keep);
    el.hidden = false;
    if (el === this.home) document.body?.classList?.toggle('panel-folded', el.classList.contains('folded'));
    this.def = def;
    this._onFold = onFold;
    this._onStep = onStep;
    this.prediction = null;
    this.observation = undefined;
    this.unlocked = false;
    this._lastNeed = '';
    if (def.index) {          // 目录类的页（地球目录）：只有标题、一句介绍、一块控件区；没有“动手→对照课本原文”的步骤，也不盖章
      this.explore = true; this.statusEl = h('p', { class: 'status' }); this.controlsEl = h('div'); this.dataEl = h('div'); this.nowEl = h('div', { class: 'now' }, this.statusEl);
      el.append(h('div', { class: 'p-head' }, h('div', { class: 'p-fig' }, T(def.fig)), h('h2', { class: 'p-title' }, def.title), h('div', { class: 'p-acts' }, h('button', { class: 'p-close', onclick: () => onClose() }, T(closeText)))),
        h('div', { class: 'p-body' }, h('div', { class: 'p-step' }, h('p', { class: 'q ask', html: def.ask }), this.nowEl, this.controlsEl, this.dataEl)));
      const noop = () => {};
      return { controls: this.controlsEl, data: this.dataEl, status: (msg) => { this.statusEl.innerHTML = msg ? tHTML(msg) : ''; }, need: noop, unlock: noop, relock: noop, prediction: () => null, now: this.nowEl, el: this.el, go: noop };
    }
    // 探索模式（高中地理）：和别的活页一样分三步、一样的纸卡和页签——只是第一步是一个生活里的问题（不选答案），第二步动手看，第三步对照课本原文
    const explore = this.explore = def.flow === 'explore';

    const tabs = (explore ? ['想一想', '动手看', '对照课本'] : ['预测', '实验', '结论']).map((t, i) =>
      h('button', { class: 'p-tab', onclick: () => this.go(i) }, h('b', {}, String(i + 1)), T(t)));
    this.tabs = tabs;

    // ① 预测（探索模式：只有一个问题）
    const p = explore ? { q: def.ask, options: [] } : def.predict;
    const opts = h('div', { class: 'opts' }, p.options.map((o, i) =>
      h('button', { class: 'opt', onclick: () => this._pick(i) }, o)));
    this.opts = opts;
    this.goBtn = h('button', { class: 'go ghost', onclick: () => this.go(1) }, T('不猜了，直接动手 →'));     // 预测是选做的：不猜也能做实验、看结论
    const s1 = explore
      ? h('div', { class: 'p-step' }, h('div', { class: 'bar-title' }, T('想一想')), this.askP = h('p', { class: 'q ask', html: p.q }), h('button', { class: 'go', onclick: () => this.go(1) }, T('开始动手 →')))
      : h('div', { class: 'p-step' },
        h('div', { class: 'bar-title' }, T('想一想')),
        h('p', { class: 'q', html: p.q + (p.hint ? `<small>${p.hint}</small>` : '') }),
        opts, this.goBtn,
        h('p', { class: 'note' }, T('先猜一猜再做，印象更深；不想猜也可以直接动手。')));

    // ② 实验
    this.statusEl = h('p', { class: 'status' });
    this.askEl = h('div', { class: 'now-ask' });          // 要学生回答的题目选项，放在题目正下方
    this.nowEl = h('div', { class: 'now' }, this.statusEl, this.askEl);
    this.controlsEl = h('div');
    this.notesEl = h('div');
    this.notesBox = h('details', { class: 'how-to', hidden: true }, h('summary', {}, T('怎么操作（说明）')), this.notesEl);
    this.dataEl = h('div');
    this.needEl = h('p', { class: 'progress-need' });
    this.toProve = h('button', { class: 'go', disabled: true, onclick: () => this.go(2) }, explore ? T('对照课本原文 →') : T('去看结论 →'));
    this.askMini = explore ? h('p', { class: 'ask-mini', html: p.q }) : null;          // 探索模式：动手那一页顶上留一行开头的问题（动手时还看得见在回答什么）
    // 探索模式也可以先猜一下（活页写了 guess：选项和答案）：选做，不拦着动手；做完了告诉他猜得对不对
    this.guessIdx = null;
    // 猜只算第一次：点了就记下、不能再改（看到答案以后再改的不能叫“先猜”）；“全部重来”（relock）才重新猜
    const gBtns = explore && def.guess ? def.guess.options.map((o, i) => h('button', { onclick: () => { if (this.guessIdx != null) return; this.guessIdx = i; gBtns.forEach((b, k) => { b.classList.toggle('on', k === i); b.disabled = true; }); this.guessNote.hidden = false; } }, o)) : null;
    this.gBtns = gBtns;
    this.guessNote = h('small', { class: 'guess-note', hidden: true }, T('已记下'));
    this.guessEl = gBtns ? h('div', { class: 'ctl guess' }, h('div', { class: 'ctl-label' }, h('span', {}, T('先猜一下（可以不猜）')), this.guessNote), h('div', { class: 'seg' }, gBtns)) : null;
    const s2 = h('div', { class: 'p-step' },
      this.askMini,
      h('div', { class: 'bar-title' }, explore ? T('动手看') : T('动手试')),
      this.guessEl, this.nowEl, this.controlsEl, this.notesBox,
      explore ? null : h('div', { class: 'bar-title' }, T('数据')),          // 探索模式：没有“数据”这一栏（要的话活页自己加标题）
      this.dataEl, this.toProve, this.needEl);

    // ③ 结论
    const c = def.conclusion;
    this.verdictEl = h('p', { class: 'verdict' });
    this.sealEl = h('div', { class: 'seal-stamp' }, T(def.stampText || '观察'));
    const answer = h('div', { class: 'answer' },
      this.verdictEl,
      // 课本原文：标了在书页上的位置，就直接截取那一块书页（最忠实）；否则用文字
      c.crops && book?.real !== false && book ? h('div', {}, c.crops.map((x) => pageCrop(book, x.page, x.rect))) : c.page != null && c.rect && book && book.real !== false ? pageCrop(book, c.page, c.rect) : h('blockquote', {}, c.quote),          // 没有真书页（占位页）时用我们排版的原文
      c.formula ? h('div', { class: 'formula', html: c.formula }) : null,
      c.why ? h('p', { class: 'why', html: c.why }) : null,
      h('p', { class: 'src' }, c.src),
      this.sealEl);
    this.flapFront = h('div', { class: 'flap-front', onclick: () => this._openFlap() },
      h('span', {}, explore ? T('🔒 先动手看看') : T('🔒 做完实验再掀开')), h('small', {}, ''));
    this.flap = h('div', { class: 'flap locked' }, this.flapFront, h('div', { class: 'flap-back' }, answer));
    this.answerEl = answer;
    const s3 = h('div', { class: 'p-step' },
      h('div', { class: 'bar-title' }, explore ? T('对照课本原文') : T('课本上的结论')),
      h('div', { class: 'flap-wrap' }, this.flap));

    this.steps = [s1, s2, s3];
    el.append(...[
      foldable ? h('div', { class: 'p-spine', onclick: () => this.fold(false) }, def.title) : null,
      h('div', { class: 'p-head' },
        foldable ? h('span', { class: 'p-tuck', title: '收起', onclick: () => this.fold(true) }, '‹') : null,
        h('div', { class: 'p-fig' }, figText || `${T(def.fig)} · ${T(pageLabel)}`),          // 地球主探索：子情境用自己那一页的图号、页码
        h('h2', { class: 'p-title' }, def.title),          // 原文直接进 h()：由 tNode 统一翻译（bi 出中+日两行；先 T() 会把日文再翻一遍）
        crumb ? h('p', { class: 'p-from', html: crumb }) : null,          // 地球主探索：从地球上的哪里进来、进来的是什么
        links?.length ? h('div', { class: 'p-links' }, links.map((l) => h('button', { class: 'p-link', 'data-when': l.when ?? false, onclick: l.onClick }, l.text))) : null,          // 接着看：同一个地方、同一个问题的下一张活页
        h('div', { class: 'p-acts' },
          h('button', { class: 'p-close', onclick: () => onClose() }, closeText))),
      h('div', { class: 'p-tabs' }, tabs),
      h('div', { class: 'p-body' }, s1, s2, s3)].filter(Boolean));          // 空的不要放进去（不然会显示成“null”）
    this.go(0);
    this.need(def.need || '');
    // 上次的记录：只读地放在数据区下面；盖过章的可以直接掀开结论
    const prev = getLocalJson(`livebook.record.${def.id}`);
    const safeChart = typeof prev?.chart === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(prev.chart) ? prev.chart : null;
    const prevTables = Array.isArray(prev?.tables) ? prev.tables : [];
    if (prev && (prevTables.length || safeChart)) {
      const box = h('details', { class: 'prev-record' }, h('summary', {}, `${T('上次的记录（')}${new Date(prev.t).toLocaleDateString('zh-CN')}）`), ...prevTables.map(renderSavedTable), safeChart ? h('img', { src: safeChart, style: 'width:100%' }) : null);
      this.dataEl.after(box);
    }
    if (stamps.has(def.id)) this._unlockT = setTimeout(() => { if (this._session === sid) this.unlock(true); }, 0);     // 以前做完过：结论可以直接看，但这一次的进度照常显示

    const self = this;
    return {
      controls: this.controlsEl,
      notes: this.notesEl,
      data: this.dataEl,
      status: (msg) => { this.statusEl.innerHTML = msg ? tHTML(msg) : ''; },
      ask: (html) => { const out = html ? tHTML(html) : ''; if (this.askP) this.askP.innerHTML = out; if (this.askMini) this.askMini.innerHTML = out; },          // 换了情境（从地球上别的地方进来）：开头的问题跟着换
      need: (msg) => this.need(msg),
      unlock: () => this.unlock(),
      relock: (o) => this.relock(o),
      prediction: () => this.prediction,
      observePrediction: (text) => {
        if (this.observation === text) return;
        this.observation = text;
        if (this.flap.classList.contains('open')) {
          this._predictionComparison();
          this.flap.style.minHeight = `${this.answerEl.offsetHeight}px`;
        }
      },
      // 给自己排步骤的实验用：当前提示（status + 题目）所在的块、面板本身、翻到第几步
      now: this.nowEl,
      el: this.el,
      go: (i) => this.go(i),
      get step() { return self.step; },          // 现在翻在第几页（0 = 预测 / 问题）
      fold: (on) => this.fold(on),          // 收起 / 展开面板（数学的活页：纸面要大，面板先收成一条书脊，做完再展开）
    };
  }

  /** 收起：纸卡滑到屏幕左边，只露出一条写着标题的书脊 */
  fold(on) {
    const folded = !!on;
    this.el.classList.toggle('folded', folded);
    if (this.el === this.home) document.body?.classList?.toggle('panel-folded', folded);
    this._onFold?.(folded);
  }

  go(i) {
    this.step = i;
    this.steps.forEach((s, k) => (s.hidden = k !== i));
    this.tabs.forEach((t, k) => t.classList.toggle('on', k === i));
    if (i > 0 && this.explore) this.tabs[0].classList.add('done');          // 探索模式：问题读过了就算这一步做完（没有要猜的）
    else if (i > 0 && this.prediction == null) this.tabs[0].classList.add('skip');     // 没猜就往下走了：预测标成“跳过”，不当成没完成
    this.el.querySelector('.p-body').scrollTop = 0;
    this._onStep?.(i);
  }

  _pick(i) {
    if (this.prediction != null) return;
    this.prediction = i;
    [...this.opts.children].forEach((b, k) => b.classList.toggle('picked', k === i));
    this.opts.classList.add('locked');
    this.goBtn.classList.remove('ghost');
    this.goBtn.textContent = T('动手试一试 →');
    this.tabs[0].classList.remove('skip'); this.tabs[0].classList.add('done');
    setLocal(`livebook.pick.${this.def.id}`, String(i));
  }

  /**
   * 实验挂好控件以后整理一下面板（所有实验通用，不用逐个改）：
   * - 开始时藏着、后来才出现的选项行（≥2 个按钮，或按钮文字是空的——等出题时再填），就是“题目的选项”：挪到题目正下方，换成答案的样式；
   * - 控件区里直接放着的长说明，收进“怎么操作”里，需要时点开看。
   */
  arrange() {
    if (this.def?.index) return;          // 目录页没有出题、说明这些块
    const rows = [...this.controlsEl.querySelectorAll('.btn-row')].filter((r) => r.hidden && (r.children.length !== 1 || !r.children[0].textContent.trim()) && !r.dataset.keep);     // 0 个按钮的是出题时才填的
    for (const r of rows) { r.classList.add('answers'); this.askEl.append(r); }
    const notes = [...this.controlsEl.children].filter((x) => x.matches('p.note') && x.textContent.length > 24);
    for (const n of notes) this.notesEl.append(n);
    this.notesBox.hidden = !this.notesEl.childElementCount;
  }

  need(msg) {
    this._lastNeed = msg || '';
    // 已经完成过（盖了章、结论能掀开），但这一次又重做了：照样告诉学生这次还差什么
    if (this.unlocked) { this.needEl.innerHTML = msg ? tHTML('之前已经做完（可以看结论）。这一次' + msg) : ''; return; }
    this.needEl.innerHTML = msg ? tHTML(msg) : '';
    this.flapFront.querySelector('small').innerHTML = msg ? tHTML(msg) : '';
  }

  unlock(fromHistory = false) {
    if (this.unlocked) { this.needEl.innerHTML = this.explore ? tHTML('可以对照课本原文了。') : tHTML('实验做完了，可以去看结论。'); return; }
    const pending = fromHistory ? this._lastNeed : '';
    this.unlocked = true;
    this.flap.classList.remove('locked');
    this.flapFront.querySelector('span').textContent = T('掀开看结论');
    this.flapFront.querySelector('small').textContent = T('点一下纸片');
    this.needEl.innerHTML = pending ? tHTML('之前已经做完（可以看结论）。这一次' + pending) : this.explore ? tHTML('可以对照课本原文了。') + this._guessHTML() : tHTML('实验做完了，可以去看结论。');
    this.toProve.disabled = false;
    if (!fromHistory) this.tabs[1].classList.add('done');
  }

  /** 重来：这一次的进度回到刚打开的样子——结论重新合上、锁上（以前盖过的章、书架上的记录不动） */
  relock({ full = true } = {}) {          // full：全部重来（回到第一次打开的样子）；false：只是换一套器材再做一轮（停在实验页）
    this.unlocked = false;
    this.flap.classList.add('locked'); this.flap.classList.remove('open');
    this.flapFront.querySelector('span').textContent = this.explore ? T('🔒 先动手看看') : T('🔒 做完实验再掀开');
    this.need(this.def.need || '');
    this.toProve.disabled = true;
    if (this.gBtns) { this.guessIdx = null; this.gBtns.forEach((b) => { b.classList.remove('on'); b.disabled = false; }); this.guessNote.hidden = true; }          // 重来：重新猜
    if (!this.explore && this.opts && this.prediction != null) {          // 预测也回到没猜的样子（“全部重来”要完全回到第一次打开时）
      this.prediction = null;
      [...this.opts.children].forEach((b) => b.classList.remove('picked')); this.opts.classList.remove('locked');
      this.goBtn.classList.add('ghost'); this.goBtn.textContent = T('不猜了，直接动手 →');
      this.tabs?.[0]?.classList.remove('done', 'skip');
      removeLocal(`livebook.pick.${this.def.id}`);
    }
    this.tabs?.[1]?.classList.remove('done');
    clearTimeout(this._sealT); this.tabs?.[2]?.classList.remove('done'); this.sealEl?.classList.remove('on');          // 这一轮的结论也回到没掀开的样子（以前盖过的章、书架上的记录不动）
    if (full) {
      this.tabs?.[0]?.classList.remove('done', 'skip');          // 上一轮点了“不猜了”留下的跳过标记也清掉（探索模式的问题页同样回到没读过）
      this.el.querySelectorAll('details[open]').forEach((d) => { d.open = false; });          // 展开过的折叠项（更多、换个条件、模型和出处……）收起来
      if (this.tabs?.length && this.step !== 0) this.go(0);          // 回到第一页（预测 / 问题），和第一次打开一样
    }
    this.el.querySelector('.p-body').scrollTop = 0;
  }

  _openFlap() {
    if (!this.unlocked || this.flap.classList.contains('open')) return;
    const sid = this._session;
    this._predictionComparison();
    this.flap.classList.add('open');
    this.flap.style.minHeight = `${this.answerEl.offsetHeight}px`;
    this._sealT = setTimeout(() => {
      if (this._session !== sid) return;
      this.sealEl.classList.add('on');
      stamps.give(this.def.id);
      this.tabs[2].classList.add('done');
    }, 950);
  }

  _predictionComparison() {
    const v = this.verdictEl;
    // 预测模式：这次没猜就回看上次的预测（以前做过的直接掀结论时）；探索模式没有 predict，不读旧的预测记录
    const p = this.explore ? null : this.def.predict;
    const last = p && this.observation === undefined ? getLocal(`livebook.pick.${this.def.id}`) : null;
    const mine = p ? this.prediction ?? (last != null && p.options[+last] != null ? +last : null) : null;
    const who = this.prediction == null ? T('上次你的预测') : T('你的预测');
    // 猜是可选的，不判对错：只把猜的和实际的并排放（QUALITY 二.5）
    if (this.explore) { v.className = 'verdict'; v.innerHTML = this._guessHTML(); }          // 探索模式：先猜了就把猜的和实际的并排放；没猜不说“这次没有先预测”
    else if (this.observation !== undefined) {
      const entry = (title, text) => h('span', {}, h('b', {}, title), h('span', { html: text }));
      v.className = 'verdict comparison';
      v.replaceChildren(entry(T('你的预测'), mine == null ? '这次没有先预测。' : p.options[mine]),
        entry(T('实验里看到的'), this.observation || '本轮尚未完成比较。'));
    }
    else if (mine == null) { v.className = 'verdict'; v.innerHTML = tHTML('这次没有先预测。对照实验看看课本的结论。'); }
    else { v.className = 'verdict'; v.innerHTML = `${who}：“${tHTML(p.options[mine])}”　　${T('实验里看到的')}：“${tHTML(p.options[p.answer])}”`; }
  }

  /** 探索模式里先猜的那一下：猜对了没有（没猜就空着） */
  _guessSay() {
    const g = this.def?.guess; if (!g || this.guessIdx == null) return '';
    return `你先猜的：“${g.options[this.guessIdx]}”　　实际：“${g.options[g.answer]}”`;          // 不判对错，并排放
  }
  /** 同上，双语版（HTML）：needEl / verdict 里用 */
  _guessHTML() {
    const g = this.def?.guess; if (!g || this.guessIdx == null) return '';
    return `${T('你先猜的')}：“${tHTML(g.options[this.guessIdx])}”　　${T('实际')}：“${tHTML(g.options[g.answer])}”`;
  }

  /** 退出时存下这次的预测和数据表，下次进来能回看 */
  _save() {
    if (!this.def) return;
    const rows = this.dataEl?.querySelectorAll('tbody tr').length || 0;
    const chart = this.dataEl?.querySelector('canvas');
    if (!rows) return;            // 没有新数据（比如只是重新猜了一次）：不覆盖上次有数据的记录
    const tables = [...this.dataEl.querySelectorAll('table')].map((tbl) => ({
      head: [...tbl.querySelectorAll('thead th')].map((th) => th.textContent || ''),
      rows: [...tbl.querySelectorAll('tbody tr')].map((tr) => [...tr.children].map((td) => td.textContent || '')),
    }));
    setLocal(`livebook.record.${this.def.id}`, JSON.stringify({ t: Date.now(), pick: this.prediction, tables, chart: chart ? small(chart) : null }));
  }

  close() {
    this._session++;
    clearTimeout(this._unlockT);
    clearTimeout(this._sealT);
    this._unlockT = this._sealT = 0;
    this._save();
    if (this.el !== this.home) return;      // 立板：内容留着，跟着板子一起倒下，最后由 LiveLayer 移除
    this.el.classList.remove('folded');
    document.body?.classList?.remove('panel-folded');
    this.el.hidden = true;
    this.el.innerHTML = '';
  }
}

function renderSavedTable(tbl) {
  const table = document.createElement('table');
  table.className = 'data';
  if (Array.isArray(tbl?.head) && tbl.head.length) {
    const thead = document.createElement('thead');
    const tr = document.createElement('tr');
    for (const hText of tbl.head) {
      const th = document.createElement('th');
      th.textContent = String(hText ?? '');
      tr.append(th);
    }
    thead.append(tr);
    table.append(thead);
  }
  const tbody = document.createElement('tbody');
  for (const row of tbl?.rows || []) {
    const tr = document.createElement('tr');
    for (const cell of row || []) {
      const td = document.createElement('td');
      td.textContent = String(cell ?? '');
      tr.append(td);
    }
    tbody.append(tr);
  }
  table.append(tbody);
  return table;
}

// 存档用的缩小图（图表画布是 4 倍分辨率，存进 localStorage 太大）
function small(c) {
  if (!c || !c.width || !c.height) return null;
  const o = document.createElement('canvas');
  o.width = 680; o.height = Math.round((c.height * 680) / c.width);
  o.getContext('2d').drawImage(c, 0, 0, o.width, o.height);
  return o.toDataURL('image/png');
}
