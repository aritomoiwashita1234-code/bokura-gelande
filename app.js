// Snowbook：画面の動き
// データはすべて Supabase に保存します。誰が何を見られるかは、Supabase 側のルール（setup.sql の RLS）で守っています。
'use strict';
(() => {
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CFG = window.GELANDE_CONFIG || {};
const ID_RE = /^[a-z0-9_]{3,20}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
// ID をログイン用のメールアドレスの形にする。
// ID_EMAIL（例：bokura.gelande@gmail.com）があれば「bokura.gelande+ID@gmail.com」、なければ「ID@ID_DOMAIN」
const ID_EMAIL = /^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(CFG.ID_EMAIL || '') ? CFG.ID_EMAIL : '';
const toEmail = id => ID_EMAIL ? ID_EMAIL.replace('@', '+' + id + '@') : id + '@' + (CFG.ID_DOMAIN || 'gelande.invalid');
const idOfEmail = e => { const l = String(e || '').split('@')[0]; return ID_EMAIL && l.includes('+') ? l.slice(l.lastIndexOf('+') + 1) : l; };
const okPath = p => typeof p === 'string' && /^[0-9a-f-]{36}\/[A-Za-z0-9_.-]{1,100}$/.test(p);
const rid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/[^A-Za-z0-9-]/g, '');
const COLORS = ['#e12d27', '#1b57d0', '#f2a20c', '#12936b', '#8a4fd8', '#e8579a', '#0b9bb8', '#6b7280'];
const MAX_PHOTOS = 4, PHOTO_EDGE = 1280, PHOTO_BYTES = 900 * 1024;
const yen = n => Number.isFinite(n) ? '¥' + n.toLocaleString('ja-JP') : '';
const fmtDate = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? `${+m[1]}年${+m[2]}月${+m[3]}日` : ''; };
const stars = n => n > 0 ? `<span class="stars" aria-label="評価 ${n} / 5">${'★'.repeat(n)}<s>${'★'.repeat(5 - n)}</s></span>` : '';
function ago(iso) {
  const t = Date.parse(iso); if (!t) return '';
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'たった今'; if (s < 3600) return Math.floor(s / 60) + '分前';
  if (s < 86400) return Math.floor(s / 3600) + '時間前'; if (s < 86400 * 7) return Math.floor(s / 86400) + '日前';
  const d = new Date(t); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}
let toastT = null;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600); }

// 有名スキー場の候補（位置はおおよそ）
const KNOWN = [
  ['ニセコグラン・ヒラフ', '北海道', '北海道虻田郡倶知安町', 42.86, 140.70], ['ルスツリゾート', '北海道', '北海道虻田郡留寿都村', 42.75, 140.90],
  ['キロロリゾート', '北海道', '北海道余市郡赤井川村', 43.08, 140.99], ['札幌国際スキー場', '北海道', '北海道札幌市南区定山渓', 43.07, 141.07],
  ['富良野スキー場', '北海道', '北海道富良野市', 43.33, 142.35], ['安比高原スキー場', '岩手県', '岩手県八幡平市', 40.00, 140.97],
  ['蔵王温泉スキー場', '山形県', '山形県山形市蔵王温泉', 38.16, 140.40], ['猪苗代スキー場', '福島県', '福島県耶麻郡猪苗代町', 37.60, 140.10],
  ['苗場スキー場', '新潟県', '新潟県南魚沼郡湯沢町三国', 36.79, 138.78], ['GALA湯沢スキー場', '新潟県', '新潟県南魚沼郡湯沢町', 36.95, 138.80],
  ['石打丸山スキー場', '新潟県', '新潟県南魚沼市', 36.97, 138.83], ['妙高杉ノ原スキー場', '新潟県', '新潟県妙高市杉野沢', 36.87, 138.13],
  ['白馬八方尾根スキー場', '長野県', '長野県北安曇郡白馬村八方', 36.70, 137.83], ['白馬五竜', '長野県', '長野県北安曇郡白馬村神城', 36.67, 137.83],
  ['野沢温泉スキー場', '長野県', '長野県下高井郡野沢温泉村', 36.92, 138.45], ['志賀高原', '長野県', '長野県下高井郡山ノ内町', 36.73, 138.50],
  ['菅平高原スノーリゾート', '長野県', '長野県上田市菅平高原', 36.53, 138.33], ['軽井沢プリンスホテルスキー場', '長野県', '長野県北佐久郡軽井沢町', 36.33, 138.63],
  ['富士見パノラマリゾート', '長野県', '長野県諏訪郡富士見町', 35.90, 138.22], ['丸沼高原スキー場', '群馬県', '群馬県利根郡片品村', 36.82, 139.33],
  ['川場スキー場', '群馬県', '群馬県利根郡川場村', 36.75, 139.14], ['高鷲スノーパーク', '岐阜県', '岐阜県郡上市高鷲町', 35.98, 136.90],
  ['ダイナランド', '岐阜県', '岐阜県郡上市高鷲町', 35.97, 136.92], ['スキージャム勝山', '福井県', '福井県勝山市', 36.05, 136.60],
  ['箱館山スキー場', '滋賀県', '滋賀県高島市今津町', 35.43, 136.00], ['ハチ北高原スキー場', '兵庫県', '兵庫県美方郡香美町', 35.40, 134.53],
  ['大山スキー場', '鳥取県', '鳥取県西伯郡大山町', 35.37, 133.55]];
const REGIONS = [['全国', null], ['北海道', [139.3, 41.3, 146, 45.6]], ['東北', [139, 37, 142.3, 41.6]], ['関東・甲信越', [136.8, 34.9, 141, 38.6]], ['中部・関西', [134, 33.6, 138.6, 37.6]], ['中国・四国・九州', [129.4, 30.9, 134.8, 36]]];

// ---------- 状態 ----------
let sb = null, uid = null, myLoginId = '';
let profiles = {}, posts = [], likes = new Map(), follows = [], loaded = false;
let feedMode = 'all', region = 0, mapSel = null;
let G = null, vb = [0, 0, 1019, 939];
const me = () => profiles[uid] || null;
const isOwner = () => !!(me() && me().is_owner);
const likesOf = id => likes.get(id) || new Set();
const following = (a, b) => follows.some(f => f.follower === a && f.followee === b);

