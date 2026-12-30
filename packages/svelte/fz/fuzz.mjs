// random templates: update A->B against fresh B, server against client, hydrate then update
// run: node --conditions=browser packages/svelte/fz/fuzz.mjs <seed0> <n>
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
for (const k of Object.getOwnPropertyNames(dom.window)) if (!(k in globalThis) && !/^(undefined|NaN)$/.test(k)) try { globalThis[k] = dom.window[k]; } catch {}
for (const k of ['window','document','Event','CustomEvent','EventTarget','MutationObserver']) globalThis[k] = k === 'window' ? dom.window : dom.window[k];
const { compile } = await import('../src/compiler/index.js');
const { mount, unmount, hydrate, flushSync } = await import('svelte');
const { render } = await import('svelte/server');
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out' + process.pid); fs.mkdirSync(dir, { recursive: true });
let R; const rng = (a) => () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const int = (n) => Math.floor(R() * n), pick = (a) => a[int(a.length)], chance = (p) => R() < p;
// ---- values
const T = () => pick(['x', 'yy', 'a b', '', '', 0, 1, -0, NaN, null, undefined, true, false, '<b>&"q"</b>', ' ', ' lead', 'trail ', 'l\nm', 'é', '10', 'x y  z']);
const B = () => pick([true, false, true, false, null, undefined, 0, '', 'x']);
const item = (id) => ({ id, v: T(), w: T(), on: B(), sub: Array.from({ length: int(3) }, () => pick(['p', 'q', 0, null, ''])) });
const L = () => { if (chance(.1)) return []; const ids = ['a', 'b', 'c', 'd', 'e', 'f'].filter(() => chance(.5)).sort(() => R() - .5); return ids.map(item); };
const P = () => chance(.08) ? pick([null, undefined, []]) : Array.from({ length: int(4) }, () => T());
const C = () => pick(['c1', 'c1 c2', '', null, undefined, false, ['c1', null, 'c3'], { c1: true, c2: false }, { c2: 1 }, ['c2', { c3: true }], 0, ' c1  c2 ', []]);
const S = () => pick(['color: red', 'color: red; width: 1px', 'color:blue;', '', null, undefined, 'margin: 0 1px !important', 'width: 2px;height:3px']);
const SV = () => pick(['red', 'blue', '', null, undefined, 'green']); const W = () => pick(['1px', '2em', '', null, undefined, '10%']); const BB = () => pick([true, false]);
const O = () => { const o = {}; const put = (k, f, p = .3) => chance(p) && (o[k] = f()); put('title', T); put('class', C); put('style', S); put('id', T); put('hidden', BB); put('data-x', T); put('disabled', BB, .15); put('value', T, .2); put('checked', BB, .15); put('aria-label', T, .2); put('tabindex', () => pick([0, 1, null]), .1); put('draggable', BB, .1); put('spellcheck', BB, .1); put('type', () => pick(['text', 'checkbox', 'button']), 0);  put('contenteditable', () => pick([true, false]), .1); return chance(.05) ? pick([null, undefined]) : o; };
const TAG = () => pick(['div', 'span', 'p', 'b', null, undefined, 'my-el', 'svg']);
const VARS = { t0: T, t1: T, t2: T, b0: B, b1: B, l0: L, l1: L, p0: P, c0: C, c1: C, s0: S, sv0: SV, sv1: SV, w0: W, w1: W, o0: O, o1: O, g0: TAG, n0: () => int(5) };
const state = () => ({ ...Object.fromEntries(Object.entries(VARS).map(([k, f]) => [k, f()])), s1x: pick(['', 'a', 'b c']), b2x: chance(.5) });
const MUT = { rev: (s) => s.l0.reverse(), rev1: (s) => s.l1.reverse(), pop: (s) => s.l0.pop(), shift: (s) => s.l0.shift(), swap: (s) => { if (s.l0.length > 1) { const a = s.l0[0]; s.l0[0] = s.l0[1]; s.l0[1] = a; } }, dropmid: (s) => s.l0.splice(1, 1), addz: (s) => { if (!s.l0.some((x) => x.id === 'z')) s.l0.splice(1, 0, { id: 'z', v: 'nv', w: 0, on: true, sub: [] }); }, setv: (s) => { if (s.l0[0]) s.l0[0].v = 'mv'; }, setlast: (s) => { const x = s.l0.at(-1); if (x) { x.v = null; x.on = !x.on; } }, len0: (s) => { s.l0.length = 0; }, len1: (s) => { if (s.l0.length > 1) s.l0.length = 1; }, sort: (s) => s.l0.sort((a, b) => a.id < b.id ? -1 : 1), p: (s) => s.p0?.push('np'), pset: (s) => { if (s.p0?.length) s.p0[0] = 'n0'; }, oset: (s) => { if (s.o0) s.o0.title = 'nt'; }, odel: (s) => { if (s.o0) { delete s.o0.class; delete s.o0.title; delete s.o0.id; } }, oadd: (s) => { if (s.o0) { s.o0['data-n'] = 1; s.o0.class = 'c9'; } } };
// ---- template: tree of {pre, kids, post} or leaf strings; kids can be dropped or lifted by the shrinker
const par = (e) => `(${e})`;
const N = (pre, kids = [], post = '') => ({ pre, kids, post });
const scope = (c) => [...c.v, 't0', 't1', 't2'];
const tx = (c) => { const v = pick(scope(c)), w = pick(scope(c)); return pick([v, v, v, `${v} ?? 'd'`, `${v} + ${w}`, `${v} || ${w}`, `b0 ? ${v} : ${w}`, `id(${v})`, `\`k\${${v}}\``, `dd(${v})`, `b1 && ${v}`, `d0`, `'lit'`, `n0 * 2`, `(${v}, ${w})`]); };
const bx = (c) => pick(['b0', 'b1', '!b0', 'b0 && b1', 'n0 > 2', 't0', ...(c.on || []), `id(b1)`, 'n0 % 2 === 0', 'l0.length', 'p0?.length']);
const q = (c) => pick([(e) => `={${e}}`, (e) => `={${e}}`, (e) => `="{${e}}"`, (e) => `="m {${e}}"`, (e) => `="{${e}} {${tx(c)}}"`, (e) => `="a{${e}}z"`])(tx(c));
function attrs(tag, c, o = {}) {
  const out = [], used = new Set(); const add = (k, s) => { if (!used.has(k)) { used.add(k); out.push(s); } };
  const n = int(4);
  for (let i = 0; i < n; i++) pick([
    () => add('title', `title${q(c)}`), () => add('data-x', `data-x${q(c)}`), () => add('id', `id${q(c)}`), () => add('hidden', `hidden={!!${par(bx(c))}}`),
    () => add('class', pick([`class={c0}`, `class={c1}`, `class="k {${tx(c)}}"`, `class={[c0, b0 && 'z']}`, `class={{ w: b1, 'v u': b0 }}`, `class="s1"`, `class={${tx(c)}}`])),
    () => { add('class:c1', `class:c1={${bx(c)}}`); }, () => add('class:e', `class:e={${bx(c)}}`),
    () => add('style', pick([`style={s0}`, `style="color: {sv0}; top: {w0}"`, `style="left: 1px"`, `style="{s0}"`])), () => add('style:color', `style:color={${pick(['sv0', 'sv1', 'id(sv0)'])}}`), () => add('style:width', `style:width|important={${pick(['w0', 'w1'])}}`), () => add('style:--v', `style:--v={${pick(['sv0', 'w1'])}}`),
    () => add('spread' + i, `{...${pick(['o0', 'o1', 'id(o0)', '{ title: t0, class: c0 }'])}}`), () => add('spread' + i, `{...${pick(['o0', 'o1'])}}`),
    () => add('aria-label', `aria-label={${tx(c)}}`), () => add('lang', `lang={${tx(c)}}`), () => add('draggable', `draggable={!!${par(bx(c))}}`), () => add('tabindex', 'tabindex={n0}'), () => add('contenteditable', `contenteditable={${pick(['!!b0', '!b1'])}}`), () => add('translate', `data-tr={!!b0}`), () => add('dir', `dir={b0 ? 'ltr' : 'rtl'}`)])();
  if (o.nospread) for (let i = out.length - 1; i >= 0; i--) if (out[i].startsWith('{...')) out.splice(i, 1);
  for (const x of o.extra || []) if (chance(.6)) add(x[0], x[1]);
  return (out.length ? ' ' : '') + out.sort(() => R() - .5).join(' ');
}
let ks = 0;
function kids(c, d, n = 1 + int(3)) { const r = []; for (let i = 0; i < n; i++) { r.push(node(c, d)); if (chance(.3)) r.push(pick([' ', '\n', ' w ', 'w'])); } return r; }
const text = (c) => pick([() => `{${tx(c)}}`, () => `{${tx(c)}}{${tx(c)}}`, () => `t {${tx(c)}} u`, () => ` {${tx(c)}} `, () => 'plain'])();
function node(c, d) {
  if (d <= 0) return text(c);
  const f = c.phr;
  return pick([() => text(c), () => text(c), () => {
    const tag = pick(f ? ['span', 'b', 'i'] : ['div', 'span', 'section', 'b', 'p']); const c2 = { ...c, phr: f || tag === 'p' || tag === 'span' || tag === 'b' };
    return N(`<${tag}${attrs(tag, c)}>`, chance(.85) ? kids(c2, d - 1) : [], `</${tag}>`);
  }, () => N(`<${'span'}${attrs('span', c)}>`, [text(c)], '</span>'),
  () => N(`{#if ${bx(c)}}`, kids(c, d - 1), chance(.5) ? '{/if}' : `{:else}${flat(node(c, d - 1))}{/if}`),
  () => N(`{#if ${bx(c)}}`, kids(c, d - 1), `{:else if ${bx(c)}}${flat(node(c, d - 1))}{:else}${text(c)}{/if}`),
  () => { const i = ks++, it = 'i' + i; const form = int(6); const el = chance(.25) ? `{:else}${flat(node(c, d - 1))}` : ''; const c2 = { ...c, v: [...c.v, it + '.v', it + '.w', it + '.id'], on: [...(c.on || []), it + '.on'] }; const l = pick(['l0', 'l1', 'l0.filter((z) => z.on)', '[...l0].reverse()', 'l0.slice(0, n0)']);
    if (form === 0) return N(`{#each ${l} as ${it} (${it}.id)}`, kids(c2, d - 1), el + '{/each}');
    if (form === 1) return N(`{#each ${l} as ${it}, x${i} (${it}.id)}`, kids({ ...c2, v: [...c2.v, 'x' + i] }, d - 1), el + '{/each}');
    if (form === 2) return N(`{#each ${l} as ${it}, x${i}}`, kids({ ...c2, v: [...c2.v, 'x' + i] }, d - 1), el + '{/each}');
    if (form === 3) return N(`{#each ${l} as { id: ${it}, v: v${i} = 'df', ...r${i} } (${it})}`, kids({ ...c, v: [...c.v, it, 'v' + i, `r${i}.w`] }, d - 1), el + '{/each}');
    if (form === 4) return N(`{#each p0 as ${it}, x${i}}`, kids({ ...c, v: [...c.v, it, 'x' + i] }, d - 1), el + '{/each}');
    return N(`{#each ${l} as ${it} (${it}.id)}{@const k${i} = ${it}.v ?? t0}`, kids({ ...c2, v: [...c2.v, 'k' + i] }, d - 1), el + '{/each}'); },
  () => N(`{#key ${tx(c)}}`, kids(c, d - 1), '{/key}'),
  () => { const i = ks++; return N(`{#snippet sn${i}(a${i}, z${i} = 'dz')}`, kids({ ...c, v: [...c.v, 'a' + i, 'z' + i] }, d - 1), `{/snippet}{@render sn${i}(${tx(c)}${chance(.5) ? ', ' + tx(c) : ''})}`); },
  () => N(`<svelte:element this={${f ? "b0 ? 'b' : 'i'" : pick(['g0', "b0 ? 'div' : 'p'", "'section'"])}}${attrs('x', c)}>`, chance(.7) ? [text(c)] : [], '</svelte:element>'),
  () => `{@html ${pick(['h(t0)', 'h(t1)', "b0 ? '<i>1</i><b>2</b>' : 'z'", "''", 'n0'])}}`,
  () => `<input${attrs('input', c, { extra: [['value', `value={${tx(c)}}`]] })}>`,
  () => `<input type="checkbox"${attrs('input', c, { extra: [['checked', `checked={!!${par(bx(c))}}`], ['value', `value={'v' + ${par(tx(c))}}`], ['ind', `indeterminate={b0}`]] })}>`,
  () => `<textarea${attrs('textarea', c, { nospread: 1, extra: [['value', `value={${tx(c)}}`]] })}></textarea>`, () => `<textarea>{${tx(c)}}</textarea>`,
  () => { const i = ks++; return N(`<select value={${pick(["t0 ?? 'x'", "t1 ?? 'x'", "l0[0]?.id ?? 'x'"])}}${chance(.15) ? ' title={t0}' : ''}>`, [N(`{#each l0 as o${i} (o${i}.id)}`, [pick([`<option value={o${i}.id}>{o${i}.v}</option>`, `<option>{o${i}.id}</option>`, `<option value={o${i}.id} disabled={!!o${i}.on}>{o${i}.id}</option>`])], '{/each}'), `<option value={t0}>{t1}</option>`, `<option value="x">x</option>`], '</select>'); },
  () => { const i = ks++; return N(`<${pick(['Wrap', 'Wrap', 'Dyn', 'Two'])} a={${tx(c)}} b={${bx(c)}}${chance(.4) ? ' {...o1}' : ''}>{#snippet children(a${i})}`, kids({ ...c, v: [...c.v, 'a' + i], phr: true }, d - 1), `{/snippet}</\u0001>`); },
  () => N('<svelte:boundary>', kids(c, d - 1), '</svelte:boundary>'),
  () => `<input bind:value={s1x}>`, () => `<input type="checkbox" bind:checked={b2x}>`,
  () => `<progress value={n0} max="9"></progress>`, () => `<button${attrs('button', c, { extra: [['disabled', `disabled={!!${par(bx(c))}}`]] })}>{${tx(c)}}</button>`,
  () => `<svg viewBox="0 0 {n0} 1"${attrs('svg', c)}><path d="M{n0} 0"${attrs('path', c)}/>{#if b0}<text>{t0}</text>{/if}</svg>`,
  ])();
}
const flat = (n) => typeof n === 'string' ? n : n.pre + n.kids.map(flat).join('') + n.post.replace('\u0001', () => n.pre.match(/^<([A-Za-z]+)/)[1]);
const WRAP = {
  Wrap: `<script>let { children, a, b, ...rest } = $props();</script>{#if b}<u {...rest}>{a}</u>{/if}{@render children?.(a)}`,
  Two: `<script>let { children, a = 'da', b } = $props(); let n = $derived([a, b, a].slice(0, b ? 3 : 1));</script>{#each n as q, i}{@render children(q)}{i}{/each}<hr class={[b && 'on']}>`,
};
const HEAD = `<script>\nimport Wrap from './Wrap.js'; import Two from './Two.js';\nlet { ctl } = $props();\nconst id = (x) => x; const h = (x) => String(x ?? '').replace(/[<&]/g, '');\nconst I = ctl.init;\n` + Object.keys(VARS).map((k) => `let ${k} = $state(I.${k});`).join('\n') + `\nlet d0 = $derived(t0 ?? n0); const dd = (x) => (n0, x); let Dyn = $derived(b1 ? Wrap : Two); let s1x = $state(I.s1x), b2x = $state(I.b2x);\nctl.get = () => $state.snapshot({ s1x, b2x, ${Object.keys(VARS).join(', ')} }); ctl.mut = (f) => f({ get l0() { return l0 }, get l1() { return l1 }, get p0() { return p0 }, get o0() { return o0 } });\nctl.set = (o) => { if ('s1x' in o) s1x = o.s1x; if ('b2x' in o) b2x = o.b2x; ${Object.keys(VARS).map((k) => `if ('${k}' in o) ${k} = o.${k};`).join(' ')} };\n</script>\n`;
// ---- serialise
const BOOLS = (o) => ['checked', 'disabled', 'value', ...(o.ssr ? [] : ['indeterminate']), 'selectedIndex', 'readOnly', 'hidden'];
function ser(n, o = {}) {
  let out = ''; let txt = '';
  const fl = () => { if (txt) { out += JSON.stringify(txt); txt = ''; } };
  for (const c of n.childNodes) {
    if (c.nodeType === 8) continue; if (c.nodeType === 3) { txt += c.data; continue; }
    if (c.nodeType !== 1) continue; fl();
    const form = /^(input|select|textarea|option|button|progress)$/.test(c.localName);
    const at = [...c.attributes].filter((a) => !(o.ssr && (a.name === 'value' || a.name === 'checked' || a.name === 'selected'))).filter((a) => !((o.upd && /^(value|checked|selected)$/.test(a.name)) || /^(indeterminate)$/.test(a.name))).map((a) => a.name === 'style' ? `style=${JSON.stringify(c.style ? [...Array(c.style.length)].map((_, i) => c.style[i] + ':' + c.style.getPropertyValue(c.style[i]) + c.style.getPropertyPriority(c.style[i])).sort().join(';') : a.value)}` : `${a.name}=${JSON.stringify(a.name === 'class' ? a.value.trim().split(/\s+/).sort().join(' ') : a.value)}`).filter((x) => x !== 'class=""' && x !== 'style=""').sort().join(' ');
    const pr = form ? BOOLS(o).filter((k) => k in c).map((k) => `${k}:${JSON.stringify(c[k])}`).join(',') : '';
    out += `<${c.localName}${c.namespaceURI.endsWith('svg') ? '@svg' : ''} ${at} |${pr}>` + (c.localName === 'textarea' ? '' : ser(c, o)) + '</>';
  } fl(); return out;
}
for (const g of ['client', 'server']) { fs.mkdirSync(path.join(dir, g)); for (const k in WRAP) fs.writeFileSync(path.join(dir, g, k + '.js'), compile(WRAP[k], { generate: g, dev: false, filename: k + '.svelte' }).js.code); }
let fileno = 0;
async function load(src) {
  const r = {}; const n = fileno++;
  for (const g of ['client', 'server']) { const f = path.join(dir, g, `m${n}.js`); fs.writeFileSync(f, compile(src, { generate: g, dev: false, filename: 'm.svelte' }).js.code); r[g] = (await import(pathToFileURL(f).href)).default; fs.unlinkSync(f); }
  return r;
}
const warns = []; for (const k of ['warn', 'error']) console[k] = (...a) => warns.push(a.map(String).join(' ').slice(0, 200));
const clone = (x) => structuredClone(x);
const idle = () => new Promise((r) => setImmediate(r));
async function fresh(C, s, o) { const t = document.createElement('main'); const c = mount(C, { target: t, props: { ctl: { init: clone(s) } } }); flushSync(); await idle(); const r = ser(t, o); await unmount(c); return [r, ser(t)]; }
const step = async (ctl, x) => { const { mut, ...o } = x; ctl.set(clone(o)); for (const m of mut || []) ctl.mut(MUT[m]); flushSync(); await idle(); return ctl.get(); };
// returns null or [kind, step, got, want]
async function check(src, states) {
  let m; try { m = await load(src); } catch (e) { return /^(CompileError|InternalCompileError)/.test(e.name) || e.code ? ['compile:' + (e.code || e.name), 0, String(e.message).slice(0, 200), ''] : ['load', 0, String(e.message).slice(0, 300), '']; }
  const run = async (kind, f) => { try { return await f(); } catch (e) { return [kind + '-throw', 0, String(e.stack).slice(0, 500), '']; } };
  let full = [clone(states[0])];
  let r = await run('update', async () => { const t = document.createElement('main'); const ctl = { init: clone(states[0]) }; const c = mount(m.client, { target: t, props: { ctl } }); flushSync(); await idle();
    for (let i = 1; i < states.length; i++) { full[i] = await step(ctl, states[i]); const got = ser(t, { upd: 1 }), [want] = await fresh(m.client, full[i], { upd: 1 }); if (got !== want) return ['update', i, got, want]; }
    await unmount(c); if (ser(t)) return ['leftover', 0, ser(t), '']; return null; }); if (r) return r;
  let html; r = await run('ssr', async () => { html = full.map((s) => render(m.server, { props: { ctl: { init: clone(s) } } }).body); return null; }); if (r) return r;
  for (let i = 0; i < full.length; i++) { const t = document.createElement('main'); t.innerHTML = html[i]; const got = ser(t, { ssr: 1 }); r = await run('fresh', async () => { const [want] = await fresh(m.client, full[i], { ssr: 1 }); return got !== want ? ['ssr', i, got, want] : null; }); if (r) return r; }
  return run('hydrate', async () => { const t = document.createElement('main'); document.body.append(t); t.innerHTML = html[0]; const ctl = { init: clone(states[0]) }; warns.length = 0; const c = hydrate(m.client, { target: t, props: { ctl } }); flushSync(); await idle(); const w = warns.filter((x) => /hydrat|mismatch/i.test(x));
    try { if (w.length) return ['hydrate-warn', 0, w[0], html[0]]; let got = ser(t, { upd: 1 }), [want] = await fresh(m.client, full[0], { upd: 1 }); if (got !== want) return ['hydrate', 0, got, want];
    for (let i = 1; i < states.length; i++) { const f = await step(ctl, states[i]); got = ser(t, { upd: 1 }); [want] = await fresh(m.client, f, { upd: 1 }); if (got !== want) return ['hydrate-update', i, got, want]; } await unmount(c); return null; } finally { t.remove(); } });
}
// ---- shrink: drop or lift nodes, drop attributes, cut states
function* smaller(list) {
  for (let i = 0; i < list.length; i++) { const x = list[i], put = (...y) => [...list.slice(0, i), ...y, ...list.slice(i + 1)];
    yield put(); if (typeof x === 'string') { const m = [...x.matchAll(/ (?:[a-z:|A-Z-]+=(?:\{(?:[^{}]|\{[^{}]*\})*\}|"[^"]*")|\{\.\.\.(?:[^{}]|\{[^{}]*\})*\})/g)]; for (const a of m) yield put(x.replace(a[0], '')); if (x.includes('}{')) for (const p of [x.slice(0, x.indexOf('}{') + 1), x.slice(x.indexOf('}{') + 1)]) yield put(p); continue; }
    if (!x.pre.startsWith('<svg')) yield put(...x.kids); const m = [...x.pre.matchAll(/ (?:[a-z:|A-Z-]+=(?:\{(?:[^{}]|\{[^{}]*\})*\}|"[^"]*")|\{\.\.\.(?:[^{}]|\{[^{}]*\})*\})/g)]; for (const a of m) if (x.pre.startsWith('<')) yield put({ ...x, pre: x.pre.replace(a[0], '') });
    if (/\{:else/.test(x.post)) yield put({ ...x, post: x.post.replace(/\{:else[^]*(?=\{\/(if|each)\}$)/, '') });
    for (const k of smaller(x.kids)) yield put({ ...x, kids: k }); } }
async function shrink(tree, states, kind) {
  let n = 0; const same = async (t, s) => { if (n++ > 400) return false; const r = await check(HEAD + t.map(flat).join(''), s); return r && r[0] === kind; };
  for (let go = true; go;) { go = false; for (const t of smaller(tree)) if (await same(t, states)) { tree = t; go = true; break; } }
  for (let i = states.length - 1; i > 0; i--) { const s = [...states.slice(0, i), ...states.slice(i + 1)]; if (s.length && await same(tree, s)) states = s; }
  if (0) for (let i = 1; i < states.length - 1;) { const s = [{ ...states[0], ...states[i] }, ...states.slice(i + 1)]; if (await same(tree, s)) states = s; else i++; }
  for (let i = 1; i < states.length; i++) for (const k of Object.keys(states[i])) { const s = states.map((x, j) => j === i ? Object.fromEntries(Object.entries(x).filter(([y]) => y !== k)) : x); if (await same(tree, s)) states = s; }
  for (let i = 1; i < states.length; i++) for (const mu of [...(states[i].mut || [])]) { const s = states.map((x, j) => j === i ? { ...x, mut: x.mut.filter((y) => y !== mu) } : x); if (await same(tree, s)) states = s; }
  return [tree, states];
}
const show = (v) => Object.is(v, -0) ? '-0' : typeof v === 'number' || v === undefined ? String(v) : Array.isArray(v) ? '[' + v.map(show).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.entries(v).map(([k, x]) => k + ':' + show(x)).join(',') + '}' : JSON.stringify(v);
const [s0, count] = process.argv.slice(2).map(Number); const seen = {}; let ok = 0;
for (let s = s0; s < s0 + count; s++) {
  R = rng(s); ks = 0; const tree = kids({ v: [], phr: false }, 3, 1 + int(3)); const states = [state()]; for (let i = 0; i < 4; i++) { const f = state(); states.push(Object.fromEntries(Object.entries(f).filter(() => chance(pick([.15, .5]))))); if (chance(.5)) states[i + 1].mut = Object.keys(MUT).filter(() => chance(.12)); }
  const r = await check(HEAD + tree.map(flat).join(''), states); if (!r) { ok++; continue; }
  seen[r[0]] = (seen[r[0]] || 0) + 1; if (seen[r[0]] > (r[0].startsWith('compile') ? 2 : 25)) continue;
  const [t, st] = await shrink(tree, states, r[0]); const src = t.map(flat).join(''); const e = await check(HEAD + src, st) || r;
  const used = (o) => '{' + Object.entries(o).filter(([k]) => k === 'mut' || new RegExp(`\\b${k}\\b`).test(src) || (k === 't0' || k === 'n0') && /d0/.test(src)).map(([k, v]) => k + ':' + show(v)).join(', ') + '}';
  console.log(`RESULT ${r[0]} seed ${s} step ${e[1]}\n  T ${JSON.stringify(src)}\n  S ${st.map(used).join(' -> ')}\n  G ${e[2]}\n  W ${e[3]}`);
}
console.log(`RESULT done seeds ${s0}+${count} ok ${ok} bad ${JSON.stringify(seen)}`); process.exit(0);