// ---------- 写真（非公開の置き場所から、期限つきURLで読む） ----------
const urls = {}, inflight = new Set(), failed = new Set(), wanted = new Set(); let wantT = null;
const fresh = c => c && (c.local || Date.now() - c.t < 50 * 60e3);
function urlOf(p) {
  if (fresh(urls[p])) return urls[p].u;
  if (okPath(p) && !inflight.has(p) && !failed.has(p)) { wanted.add(p); clearTimeout(wantT); wantT = setTimeout(flushWant, 30); }
  return null;
}
async function flushWant() {
  const miss = [...wanted].filter(p => !fresh(urls[p])); wanted.clear(); if (!miss.length || !sb) return;
  miss.forEach(p => inflight.add(p));
  try {
    const { data, error } = await sb.storage.from('photos').createSignedUrls(miss, 3600); if (error) throw error;
    for (const d of data || []) { if (d.signedUrl && !d.error) urls[d.path] = { u: d.signedUrl, t: Date.now() }; else if (d.path) failed.add(d.path); }
  } catch { miss.forEach(p => failed.add(p)); } finally { miss.forEach(p => inflight.delete(p)); }
  refreshImages();
}
// 画像が届いたら、その <img> だけ差し替える（画面全体は描き直さない）
function refreshImages() { for (const el of $$('img[data-p]')) { const u = fresh(urls[el.dataset.p]) && urls[el.dataset.p].u; if (u && el.getAttribute('src') !== u) el.src = u; } }
const img = (p, alt = '') => { const u = urlOf(p); return `<img data-p="${esc(p)}" ${u ? `src="${esc(u)}"` : ''} alt="${esc(alt)}" loading="lazy">`; };

async function shrink(file, edge, square) {
  const bm = await createImageBitmap(file);
  const c = document.createElement('canvas'); const x = c.getContext('2d');
  if (square) { const m = Math.min(bm.width, bm.height); c.width = c.height = edge; x.drawImage(bm, (bm.width - m) / 2, (bm.height - m) / 2, m, m, 0, 0, edge, edge); }
  else { const s = Math.min(1, edge / Math.max(bm.width, bm.height)); c.width = Math.round(bm.width * s); c.height = Math.round(bm.height * s); x.drawImage(bm, 0, 0, c.width, c.height); }
  bm.close && bm.close();
  // JPEG にし直すので、撮影場所などの情報（EXIF）は残らない。大きすぎたら画質を下げる
  for (const q of [0.82, 0.72, 0.62, 0.5, 0.4]) {
    const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q));
    if (b && b.size <= PHOTO_BYTES) return b;
  }
  throw new Error('too big');
}
async function upload(blob, prefix) {
  const path = `${uid}/${prefix}-${rid()}.jpg`;
  const { error } = await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  urls[path] = { u: URL.createObjectURL(blob), local: true };
  return path;
}
const removeFiles = ps => { const a = ps.filter(okPath); if (a.length && sb) return sb.storage.from('photos').remove(a).catch(() => {}); };

// ---------- 人の表示 ----------
const colOf = id => COLORS[profiles[id] && Number.isInteger(profiles[id].color) ? profiles[id].color : 7] || COLORS[7];
const nameOf = id => (profiles[id] && profiles[id].nick) || '退会したメンバー';
function face(id, size = '') {
  const p = profiles[id]; const a = p && okPath(p.avatar) ? p.avatar : null;
  return `<span class="av ${size}" style="--c:${colOf(id)}">${a ? img(a, '') : esc([...nameOf(id)][0] || '?')}</span>`;
}
const ownerTag = id => profiles[id] && profiles[id].is_owner ? '<span class="owner">オーナー</span>' : '';
const userLink = id => `#/u/${esc(id)}`;
// 右上の「自分」ボタン：アイコン画像があれば画像、なければ名前の1文字目
function drawMe() {
  const b = $('#meBtn'); const p = me();
  b.hidden = !p || !$('#vAuth').hidden;
  if (!p) { b.innerHTML = ''; b.dataset.key = ''; return; }
  const key = (p.avatar || '') + '|' + p.nick + '|' + p.color;
  if (b.dataset.key !== key) { b.dataset.key = key; b.innerHTML = face(uid); b.setAttribute('aria-label', `自分のページ（${p.nick}）`); }
}

// ---------- 画面の切り替え（URL の # の後ろで決める） ----------
const VIEWS = ['vAuth', 'vHome', 'vMap', 'vNew', 'vPost', 'vUser', 'vSet'];
function show(v) {
  for (const x of VIEWS) $('#' + x).hidden = x !== v;
  const inApp = v !== 'vAuth';
  $('#tabbar').hidden = !inApp; document.body.classList.toggle('out', !inApp); drawMe();
}
function setTab(t) { for (const a of [...$$('#tabbar a'), $('#meBtn')]) { if (a.dataset.tab === t) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); } }
let lastRoute = '';
function route() {
  if (!uid || !me()) return;
  const h = location.hash.replace(/^#\/?/, ''); const [name, arg] = h.split('/');
  const changed = h !== lastRoute; lastRoute = h;
  $('#backBtn').hidden = !['p', 'u', 'edit', 'settings'].includes(name) || (name === 'u' && arg === uid);
  if (name === 'map') { show('vMap'); setTab('map'); renderMap(); }
  else if (name === 'new') { show('vNew'); setTab('new'); if (changed) openForm(null); }
  else if (name === 'edit') { const p = posts.find(x => x.id === arg); if (!p || p.author !== uid) { location.hash = '#/'; return; } show('vNew'); setTab(''); if (changed) openForm(p); }
  else if (name === 'p') { show('vPost'); setTab(''); renderPost(arg); }
  else if (name === 'u' || name === 'me') { const id = name === 'me' ? uid : arg; show('vUser'); setTab(id === uid ? 'me' : ''); renderUser(id); }
  else if (name === 'settings') { show('vSet'); setTab('me'); if (changed) fillSettings(); }
  else { show('vHome'); setTab('home'); renderHome(); }
  if (changed) window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
$('#backBtn').onclick = () => { if (history.length > 1) history.back(); else location.hash = '#/'; };
function rerender() { if (!uid || !me()) return; const h = location.hash.replace(/^#\/?/, '').split('/')[0]; if (['new', 'edit', 'settings'].includes(h)) { if (h === 'settings') renderMembers(); return; } route(); }

// ---------- 投稿カード ----------
const visible = () => posts;
function likeBtn(p) {
  const s = likesOf(p.id); const on = s.has(uid);
  return `<button type="button" class="like" data-like="${esc(p.id)}" aria-pressed="${on}" aria-label="いいね${on ? 'を取り消す' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>${s.size || ''}</button>`;
}
function gallery(ps, full) {
  if (!ps.length) return '';
  return `<div class="gal${full ? ' full' : ''}">${ps.map((p, i) => `<figure>${img(p, '写真 ' + (i + 1))}${ps.length > 1 ? `<figcaption>${i + 1}/${ps.length}</figcaption>` : ''}</figure>`).join('')}</div>`;
}
function card(p) {
  return `<article class="post">
<div class="hd"><a href="${userLink(p.author)}" style="display:flex;align-items:center;gap:10px">${face(p.author, 's')}${esc(nameOf(p.author))}${ownerTag(p.author)}</a><time datetime="${esc(p.created_at)}">${ago(p.created_at)}</time></div>
<a class="open" href="#/p/${esc(p.id)}"><h3>${esc(p.resort)}</h3>
<span class="meta">${stars(p.rating)}${p.pref ? `<span>${esc(p.pref)}</span>` : ''}${p.visited ? `<span>${fmtDate(p.visited)}</span>` : ''}</span>
${p.body ? `<p class="txt">${esc(p.body)}</p>` : ''}</a>
${gallery(p.photos)}
<div class="ft">${likeBtn(p)}${p.lunch ? `<span class="cnt">🍽 ${esc(p.lunch)}</span>` : ''}</div>
</article>`;
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-like]'); if (!b) return;
  e.preventDefault(); toggleLike(b.dataset.like);
});
async function toggleLike(pid) {
  const s = new Set(likesOf(pid)); const on = s.has(uid);
  on ? s.delete(uid) : s.add(uid); likes.set(pid, s); updateLikeButtons(pid);
  const r = on ? await sb.from('likes').delete().eq('post_id', pid).eq('user_id', uid)
               : await sb.from('likes').insert({ post_id: pid });
  if (r.error && !/duplicate|23505/.test(r.error.code + r.error.message)) {
    const t = new Set(likesOf(pid)); on ? t.add(uid) : t.delete(uid); likes.set(pid, t); updateLikeButtons(pid);
    toast('いいねできませんでした。通信状態を確かめてください。');
  }
}
function updateLikeButtons(pid) {
  const p = posts.find(x => x.id === pid); if (!p) return;
  for (const el of $$(`[data-like="${CSS.escape(pid)}"]`)) el.outerHTML = likeBtn(p);
  if (!$('#vPost').hidden) renderLikers(p);
}

// ---------- ホーム ----------
function renderHome() {
  const list = feedMode === 'fol' ? visible().filter(p => p.author === uid || following(uid, p.author)) : visible();
  let html;
  if (!loaded) html = '';
  else if (!posts.length) html = `<div class="empty"><strong>まだ投稿がありません</strong><br>下の「投稿」から、最初の1件をどうぞ。</div>`;
  else if (!list.length) html = `<div class="empty">フォロー中の人の投稿はまだありません。<br><a href="#/me">メンバーを探して</a>フォローしてみよう。</div>`;
  else html = list.slice(0, 200).map(card).join('');
  $('#feed').innerHTML = html;
}
for (const [id, m] of [['#fAll', 'all'], ['#fFol', 'fol']]) $(id).onclick = () => { feedMode = m; $('#fAll').setAttribute('aria-pressed', m === 'all'); $('#fFol').setAttribute('aria-pressed', m === 'fol'); renderHome(); };

// ---------- 地図 ----------
const xy = (lat, lng) => [(lng - G.LON0) * G.K * G.C, (G.LAT1 - lat) * G.K];
const ll = (x, y) => [G.LAT1 - y / G.K, G.LON0 + x / (G.K * G.C)];
const prefByName = n => G && G.p.find(p => p.n === n);
const hasLL = p => Number.isFinite(p.lat) && Number.isFinite(p.lng);
const resortKey = p => p.resort.replace(/\s+/g, '').toLowerCase();
function bboxVB(b) { if (!b) return [0, 0, G.W, G.H]; const [a, c] = [xy(b[3], b[0]), xy(b[1], b[2])]; const pd = 14; return [a[0] - pd, a[1] - pd, c[0] - a[0] + 2 * pd, c[1] - a[1] + 2 * pd]; }
function animVB(svg, to) {
  const from = vb.slice(); const D = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 380; const t0 = performance.now();
  const step = t => { const k = D ? Math.min(1, (t - t0) / D) : 1; const e = 1 - (1 - k) ** 3; vb = from.map((v, i) => v + (to[i] - v) * e); svg.setAttribute('viewBox', vb.join(' ')); drawPins(); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function buildMap() {
  const svg = $('#jp'); vb = [0, 0, G.W, G.H]; svg.setAttribute('viewBox', vb.join(' '));
  svg.innerHTML = `<g id="prefs">${G.p.map(p => `<path class="pref" data-n="${esc(p.n)}" d="${p.d}"><title>${esc(p.n)}</title></path>`).join('')}</g><g id="pins"></g>`;
  const pick = pickPin;
  svg.addEventListener('click', e => { const g = e.target.closest('.pin'); if (g) pick(g); });
  svg.addEventListener('keydown', e => { const g = e.target.closest('.pin'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(g); } });
  $('#chips').innerHTML = REGIONS.map((r, i) => `<button type="button" class="chip" data-r="${i}" aria-pressed="${i === 0}">${r[0]}</button>`).join('');
  $('#chips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; region = +b.dataset.r; for (const c of $('#chips').children) c.setAttribute('aria-pressed', c === b); animVB(svg, bboxVB(REGIONS[region][1])); });
  new ResizeObserver(() => drawPins()).observe($('#fig'));
  const pf = $('#fPref'); for (const p of G.p) pf.insertAdjacentHTML('beforeend', `<option>${esc(p.n)}</option>`);
}
// スキー場ごとにまとめる。細かい位置がない投稿は、都道府県の真ん中に置く
function resortGroups() {
  const m = new Map();
  for (const p of posts) {
    const k = resortKey(p); if (!m.has(k)) m.set(k, { k, name: p.resort, lat: null, lng: null, approx: false, posts: [] });
    const g = m.get(k); g.posts.push(p); if (g.lat == null && hasLL(p)) { g.lat = p.lat; g.lng = p.lng; }
  }
  for (const g of m.values()) if (g.lat == null) {
    const pr = g.posts.map(p => prefByName(p.pref)).find(Boolean);
    if (pr) { const [a, b] = ll(pr.c[0], pr.c[1]); g.lat = a; g.lng = b; g.approx = true; }
  }
  return [...m.values()].filter(g => g.lat != null);
}
const selKeys = () => new Set((mapSel || '').split('\n').filter(Boolean));
// 画面の上で近すぎるピンは1本にまとめ、数字（何か所あるか）を出す
function pinClusters() {
  const el = $('#jp'); const s = Math.max(vb[2] / (el.clientWidth || 600), vb[3] / (el.clientHeight || 560));
  const th = 30 * s; const cs = [];
  for (const g of resortGroups().map(g => { const [x, y] = xy(g.lat, g.lng); return { ...g, x, y }; }).sort((a, b) => a.y - b.y)) {
    const c = cs.find(c => Math.hypot(c.x - g.x, c.y - g.y) < th);
    if (c) c.gs.push(g); else cs.push({ x: g.x, y: g.y, gs: [g] });
  }
  return { cs, s };
}
const PIN = '<path d="M0 0C-5-8-9-12-9-18a9 9 0 1 1 18 0c0 6-4 10-9 18z"/>';
function drawPins() {
  if (!G || !$('#pins') || $('#vMap').hidden) return;
  const { cs, s } = pinClusters(); const sel = selKeys(); const ps = (s * 1.35).toFixed(3);
  const on = c => c.gs.some(g => sel.has(g.k));
  cs.sort((a, b) => on(a) - on(b));
  $('#pins').innerHTML = cs.map(c => {
    const ks = c.gs.map(g => g.k).join('\n'); const n = c.gs.reduce((t, g) => t + g.posts.length, 0);
    const tr = `transform="translate(${c.x.toFixed(1)} ${c.y.toFixed(1)}) scale(${ps})"`;
    if (c.gs.length === 1) { const g = c.gs[0];
      return `<g class="pin${on(c) ? ' on' : ''}" data-ks="${esc(ks)}" tabindex="0" role="button" aria-label="${esc(g.name)}（${n}件）" ${tr}>${PIN}<circle cy="-18" r="3.6"/>${c.x > vb[0] + vb[2] * 0.6 ? `<text class="lb" x="-11" y="-14" text-anchor="end">` : `<text class="lb" x="11" y="-14">`}${esc(g.name)}</text></g>`; }
    return `<g class="pin multi${on(c) ? ' on' : ''}" data-ks="${esc(ks)}" tabindex="0" role="button" aria-label="${esc(c.gs.map(g => g.name).join('、'))}（${c.gs.length}か所）" ${tr}>${PIN}<circle cy="-18" r="6.8"/><text class="n" y="-14.4" text-anchor="middle">${c.gs.length}</text></g>`;
  }).join('');
  const vp = new Set(posts.map(p => p.pref).filter(Boolean));
  for (const p of $$('#prefs .pref')) p.classList.toggle('v', vp.has(p.dataset.n));
}
// ピンを押したとき：まとまったピンは拡大して分ける。同じ場所に重なっているときは、まとめて投稿を出す
function pickPin(el) {
  const ks = el.dataset.ks.split('\n');
  if (ks.length > 1) {
    const pts = resortGroups().filter(g => ks.includes(g.k)).map(g => xy(g.lat, g.lng));
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const spread = Math.max(x1 - x0, y1 - y0);
    if (spread > 1.5 && vb[2] > 90) {
      const w = Math.max(spread * 2.6, 70), h = w * G.H / G.W;
      animVB($('#jp'), [(x0 + x1) / 2 - w / 2, (y0 + y1) / 2 - h / 2, w, h]); return;
    }
  }
  mapSel = ks.join('\n'); renderMap(); $('#mapTitle').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function renderMap() {
  const gs = resortGroups();
  $('#sN').textContent = new Set(posts.map(resortKey)).size; $('#sP').textContent = new Set(posts.map(p => p.pref).filter(Boolean)).size; $('#sM').textContent = posts.length;
  drawPins();
  const sel = selKeys(); const chosen = gs.filter(g => sel.has(g.k));
  const ps = chosen.flatMap(g => g.posts).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  $('#mapTitle').textContent = chosen.length ? `${chosen.map(g => g.name).join('・')}（${ps.length}件）` : 'ピンを押すと、そのスキー場の投稿が出ます';
  $('#mapFeed').innerHTML = ps.map(card).join('');
  const nPos = posts.filter(p => !hasLL(p) && !prefByName(p.pref)).length;
  $('#mapNote').hidden = !nPos;
  $('#mapNote').textContent = nPos ? `場所が決まっていない投稿が${nPos}件あります（地図には出ません）。投稿の「編集する」から都道府県を選ぶと出ます。` : '';
}

// ---------- 投稿の詳細 ----------
function renderLikers(p) {
  const el = $('#likers'); if (!el) return;
  const ids = [...likesOf(p.id)];
  el.innerHTML = ids.length ? ids.map(id => `<a href="${userLink(id)}">${face(id, 's')}${esc(nameOf(id))}</a>`).join('') : '<span class="help">まだいません</span>';
}
function renderPost(id) {
  const p = posts.find(x => x.id === id);
  if (!p) { $('#vPost').innerHTML = loaded ? '<div class="empty">この投稿は見つかりません。消された可能性があります。</div>' : ''; return; }
  const mine = p.author === uid;
  $('#vPost').innerHTML = `<article class="post">
<div class="hd"><a href="${userLink(p.author)}" style="display:flex;align-items:center;gap:10px">${face(p.author, 's')}${esc(nameOf(p.author))}${ownerTag(p.author)}</a><time datetime="${esc(p.created_at)}">${ago(p.created_at)}</time></div>
${gallery(p.photos, true)}
<div class="pad"><h2 style="font-size:22px">${esc(p.resort)}</h2>
<div class="meta">${stars(p.rating)}</div>
<dl class="info">
${p.pref || p.address ? `<dt>場所</dt><dd>${esc(p.address || p.pref)}</dd>` : ''}
${p.visited ? `<dt>行った日</dt><dd>${fmtDate(p.visited)}</dd>` : ''}
${Number.isFinite(p.price) ? `<dt>リフト券</dt><dd>${yen(p.price)}</dd>` : ''}
${p.lunch ? `<dt>お昼</dt><dd>🍽 ${esc(p.lunch)}</dd>` : ''}
</dl>
${p.body ? `<p class="body">${esc(p.body)}</p>` : ''}
<div class="lbl" style="margin-top:14px">いいねした人</div><div class="likers" id="likers"></div>
${mine || isOwner() ? `<div class="acts">${mine ? `<a class="btn" href="#/edit/${esc(p.id)}">編集する</a>` : ''}<button class="btn danger" type="button" id="delPost">削除する</button></div><p class="err" id="delErr" role="alert"></p>` : ''}
</div>
<div class="ft">${likeBtn(p)}</div>
</article>`;
  renderLikers(p);
  const d = $('#delPost');
  if (d) d.onclick = async () => {
    if (!confirm(`「${p.resort}」の投稿を削除します。写真も消えます。よろしいですか？`)) return;
    d.disabled = true;
    const { data, error } = await sb.from('posts').delete().eq('id', p.id).select('id');
    if (error || !data || !data.length) { $('#delErr').textContent = '削除できませんでした。'; d.disabled = false; return; }
    await removeFiles(p.photos); posts = posts.filter(x => x.id !== p.id); toast('削除しました'); location.hash = '#/';
  };
}

// ---------- 人のページ ----------
function renderUser(id) {
  const p = profiles[id];
  if (!p) { $('#vUser').innerHTML = loaded ? '<div class="empty">このメンバーは見つかりません。</div>' : ''; return; }
  const mine = posts.filter(x => x.author === id);
  const fing = follows.filter(f => f.follower === id).map(f => f.followee).filter(x => profiles[x]);
  const fers = follows.filter(f => f.followee === id).map(f => f.follower).filter(x => profiles[x]);
  const self = id === uid; const fol = following(uid, id);
  const others = Object.keys(profiles).filter(x => x !== uid).sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'ja'));
  $('#vUser').innerHTML = `<div class="card pad">
<div class="prof">${face(id, 'l')}<div><h2>${esc(p.nick)}${ownerTag(id)}</h2>${p.bio ? `<p class="bio">${esc(p.bio)}</p>` : ''}</div></div>
<div class="nums"><div><b>${mine.length}</b>投稿</div><div><b>${fing.length}</b>フォロー</div><div><b>${fers.length}</b>フォロワー</div></div>
${self ? `<a class="btn wide" href="#/settings">プロフィール・設定</a>` : `<button type="button" class="btn wide ${fol ? '' : 'blue'}" id="folBtn" aria-pressed="${fol}">${fol ? 'フォロー中（押すと解除）' : 'フォローする'}</button>`}
</div>
${self ? `<h2 style="font-size:17px;margin:18px 4px 8px">メンバー（${others.length}人）</h2>
${others.length ? `<ul class="people">${others.map(x => `<li><a href="${userLink(x)}">${face(x, 's')}<span>${esc(nameOf(x))}${ownerTag(x)}</span></a>${following(uid, x) ? '<span class="help">フォロー中</span>' : ''}</li>`).join('')}</ul>` : '<div class="empty">まだ他のメンバーはいません。招待コードを教えて、友だちを誘おう。</div>'}` : ''}
<h2 style="font-size:17px;margin:18px 4px 8px">${self ? '自分の投稿' : esc(p.nick) + ' さんの投稿'}</h2>
<div class="feed">${mine.length ? mine.map(card).join('') : '<div class="empty">まだ投稿がありません。</div>'}</div>`;
  const b = $('#folBtn');
  if (b) b.onclick = async () => {
    b.disabled = true;
    const r = fol ? await sb.from('follows').delete().eq('follower', uid).eq('followee', id) : await sb.from('follows').insert({ followee: id });
    if (r.error && !/duplicate|23505/.test(r.error.code + r.error.message)) toast('うまくいきませんでした。通信状態を確かめてください。');
    else { follows = fol ? follows.filter(f => !(f.follower === uid && f.followee === id)) : [...follows, { follower: uid, followee: id }]; }
    renderUser(id);
  };
}

// ---------- 投稿フォーム ----------
let editing = null, fRating = 0, fLat = null, fLng = null, fPhotos = [], newUp = [], saving = false, mvb = null;
// fPhotos: { path } 保存済み / { blob, url } これから保存
function openForm(p) {
  editing = p; $('#pfTitle').textContent = p ? '投稿を編集する' : '投稿する'; $('#fSave').textContent = p ? '保存する' : '投稿する';
  $('#fName').value = p ? p.resort : ''; $('#fPref').value = p ? p.pref : ''; $('#fDate').value = p ? (p.visited || '') : '';
  $('#fAddr').value = p ? p.address : ''; $('#fPrice').value = p && Number.isFinite(p.price) ? p.price : '';
  $('#fLunch').value = p ? p.lunch : ''; $('#fBody').value = p ? p.body : ''; $('#fErr').textContent = ''; $('#sugg').innerHTML = '';
  fRating = p ? p.rating : 0; fLat = p ? p.lat : null; fLng = p ? p.lng : null; mvb = null;
  for (const x of fPhotos) if (x.url) URL.revokeObjectURL(x.url);
  fPhotos = p ? p.photos.map(path => ({ path })) : [];
  drawRate(); drawThumbs(); miniDraw();
}
function drawRate() {
  $('#rate').innerHTML = [1, 2, 3, 4, 5].map(v => `<button type="button" role="radio" aria-checked="${v === fRating}" aria-label="${v}つ星" data-v="${v}" class="${v <= fRating ? 'on' : ''}">★</button>`).join('');
}
$('#rate').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; const v = +b.dataset.v; fRating = fRating === v ? 0 : v; drawRate(); });
function drawThumbs() {
  $('#thumbs').innerHTML = fPhotos.map((x, i) => `<div>${x.url ? `<img src="${esc(x.url)}" alt="">` : img(x.path, '')}<button type="button" data-rm="${i}" aria-label="この写真を外す">×</button></div>`).join('');
  $('#phBtn').hidden = fPhotos.length >= MAX_PHOTOS;
}
$('#thumbs').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; const [x] = fPhotos.splice(+b.dataset.rm, 1); if (x && x.url) URL.revokeObjectURL(x.url); drawThumbs(); });
$('#fPh').addEventListener('change', async e => {
  const files = [...e.target.files]; e.target.value = ''; $('#fErr').textContent = '';
  const room = MAX_PHOTOS - fPhotos.length;
  if (files.length > room) $('#fErr').textContent = `写真は ${MAX_PHOTOS} 枚までです。最初の ${room} 枚だけ使います。`;
  for (const f of files.slice(0, room)) {
    try { const blob = await shrink(f, PHOTO_EDGE); fPhotos.push({ blob, url: URL.createObjectURL(blob) }); }
    catch { $('#fErr').textContent = '読み込めない写真がありました（対応していない形式かもしれません）。'; }
  }
  drawThumbs();
});
$('#fName').addEventListener('input', () => {
  const q = $('#fName').value.trim(); if (q.length < 1) { $('#sugg').innerHTML = ''; return; }
  const hits = KNOWN.filter(k => k[0].includes(q) || q.includes(k[0].replace(/スキー場|リゾート/g, ''))).slice(0, 4);
  $('#sugg').innerHTML = hits.map((k, i) => `<button type="button" class="chip" data-k="${KNOWN.indexOf(k)}">${esc(k[0])}</button>`).join('');
});
$('#sugg').addEventListener('click', e => {
  const b = e.target.closest('[data-k]'); if (!b) return; const k = KNOWN[+b.dataset.k];
  $('#fName').value = k[0]; $('#fPref').value = k[1]; if (!$('#fAddr').value) $('#fAddr').value = k[2];
  fLat = k[3]; fLng = k[4]; mvb = null; $('#sugg').innerHTML = ''; miniDraw();
});
$('#fPref').addEventListener('change', () => {
  const p = prefByName($('#fPref').value); if (!p) return;
  const [a, b] = ll(p.c[0], p.c[1]); fLat = +a.toFixed(4); fLng = +b.toFixed(4); mvb = null; miniDraw();
});
$('#fAddr').addEventListener('change', () => {
  if ($('#fPref').value || !G) return; const a = $('#fAddr').value;
  const p = G.p.find(x => a.startsWith(x.n)) || G.p.find(x => { const s = x.n.replace(/[都府県]$/, ''); return s.length >= 2 && a.startsWith(s); });
  if (p) { $('#fPref').value = p.n; $('#fPref').dispatchEvent(new Event('change')); }
});
function miniDraw() {
  const m = $('#mini'); if (!G) { m.innerHTML = ''; return; }
  if (!mvb) { if (fLat != null) { const [x, y] = xy(fLat, fLng); mvb = [x - 110, y - 82, 220, 165]; } else mvb = [0, 0, G.W, G.W * 3 / 4]; }
  const pf = $('#fPref').value;
  const pin = fLat != null ? (() => { const [x, y] = xy(fLat, fLng); const s = mvb[2] / 300; return `<g class="pin on" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(3)})"><path d="M0 0C-5-8-9-12-9-18a9 9 0 1 1 18 0c0 6-4 10-9 18z"/><circle cy="-18" r="3.6"/></g>`; })() : '';
  m.innerHTML = `<svg viewBox="${mvb.join(' ')}" preserveAspectRatio="xMidYMid meet" aria-label="位置を決める地図。押した場所にピンが立ちます">${G.p.map(p => `<path class="pref${p.n === pf ? ' v' : ''}" d="${p.d}"/>`).join('')}${pin}</svg>`;
  $('#llTxt').textContent = fLat != null ? '地図を押すと、ピンの位置を細かく直せます。' : '都道府県を選ぶか、地図を押すと位置が決まります。';
}
$('#mini').addEventListener('click', e => {
  const svg = $('#mini svg'); if (!svg) return; const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const q = pt.matrixTransform(svg.getScreenCTM().inverse()); const [a, b] = ll(q.x, q.y);
  if (a < 24 || a > 46 || b < 122 || b > 154) return;
  fLat = +a.toFixed(4); fLng = +b.toFixed(4);
  if (mvb[2] > 400) { const [x, y] = xy(fLat, fLng); mvb = [x - 110, y - 82, 220, 165]; }
  miniDraw();
});
$('#fCancel').onclick = () => { if (editing) location.hash = '#/p/' + editing.id; else location.hash = '#/'; };
$('#postF').addEventListener('submit', async e => {
  e.preventDefault(); if (saving) return;
  const err = $('#fErr'); err.textContent = '';
  const resort = $('#fName').value.trim();
  if (!resort) { err.textContent = 'スキー場の名前を入れてください。'; $('#fName').focus(); return; }
  const priceS = $('#fPrice').value.trim(); const price = priceS === '' ? null : Math.round(Number(priceS));
  if (priceS !== '' && !(price >= 0 && price <= 1000000)) { err.textContent = 'リフト券の値段は 0〜1,000,000 円で入れてください。'; return; }
  saving = true; $('#fSave').disabled = true; newUp = [];
  try {
    const paths = [];
    for (const x of fPhotos) { if (x.path) paths.push(x.path); else { const p = await upload(x.blob, 'ph'); newUp.push(p); paths.push(p); } }
    const row = { resort, pref: $('#fPref').value, address: $('#fAddr').value.trim(), visited: $('#fDate').value || null,
      rating: fRating || null, price, lunch: $('#fLunch').value.trim(), body: $('#fBody').value.trim(), photos: paths, lat: fLat, lng: fLng };
    const q = editing ? sb.from('posts').update(row).eq('id', editing.id) : sb.from('posts').insert(row);
    const { data, error } = await q.select('id'); if (error) throw error; if (!data || !data.length) throw new Error('denied');
    if (editing) await removeFiles(editing.photos.filter(p => !paths.includes(p)));
    newUp = []; const id = data[0].id; fPhotos = []; editing = null;
    await loadAll(); toast('保存しました'); location.hash = '#/p/' + id;
  } catch (x) {
    await removeFiles(newUp); newUp = [];
    const m = String(x && x.message || '');
    err.textContent = /denied/.test(m) ? '編集できるのは、投稿した本人だけです。'
      : /quota|row-level|violates/i.test(m) ? '保存できませんでした。写真の枚数の上限に達したかもしれません。オーナーに相談してください。'
      : /exceeded|too large|maximum/i.test(m) ? '写真が大きすぎます。別の写真でお試しください。'
      : '保存できませんでした。通信状態を確かめて、もう一度お試しください。';
  } finally { saving = false; $('#fSave').disabled = false; }
});

// ---------- 設定 ----------
let avNew = null, avDrop = false, pColor = 7;
function fillSettings() {
  const p = me(); if (!p) return;
  $('#pNick').value = p.nick; $('#pBio').value = p.bio || ''; pColor = p.color; avNew = null; avDrop = false;
  $('#pErr').textContent = $('#nErr').textContent = $('#oErr').textContent = $('#leaveErr').textContent = '';
  $('#pColor').innerHTML = COLORS.map((c, i) => `<label><input type="radio" name="pc" value="${i}" ${i === pColor ? 'checked' : ''} aria-label="色 ${i + 1}"><span style="background:${c}"></span></label>`).join('');
  drawAvPrev();
  $('#myId').textContent = myLoginId ? `ログインID：${myLoginId}` : '';
  $('#ownerBox').hidden = !isOwner();
  if (isOwner()) { $('#oCode').value = ''; sb.rpc('get_invite_code').then(r => { if (!r.error) $('#oCode').value = r.data || ''; }); renderMembers(); }
}
function drawAvPrev() {
  const p = me(); const show = avNew ? `<img src="${esc(avNew.url)}" alt="">` : (!avDrop && okPath(p.avatar) ? img(p.avatar, '') : esc([...($('#pNick').value || p.nick)][0] || '?'));
  $('#avPrev').innerHTML = `<span class="av l" style="--c:${COLORS[pColor]}">${show}</span>`;
}
$('#pColor').addEventListener('change', e => { pColor = +e.target.value; drawAvPrev(); });
$('#avFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const blob = await shrink(f, 256, true); if (avNew) URL.revokeObjectURL(avNew.url); avNew = { blob, url: URL.createObjectURL(blob) }; avDrop = false; drawAvPrev(); }
  catch { $('#pErr').textContent = 'この画像は読み込めませんでした。'; }
});
$('#avDel').onclick = () => { avNew = null; avDrop = true; drawAvPrev(); };
$('#profF').addEventListener('submit', async e => {
  e.preventDefault(); const nick = $('#pNick').value.trim(); const err = $('#pErr'); err.textContent = '';
  if (!nick) { err.textContent = 'ニックネームを入れてください。'; return; }
  $('#pSave').disabled = true; const old = me().avatar; let up = null;
  try {
    const row = { nick, bio: $('#pBio').value.trim(), color: pColor };
    if (avNew) { up = await upload(avNew.blob, 'av'); row.avatar = up; } else if (avDrop) row.avatar = null;
    const { data, error } = await sb.from('profiles').update(row).eq('id', uid).select('id'); if (error || !data.length) throw error || new Error('denied');
    if ((avNew || avDrop) && okPath(old)) await removeFiles([old]);
    avNew = null; avDrop = false; await loadAll(); toast('保存しました'); fillSettings();
  } catch { if (up) await removeFiles([up]); err.textContent = '保存できませんでした。もう一度お試しください。'; }
  finally { $('#pSave').disabled = false; }
});
$('#pwF').addEventListener('submit', async e => {
  e.preventDefault(); const pw = $('#nPw').value, err = $('#nErr'); err.textContent = '';
  if (pw.length < 8) { err.textContent = 'パスワードは 8 文字以上にしてください。'; return; }
  if (pw !== $('#nPw2').value) { err.textContent = '確認用のパスワードが一致しません。'; return; }
  $('#nBtn').disabled = true;
  const { error } = await sb.auth.updateUser({ password: pw }); $('#nBtn').disabled = false;
  if (error) { err.textContent = authMsg(error); return; }
  $('#nPw').value = $('#nPw2').value = ''; toast('パスワードを変えました');
});
$('#oSave').onclick = async () => {
  const c = $('#oCode').value.trim(); const err = $('#oErr'); err.textContent = '';
  if (c.length < 4) { err.textContent = '招待コードは 4 文字以上にしてください。'; return; }
  const { error } = await sb.rpc('set_invite_code', { p_code: c });
  if (error) err.textContent = '保存できませんでした。'; else toast('招待コードを保存しました');
};
function renderMembers() {
  if (!isOwner()) return;
  const ids = Object.keys(profiles).sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'ja'));
  $('#oMembers').innerHTML = ids.map(id => `<li><a href="${userLink(id)}">${face(id, 's')}<span>${esc(nameOf(id))}${ownerTag(id)}</span></a>${id === uid ? '' : `<button type="button" class="btn ghost danger" data-kick="${esc(id)}">外す</button>`}</li>`).join('');
}
$('#oMembers').addEventListener('click', async e => {
  const b = e.target.closest('[data-kick]'); if (!b) return; const id = b.dataset.kick;
  if (!confirm(`${nameOf(id)} さんをメンバーから外します。その人の投稿・いいね・写真も消えます。よろしいですか？`)) return;
  b.disabled = true;
  const files = await listFolder(id);
  const { data, error } = await sb.from('profiles').delete().eq('id', id).select('id');
  if (error || !data || !data.length) { toast('外せませんでした。'); b.disabled = false; return; }
  await removeFiles(files); await loadAll(); renderMembers(); toast('メンバーから外しました');
});
async function listFolder(id) {
  const out = [];
  for (let off = 0; off < 2000; off += 100) {
    const { data, error } = await sb.storage.from('photos').list(id, { limit: 100, offset: off });
    if (error || !data) break; for (const f of data) if (f.name && f.id !== null) out.push(`${id}/${f.name}`);
    if (data.length < 100) break;
  }
  return out;
}
$('#logout').onclick = () => logout();
$('#leave').onclick = async () => {
  const err = $('#leaveErr'); err.textContent = '';
  if (isOwner() && Object.keys(profiles).length > 1) { err.textContent = 'オーナーは、他のメンバーがいる間は退会できません。'; return; }
  if (!confirm('退会すると、あなたの投稿・写真・いいね・フォローがすべて消え、元に戻せません。本当に退会しますか？')) return;
  $('#leave').disabled = true;
  try {
    const files = await listFolder(uid); if (files.length) { const r = await sb.storage.from('photos').remove(files); if (r.error) throw r.error; }
    const { error } = await sb.rpc('delete_me'); if (error) throw error;
    await logout(); toast('退会しました。ご利用ありがとうございました。');
  } catch { err.textContent = '退会できませんでした。もう一度お試しください。'; }
  finally { $('#leave').disabled = false; }
};

// ---------- 読み込み ----------
const normPost = v => ({ id: String(v.id), author: v.author, resort: String(v.resort || ''), pref: String(v.pref || ''), address: String(v.address || ''),
  lat: typeof v.lat === 'number' ? v.lat : null, lng: typeof v.lng === 'number' ? v.lng : null, visited: typeof v.visited === 'string' ? v.visited : '',
  rating: Number.isInteger(v.rating) && v.rating >= 1 && v.rating <= 5 ? v.rating : 0, price: Number.isInteger(v.price) ? v.price : null,
  lunch: String(v.lunch || ''), body: String(v.body || ''), photos: Array.isArray(v.photos) ? v.photos.filter(okPath).slice(0, MAX_PHOTOS) : [], created_at: v.created_at });
let loading = false, again = false, loadT = null;
async function loadAll() {
  if (loading) { again = true; return; } loading = true;
  try {
    const [pr, po, lk, fo] = await Promise.all([
      sb.from('profiles').select('id,nick,bio,color,avatar,is_owner'),
      sb.from('posts').select('*').order('created_at', { ascending: false }).limit(1000),
      sb.from('likes').select('post_id,user_id'),
      sb.from('follows').select('follower,followee')]);
    const bad = [pr, po, lk, fo].find(r => r.error); if (bad) throw bad.error;
    profiles = Object.fromEntries(pr.data.map(x => [x.id, x]));
    if (!profiles[uid]) { showAuth('join'); return; }
    posts = po.data.map(normPost);
    likes = new Map(); for (const l of lk.data) { if (!likes.has(l.post_id)) likes.set(l.post_id, new Set()); likes.get(l.post_id).add(l.user_id); }
    follows = fo.data; loaded = true; $('#status').textContent = ''; drawMe(); rerender();
  } catch { $('#status').textContent = '読み込めませんでした。通信状態を確かめて、ページを開き直してください。'; loaded = true; }
  finally { loading = false; if (again) { again = false; loadAll(); } }
}
const schedule = () => { clearTimeout(loadT); loadT = setTimeout(loadAll, 400); };
let chan = null;
function subscribe() {
  if (chan) return; chan = sb.channel('gelande');
  for (const t of ['posts', 'likes', 'follows', 'profiles']) chan.on('postgres_changes', { event: '*', schema: 'public', table: t }, schedule);
  chan.subscribe();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && uid && me()) schedule(); });

// ---------- ログイン・登録 ----------
function showAuth(mode) {
  show('vAuth'); $('#backBtn').hidden = true;
  for (const f of ['#loginF', '#regF', '#joinF', '#cfgF']) $(f).hidden = true;
  $('#tabs').hidden = mode === 'join' || mode === 'cfg';
  if (mode === 'cfg') { $('#cfgF').hidden = false; return; }
  if (mode === 'join') { $('#joinF').hidden = false; return; }
  const reg = mode === 'reg'; $('#tLogin').setAttribute('aria-selected', !reg); $('#tReg').setAttribute('aria-selected', reg);
  $(reg ? '#regF' : '#loginF').hidden = false;
}
$('#tLogin').onclick = () => showAuth('login'); $('#tReg').onclick = () => showAuth('reg');
function authMsg(e) {
  const m = String(e && e.message || '');
  if (/Invalid login credentials/i.test(m)) return 'IDかパスワードが違います。';
  if (/already registered|already exists/i.test(m)) return 'このIDはもう使われています。別のIDにしてください。';
  if (/invalid invite code/i.test(m)) return '招待コードが違います。オーナーに確認してください。';
  if (/should be different/i.test(m)) return '今と同じパスワードです。別のものにしてください。';
  if (/Password should be|weak/i.test(m)) return 'パスワードが短すぎるか簡単すぎます。8文字以上で、推測されにくいものにしてください。';
  if (/rate limit|too many/i.test(m)) return '試行回数が多すぎます。しばらく待ってからもう一度どうぞ。';
  if (/Email address .* is invalid|invalid.*email|email_address_invalid/i.test(m)) return 'ID 用の設定（config.js の ID_EMAIL）が Supabase に受け付けられませんでした。オーナーに知らせてください。';
  if (/Signups not allowed/i.test(m)) return 'Supabase で新規登録が止まっています。README の手順 2 を確認してください。';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'サーバーにつながりません。通信状態か config.js の設定を確かめてください。';
  return '処理できませんでした：' + m.slice(0, 120);
}
$('#loginF').addEventListener('submit', async e => {
  e.preventDefault(); const id = $('#lId').value.trim().toLowerCase(), pw = $('#lPw').value, err = $('#lErr'); err.textContent = '';
  if (!ID_RE.test(id)) { err.textContent = 'IDは半角英小文字・数字・_ で 3〜20 文字です。'; return; }
  if (!pw) { err.textContent = 'パスワードを入れてください。'; return; }
  $('#lBtn').disabled = true;
  try { const { error } = await sb.auth.signInWithPassword({ email: toEmail(id), password: pw }); if (error) throw error; $('#lPw').value = ''; await boot(); }
  catch (x) { err.textContent = authMsg(x); } finally { $('#lBtn').disabled = false; }
});
$('#regF').addEventListener('submit', async e => {
  e.preventDefault();
  const id = $('#rId').value.trim().toLowerCase(), pw = $('#rPw').value, nick = $('#rNick').value.trim(), code = $('#rCode').value.trim(), err = $('#rErr'); err.textContent = '';
  if (!ID_RE.test(id)) { err.textContent = 'IDは半角英小文字・数字・_ で 3〜20 文字にしてください。'; $('#rId').focus(); return; }
  if (pw.length < 8) { err.textContent = 'パスワードは 8 文字以上にしてください。'; $('#rPw').focus(); return; }
  if (pw !== $('#rPw2').value) { err.textContent = '確認用のパスワードが一致しません。'; $('#rPw2').focus(); return; }
  if (!nick) { err.textContent = 'ニックネームを入れてください。'; $('#rNick').focus(); return; }
  if (!code) { err.textContent = '招待コードを入れてください。'; $('#rCode').focus(); return; }
  if (!$('#rAgree').checked) { err.textContent = '利用規約とプライバシーポリシーへの同意が必要です。'; return; }
  $('#rBtn').disabled = true;
  try {
    const { data, error } = await sb.auth.signUp({ email: toEmail(id), password: pw }); if (error) throw error;
    if (!data.session) { err.textContent = '登録はできましたが、Supabase の「Confirm email」がオンのためログインできません。README の手順 2 を確認してください。'; return; }
    const j = await sb.rpc('join_group', { p_code: code, p_nick: nick });
    if (j.error) { $('#jNick').value = nick; myLoginId = id; showAuth('join'); $('#jErr').textContent = authMsg(j.error); return; }
    $('#rPw').value = $('#rPw2').value = ''; await boot();
  } catch (x) { err.textContent = authMsg(x); } finally { $('#rBtn').disabled = false; }
});
$('#joinF').addEventListener('submit', async e => {
  e.preventDefault(); const nick = $('#jNick').value.trim(), code = $('#jCode').value.trim(), err = $('#jErr'); err.textContent = '';
  if (!nick || !code) { err.textContent = 'ニックネームと招待コードを入れてください。'; return; }
  $('#jBtn').disabled = true;
  try { const { error } = await sb.rpc('join_group', { p_code: code, p_nick: nick }); if (error) throw error; await boot(); }
  catch (x) { err.textContent = authMsg(x); } finally { $('#jBtn').disabled = false; }
});
$('#jOut').onclick = () => logout();
async function logout() {
  uid = null; try { await sb.auth.signOut(); } catch {}
  profiles = {}; posts = []; likes = new Map(); follows = []; loaded = false; mapSel = null; lastRoute = '';
  if (chan) { sb.removeChannel(chan); chan = null; }
  history.replaceState(null, '', location.pathname); showAuth('login');
}
async function boot() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { showAuth('login'); return; }
  uid = session.user.id; myLoginId = idOfEmail(session.user.email);
  const { data, error } = await sb.from('profiles').select('id').eq('id', uid).maybeSingle();
  if (error && !data) { showAuth('login'); $('#lErr').textContent = authMsg(error); return; }
  if (!data) { showAuth('join'); return; }
  $('#status').textContent = '読み込み中…'; lastRoute = null;
  await loadAll(); subscribe(); if (me()) route();
}

// ---------- 起動 ----------
fetch('japan.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(g => { G = g; buildMap(); if (uid && me()) rerender(); })
  .catch(() => { $('#jp').innerHTML = '<text x="50%" y="50%" text-anchor="middle" fill="currentColor">地図を読み込めませんでした</text>'; });
const KEY = CFG.SUPABASE_KEY || CFG.SUPABASE_ANON_KEY;
if (!CFG.SUPABASE_URL || !KEY || /xxxx|ここに/.test(CFG.SUPABASE_URL + KEY) || !window.supabase) showAuth('cfg');
else {
  sb = window.supabase.createClient(CFG.SUPABASE_URL, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && uid) logout(); });
  boot().catch(() => showAuth('login'));
}
})();
