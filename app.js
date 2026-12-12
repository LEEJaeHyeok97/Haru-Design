/* =====================================================================
   설정: Supabase 프로젝트 값을 넣으면 실제 DB 로 동작합니다.
   비워두면 브라우저에만 저장되는 데모 모드로 동작합니다.
   (Supabase 대시보드 > Project Settings > API)
   anon key 는 공개용 키입니다. 데이터 보호는 Supabase RLS 정책이 담당합니다.
   ===================================================================== */
const CONFIG = {
  SUPABASE_URL: 'https://kqgxhfdwngmxyrkceprm.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtxZ3hoZmR3bmdteHlya2NlcHJtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI3MzA5NTYsImV4cCI6MjEwODMwNjk1Nn0.wcYYm2DjuXVUHm1knGYjZmOjlfMI0obbzx8lxWAZLfA',
  BUCKET: 'designs',
  DEMO_ADMIN_CODE: 'admin',   // 데모 모드 전용 관리자 코드 (Supabase 모드에서는 쓰지 않음)
};
const DEMO = !CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_ANON_KEY;

// 새단장 기간: 이 날짜(KST) 전까지는 안내 화면만 보여준다. 관리자는 주소 끝에 #admin 을 붙여 들어온다.
// 일찍 열려면 빈 문자열로 바꾼다. api/newsletter.js 의 PAUSE_UNTIL 과 맞출 것.
const MAINTENANCE_UNTIL = '';
const MAINTENANCE = !!MAINTENANCE_UNTIL
  && new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10) < MAINTENANCE_UNTIL
  && location.hash !== '#admin';

// 예전 주소(Netlify)로 들어온 사람에게 새 주소를 알린다. Vercel 미리보기와 로컬에서는 띄우지 않는다.
const NEW_SITE = 'https://haru-design-nine.vercel.app';
const MOVED = !/(\.vercel\.app|^localhost|^127\.0\.0\.1)$/.test(location.hostname);

// 상단 공지: 매일 문제 이메일 구독. 닫거나 구독하면 이 브라우저에서는 다시 띄우지 않는다.
const NOTICE_KEY = 'harusolgye-notice-subscribe';

// 문제 메일의 링크(?from=mail&d=날짜&l=archive)로 들어온 방문. boot 에서 한 번 기록하고 주소에서는 지운다.
const MAIL_REF = (() => {
  const q = new URLSearchParams(location.search);
  if (q.get('from') !== 'mail') return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(q.get('d') || '') ? q.get('d') : 'unknown';
  for (const k of ['from', 'd', 'l']) q.delete(k);
  try { history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash); } catch { /* 주소만 그대로 남는다 */ }
  return d + (/archive/.test(location.hash) ? ' archive' : '');
})();
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
// 구독자가 이보다 적으면 숫자를 보여주지 않는다 (적은 숫자는 오히려 망설이게 한다)
const SUB_COUNT_MIN = 10;
// 구독 카드의 "OO에 다니는 분들도" 줄에서 회사 이름을 바꾸는 간격
const SUB_CO_MS = 2800;
let noticeClosed = false;
try { noticeClosed = localStorage.getItem(NOTICE_KEY) === '1'; } catch { /* 저장소를 못 쓰면 매번 보여준다 */ }
// 문제 즐겨찾기: 로그인 없이 이 브라우저에만 남긴다. 최근에 누른 것이 앞.
const BOOKMARK_KEY = 'harusolgye-bookmarks';
let bookmarks = [];
try { bookmarks = JSON.parse(localStorage.getItem(BOOKMARK_KEY) || '[]').map(String); } catch { /* 이번 방문 동안만 기억 */ }
const isBookmarked = (id) => bookmarks.includes(String(id));
function toggleBookmark(id) {
  id = String(id);
  bookmarks = isBookmarked(id) ? bookmarks.filter((x) => x !== id) : [id, ...bookmarks];
  try { localStorage.setItem(BOOKMARK_KEY, JSON.stringify(bookmarks)); } catch { /* 이번 방문 동안만 기억 */ }
  return isBookmarked(id);
}

const TEMPLATE = `## 요구사항 가정\n\n\n## 핵심 구성 요소\n\n\n## 선택한 방식과 이유\n\n\n## 포기한 것\n`;

/* ---------------- small utils ---------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kstDate = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(d);
const addDays = (dateStr, n) => { const d = new Date(dateStr + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dayOfYear = (dateStr) => { const d = new Date(dateStr + 'T00:00:00Z'); const start = Date.UTC(d.getUTCFullYear(), 0, 1); return Math.floor((d - start) / 86400000) + 1; };
const fmtDate = (dateStr) => dateStr.replaceAll('-', '.');
const weekday = (dateStr) => '일월화수목금토'[new Date(dateStr + 'T00:00:00Z').getUTCDay()];
function ago(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return '방금';
  if (s < 3600) return `${Math.floor(s / 60)}분 전`;
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}일 전`;
  return fmtDate(kstDate(new Date(iso)));
}
const initial = (name) => esc((name || '?').trim().slice(0, 1).toUpperCase());
const meaningful = (text) => text.split('\n').filter((l) => !/^#{1,3}\s/.test(l)).join('').trim();

function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast'; el.setAttribute('role', 'status'); el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

// 여러 번 불러도 다음 화면 그릴 때 한 번만 fn 을 부르는 함수를 만든다 (스트리밍 중 다시 그리기용)
function onNextFrame(fn) {
  let queued = false;
  return () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; fn(); }); } };
}

// 스트리밍으로 받은 AI 답을 한 줄(문장)씩 부드럽게 나타나게 한다.
// fader() 가 돌려준 fade(key) 는 그 조각이 처음 보일 때 시각을 기억해, 요소에 붙일 속성을 준다.
// 한꺼번에 여러 줄이 와도 FADE_GAP 씩 늦춰 차례로 나타나고, 다시 그려도 animation-delay 로 이어서 움직인다.
const FADE_MS = 500, FADE_GAP = 220;
function fader() {
  const at = new Map();
  let last = 0;
  return (key) => {
    const now = performance.now();
    if (!at.has(key)) { last = Math.max(now, last + FADE_GAP); at.set(key, last); }
    const delay = Math.round(at.get(key) - now);
    return delay <= -FADE_MS ? '' : ` data-fade style="animation-delay:${delay}ms"`;
  };
}
const noFade = () => '';
// 글을 문장 단위로 자른다. final 이 아니면 아직 끝나지 않은 마지막 문장은 빼고 기다린다.
function textUnits(text, final) {
  const out = [], re = /[.!?…]+["')\]]*\s+|\n+/g;
  let i = 0, m;
  while ((m = re.exec(text))) { out.push(text.slice(i, m.index + m[0].length)); i = m.index + m[0].length; }
  if (final && i < text.length) out.push(text.slice(i));
  return out;
}
const fadeText = (fade, key, text, final) => textUnits(String(text || ''), final).map((u, i) => `<span${fade(key + i)}>${esc(u)}</span>`).join('');

function friendlyError(e) {
  const m = (e && (e.message || e.error_description)) || String(e);
  if (/Invalid login credentials/i.test(m)) return '이메일 또는 비밀번호가 맞지 않아요.';
  if (/already registered|already exists/i.test(m)) return '이미 가입된 이메일이에요. 로그인해 주세요.';
  if (/Password should be at least/i.test(m)) return '비밀번호는 6자 이상이어야 해요.';
  if (/Email not confirmed/i.test(m)) return '관리자 계정의 이메일 인증이 아직 안 됐어요. Supabase 대시보드에서 확인해 주세요.';
  if (/Anonymous sign-ins are disabled/i.test(m)) return '익명 로그인이 꺼져 있어요. Supabase > Authentication 설정에서 Anonymous sign-ins를 켜주세요.';
  if (/rate limit/i.test(m)) return '요청이 너무 많아요. 잠시 뒤 다시 시도해 주세요.';
  if (e && e.code === '23505') return e.message.includes('publish_date') ? '그 날짜에는 이미 문제가 있어요. 다른 날짜를 골라주세요.' : '이미 이 문제에 설계를 올렸어요.';
  if (/row-level security/i.test(m)) return '권한이 없어요. 로그인 상태나 관리자 권한을 확인해 주세요.';
  if (/storage|quota/i.test(m)) return '이미지를 저장하지 못했어요. 더 작은 이미지로 다시 시도해 주세요.';
  return m;
}

// 만들어지는 중인 JSON 글자를 읽을 수 있는 데까지 읽는다 (AI 답을 받는 동안 먼저 보여 주려고).
// 열린 문자열·배열·객체를 닫아 보고, 안 되면 마지막 쉼표나 괄호 뒤까지 잘라 다시 읽는다.
function partialJson(s) {
  const stack = [], cuts = [];
  let inStr = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inStr) { if (ch === '\\') i++; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === '{' || ch === '[') { stack.push(ch === '{' ? '}' : ']'); cuts.push([i + 1, stack.slice()]); }
    else if (ch === '}' || ch === ']') stack.pop();
    else if (ch === ',') cuts.push([i, stack.slice()]);
  }
  const parse = (t, st) => { try { return JSON.parse(t + st.slice().reverse().join('')); } catch { return undefined; } };
  let v;
  // 문자열 안에서 끊겼으면 덜 온 이스케이프를 떼고 닫는다. 끝이 숫자·true 처럼 덜 끝났을 수 있는 값이면 건너뛴다.
  if (inStr) v = parse(s.replace(/\\u[0-9a-fA-F]{0,3}$/, '').replace(/(^|[^\\])((?:\\\\)*)\\$/, '$1$2') + '"', stack);
  else if (/[}\]"]\s*$/.test(s)) v = parse(s, stack);
  for (let k = cuts.length - 1; v === undefined && k >= 0; k--) v = parse(s.slice(0, cuts[k][0]), cuts[k][1]);
  return v === undefined ? null : v;
}

// 서버가 NDJSON 으로 흘려보낸 AI 답을 읽는다: {"d":조각} 을 모아 onPartial 로 넘기고, {"done":결과} 를 돌려준다.
async function readAiStream(r, onPartial, fallback) {
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = '', text = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    const lines = buf.split('\n');
    buf = lines.pop();
    let grew = false;
    for (const line of lines) {
      if (!line.trim()) continue;
      const m = JSON.parse(line);
      if (m.error) throw Object.assign(new Error(m.error), { status: m.status || 500 });
      if (m.done) return m.done;
      if (typeof m.d === 'string') { text += m.d; grew = true; }
    }
    if (grew) { const p = partialJson(text); if (p && typeof p === 'object') onPartial(p); }
  }
  throw Object.assign(new Error(fallback), { status: 502 });
}

/* 이미지: 긴 변 기준으로 줄이고, 작은 PNG(다이어그램)는 원본 유지 */
function loadImage(src) {
  return new Promise((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = rej; img.src = src; });
}
async function prepareImage(file, { max = 1600, forceCompress = false } = {}) {
  if (!file.type.startsWith('image/')) throw new Error('이미지 파일만 올릴 수 있어요.');
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const big = Math.max(img.naturalWidth, img.naturalHeight);
    if (!forceCompress && big <= max && file.size <= 1.5 * 1024 * 1024) return { blob: file, ext: file.type.split('/')[1].replace('jpeg', 'jpg') };
    const scale = Math.min(1, max / big);
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
    return { blob, ext: 'jpg' };
  } finally { URL.revokeObjectURL(url); }
}
const blobToDataURL = (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });

/* =====================================================================
   API: Supabase 구현
   ===================================================================== */
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Supabase 라이브러리를 불러오지 못했어요.')); document.head.appendChild(s); });
}

async function createSupabaseApi(onAuthChange) {
  // index.html 에서 미리 불러오지만, 실패했을 때를 대비해 한 번 더 시도
  if (!window.supabase) await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js');
  const sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
  let session = (await sb.auth.getSession()).data.session;
  sb.auth.onAuthStateChange((_event, s) => {
    const changed = (s?.user?.id || null) !== (session?.user?.id || null);
    session = s;
    if (changed) onAuthChange();
  });
  const uid = () => session?.user?.id || null;
  const isExternal = (path) => /^(data:|https?:)/.test(path || '');
  const publicUrl = (path) => (!path ? null : isExternal(path) ? path : sb.storage.from(CONFIG.BUCKET).getPublicUrl(path).data.publicUrl);
  const must = ({ data, error }) => { if (error) throw error; return data; };
  // AI 평가·대화·해설 (Vercel 서버 함수). 만료된 토큰은 getSession 이 갱신해 준다.
  // onPartial 을 주면 stream 으로 받아, 만들어지는 중인 답을 조각마다 넘겨 준다.
  const aiCall = async (url, payload, onPartial, fallback) => {
    const token = (await sb.auth.getSession()).data.session?.access_token;
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token || ''}` },
      body: JSON.stringify(onPartial ? { ...payload, stream: true } : payload),
    });
    if (r.ok && onPartial && r.body && /ndjson/.test(r.headers.get('content-type') || '')) return readAiStream(r, onPartial, fallback);
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.error || fallback), { status: r.status });
    return data;
  };

  return {
    async me() {
      if (!uid()) return null;
      const p = must(await sb.from('profiles').select('id,nickname').eq('id', uid()).maybeSingle());
      const admin = must(await sb.rpc('is_admin'));
      return { id: uid(), nickname: p?.nickname || session.user.email || '익명', isAdmin: !!admin, isAnonymous: !!session.user.is_anonymous };
    },
    // 일반 사용자: 가입 없이 익명 계정을 만들고 닉네임만 저장
    async ensureUser(nickname) {
      if (!uid()) {
        const data = must(await sb.auth.signInAnonymously({ options: { data: { nickname } } }));
        session = data.session;
      }
    },
    async setNickname(nickname) {
      must(await sb.from('profiles').update({ nickname }).eq('id', uid()));
    },
    // 관리자: 대시보드에서 만든 이메일 계정으로만 로그인 (가입 화면 없음)
    async adminSignIn({ email, password }) {
      const data = must(await sb.auth.signInWithPassword({ email, password }));
      session = data.session;
      const admin = must(await sb.rpc('is_admin'));
      if (!admin) { await sb.auth.signOut(); session = null; throw new Error('관리자로 등록된 계정이 아니에요.'); }
    },
    async signOut() { await sb.auth.signOut(); session = null; },

    async listTopics() {
      const rows = must(await sb.from('topics').select('id,title,description,publish_date,posts(count)').order('publish_date', { ascending: false }));
      return rows.map((t) => ({ id: t.id, title: t.title, description: t.description, publish_date: t.publish_date, post_count: t.posts?.[0]?.count ?? 0 }));
    },
    async saveTopic({ id, title, description, publish_date }) {
      const row = { title, description, publish_date };
      if (id) must(await sb.from('topics').update(row).eq('id', id));
      else must(await sb.from('topics').insert(row));
    },
    async deleteTopic(id) { must(await sb.from('topics').delete().eq('id', id)); },

    async listPosts(topicId) {
      const rows = must(await sb.from('posts')
        .select('*,author:profiles!posts_user_id_fkey(id,nickname),likes(count),comments(count)')
        .eq('topic_id', topicId).order('created_at', { ascending: false }));
      let liked = new Set();
      if (uid() && rows.length) {
        const mine = must(await sb.from('likes').select('post_id').eq('user_id', uid()).in('post_id', rows.map((r) => r.id)));
        liked = new Set(mine.map((l) => l.post_id));
      }
      return rows.map((r) => ({
        id: r.id, user_id: r.user_id, content: r.content, image_path: r.image_path, image_url: publicUrl(r.image_path), is_sample: !!r.is_sample,
        ai_diagram: r.ai_diagram || null, ai_diagram_status: r.ai_diagram_status || null, diagram: r.diagram || null,
        ai_score: r.ai_score ?? null, ai_review: r.ai_review || null, ai_review_status: r.ai_review_status || null,
        created_at: r.created_at, author: r.author || { id: r.user_id, nickname: '알 수 없음' },
        like_count: r.likes?.[0]?.count ?? 0, comment_count: r.comments?.[0]?.count ?? 0, liked: liked.has(r.id),
      }));
    },
    async createPost(topicId, content, file, diagram = null) {
      let image_path = null;
      if (file) {
        const { blob, ext } = await prepareImage(file);
        image_path = `${uid()}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        must(await sb.storage.from(CONFIG.BUCKET).upload(image_path, blob, { contentType: blob.type || file.type, upsert: false }));
      }
      const row = { topic_id: topicId, content, image_path };
      if (diagram) row.diagram = diagram;
      let { error } = await sb.from('posts').insert(row);
      // diagram 컬럼을 아직 만들지 않은 DB(또는 크기 제한에 걸림)면 그림 데이터 없이 다시 올린다
      if (error && diagram && (error.code === 'PGRST204' || /diagram/.test(error.message || ''))) {
        delete row.diagram;
        ({ error } = await sb.from('posts').insert(row));
      }
      if (error) {
        if (image_path) await sb.storage.from(CONFIG.BUCKET).remove([image_path]);
        throw error;
      }
    },
    async deletePost(post) {
      must(await sb.from('posts').delete().eq('id', post.id));
      if (post.image_path && !isExternal(post.image_path)) await sb.storage.from(CONFIG.BUCKET).remove([post.image_path]);
    },
    async setLike(postId, on) {
      if (on) must(await sb.from('likes').insert({ post_id: postId }));
      else must(await sb.from('likes').delete().eq('post_id', postId).eq('user_id', uid()));
    },
    async listComments(postId) {
      // '*' 로 가져와서 parent_id 컬럼이 아직 없는 DB 에서도 댓글은 그대로 보이게 한다
      const rows = must(await sb.from('comments').select('*,author:profiles!comments_user_id_fkey(id,nickname)').eq('post_id', postId).order('created_at'));
      return rows.map((c) => ({ ...c, parent_id: c.parent_id ?? null, author: c.author || { id: c.user_id, nickname: '알 수 없음' } }));
    },
    async addComment(postId, content, parentId = null) {
      must(await sb.from('comments').insert({ post_id: postId, content, ...(parentId ? { parent_id: parentId } : {}) }));
    },
    async deleteComment(id) { must(await sb.from('comments').delete().eq('id', id)); },
    // 왼쪽 '최근 활동' 칸: since 이후의 글과 댓글. 글 본문은 가져오지 않는다.
    async recentActivity({ since, limit }) {
      const nick = (a) => a?.nickname || '알 수 없음';
      const post = 'post:posts!inner(id,topic_id,author:profiles!posts_user_id_fkey(nickname))';
      const recent = (q) => q.gte('created_at', since).order('created_at', { ascending: false }).limit(limit);
      const [posts, comments] = (await Promise.all([
        recent(sb.from('posts').select('id,topic_id,created_at,author:profiles!posts_user_id_fkey(nickname)')),
        recent(sb.from('comments').select(`content,created_at,author:profiles!comments_user_id_fkey(nickname),${post}`)),
      ])).map(must);
      return [
        ...posts.map((r) => ({ kind: 'post', at: r.created_at, who: nick(r.author), topic_id: r.topic_id, post_id: r.id })),
        ...comments.map((r) => ({ kind: 'comment', at: r.created_at, who: nick(r.author), owner: nick(r.post.author), topic_id: r.post.topic_id, post_id: r.post.id, text: r.content })),
      ];
    },

    // AI 평가 (/api/review). onPartial 이 있으면 만들어지는 대로 받는다.
    review(payload, onPartial) { return aiCall('/api/review', payload, onPartial, 'AI 평가를 받지 못했어요. 잠시 뒤 다시 시도해 주세요.'); },
    // AI와 대화하며 쓰기 (/api/interview). { finish } 가 없으면 다음 질문과 고친 그림, 있으면 정리한 글을 준다.
    interview(payload, onPartial) { return aiCall('/api/interview', payload, onPartial, 'AI 답을 받지 못했어요. 잠시 뒤 다시 시도해 주세요.'); },
    // 설계 시뮬레이션의 AI 부분 (/api/simulate). 문제에 맞춘 상황은 로그인 없이, 결과 해설은 로그인 후에.
    // simScenario 돌려주는 값: { status: 'done', scenario } | { status: 'pending' | 'failed' }
    async simScenario(topicId) {
      const r = await fetch('/api/simulate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'scenario', topicId }) });
      const data = await r.json().catch(() => ({}));
      if (r.status === 202) return data;
      if (!r.ok) throw Object.assign(new Error(data.error || '문제 상황을 받지 못했어요.'), { status: r.status });
      return data;
    },
    simExplain(payload, onPartial) { return aiCall('/api/simulate', { mode: 'explain', ...payload }, onPartial, 'AI 해설을 받지 못했어요. 잠시 뒤 다시 시도해 주세요.'); },
    // 올라온 글을 AI 가 채점한다 (/api/review 에 postId). 결과는 서버가 저장하므로 로그인이 필요 없다.
    // 돌려주는 값: { status: 'done', score, review } | { status: 'pending' | 'failed' }
    async scorePost(postId) {
      const r = await fetch('/api/review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ postId }) });
      const data = await r.json().catch(() => ({}));
      if (r.status === 202) return data;
      if (!r.ok) throw Object.assign(new Error(data.error || '점수를 매기지 못했어요.'), { status: r.status });
      return data;
    },
    // 다이어그램 없는 글에 AI 가 그림을 그린다 (/api/diagram). 결과는 서버가 저장하므로 로그인이 필요 없다.
    // 돌려주는 값: { status: 'done', diagram } | { status: 'pending' | 'failed' | 'skip' }
    async drawDiagram(postId) {
      const r = await fetch('/api/diagram', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ postId }) });
      const data = await r.json().catch(() => ({}));
      if (r.status === 202 || r.status === 409) return data;
      if (!r.ok) throw Object.assign(new Error(data.error || '그림을 만들지 못했어요.'), { status: r.status });
      return data;
    },

    // 이메일 구독 (supabase/2026-10-25-subscribers.sql). 남기기는 누구나, 보기·삭제는 관리자만.
    async subscribe(email) {
      const { error } = await sb.from('subscribers').insert({ email });
      if (error?.code === '23505') return { already: true };
      if (error) throw error;
      return { already: false };
    },
    // 이메일은 감추고 숫자만 (supabase/2026-10-28-subscriber-count.sql). 함수가 아직 없으면 null.
    async subscriberCount() {
      const { data, error } = await sb.rpc('subscriber_count');
      return error ? null : data;
    },
    // 구독 카드에 돌아가며 보일 회사 이름 (supabase/2026-11-22-sub-companies.sql). 읽기는 누구나, 넣고 빼기는 관리자만.
    async listSubCompanies() { return must(await sb.from('sub_companies').select('*').order('created_at')); },
    async addSubCompany(name) {
      const { error } = await sb.from('sub_companies').insert({ name });
      if (error?.code === '23505') throw new Error('이미 넣은 회사예요.');
      if (error) throw error;
    },
    async deleteSubCompany(id) { must(await sb.from('sub_companies').delete().eq('id', id)); },
    async listSubscribers() { return must(await sb.from('subscribers').select('*').order('created_at', { ascending: false })); },
    async deleteSubscriber(id) { must(await sb.from('subscribers').delete().eq('id', id)); },
    // 개발자 혼내러가기 (supabase/2026-10-29-feedback.sql). 남기기는 누구나, 보기·삭제는 관리자만.
    async sendFeedback({ kind, body, contact, nickname }) { must(await sb.from('feedback').insert({ kind, body, contact, nickname })); },
    async listFeedback() { return must(await sb.from('feedback').select('*').order('created_at', { ascending: false })); },
    async deleteFeedback(id) { must(await sb.from('feedback').delete().eq('id', id)); },
    // 매일 문제 메일 (api/newsletter.js, supabase/2026-10-28-newsletter.sql)
    async lastNewsletter() {
      const { data, error } = await sb.from('newsletter_sends').select('*').order('started_at', { ascending: false }).limit(1);
      return error ? null : data[0] || null;
    },
    // 학습 단원으로 문제 초안 만들기 (api/topic.js). 저장하지 않고 { title, description, concept, lesson } 만 돌려준다.
    async generateTopic(date) {
      const token = (await sb.auth.getSession()).data.session?.access_token;
      const r = await fetch('/api/topic', { method: 'POST', headers: { Authorization: `Bearer ${token || ''}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ date }) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(data.error || '문제를 만들지 못했어요.'), { status: r.status });
      return data;
    },
    async sendTestMail() {
      const token = (await sb.auth.getSession()).data.session?.access_token;
      const r = await fetch('/api/newsletter', { method: 'POST', headers: { Authorization: `Bearer ${token || ''}` } });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(data.error || '테스트 메일을 보내지 못했어요.'), { status: r.status });
      return data;
    },

    // 스폰서 칸 (supabase/2026-10-25-sponsors.sql). 켜진 것은 누구나, 전체와 등록·수정은 관리자만.
    async listSponsors() {
      const rows = must(await sb.from('sponsors').select('*'));
      return rows.map((r) => ({ ...r, image_url: publicUrl(r.image_path) }));
    },
    async saveSponsor({ id, title, body, link_url, active, image_style, sort_order, file, removeImage }, prev = null) {
      const row = { title, body, link_url, active, image_style, ...(sort_order != null ? { sort_order } : {}) };
      let uploaded = null;
      if (file) {
        const { blob, ext } = await prepareImage(file, { max: 800 });
        uploaded = `${uid()}/sponsor-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        must(await sb.storage.from(CONFIG.BUCKET).upload(uploaded, blob, { contentType: blob.type || file.type, upsert: false }));
        row.image_path = uploaded;
      } else if (removeImage) row.image_path = null;
      const { error } = id ? await sb.from('sponsors').update(row).eq('id', id) : await sb.from('sponsors').insert(row);
      if (error) { if (uploaded) await sb.storage.from(CONFIG.BUCKET).remove([uploaded]); throw error; }
      // 바뀐 이미지의 예전 파일은 지운다
      if ((uploaded || removeImage) && prev?.image_path && !isExternal(prev.image_path)) await sb.storage.from(CONFIG.BUCKET).remove([prev.image_path]);
    },
    async setSponsorActive(id, active) { must(await sb.from('sponsors').update({ active }).eq('id', id)); },
    async reorderSponsors(changes) {
      for (const { id, sort_order } of changes) must(await sb.from('sponsors').update({ sort_order }).eq('id', id));
    },
    async deleteSponsor(s) {
      must(await sb.from('sponsors').delete().eq('id', s.id));
      if (s.image_path && !isExternal(s.image_path)) await sb.storage.from(CONFIG.BUCKET).remove([s.image_path]);
    },

    // 관리자 지표 (supabase/2026-10-25-admin-metrics.sql). 기록 실패는 조용히 넘긴다.
    async track(row) { await sb.from('events').insert(row); },
    async adminMetrics(days) { return must(await sb.rpc('admin_metrics', { days })); },
    async adminTimeline(hours) { return must(await sb.rpc('admin_timeline', { hours })); },
  };
}

/* =====================================================================
   API: 데모 구현 (브라우저 메모리 + localStorage)
   ===================================================================== */
const DEMO_KEY = 'harusolgye-demo-v2';

function diagram(nodes, edges, w = 640, h = 300) {
  const n = Object.fromEntries(nodes.map((x) => [x.id, x]));
  const mid = (a) => ({ x: a.x + a.w / 2, y: a.y + a.h / 2 });
  const edgePoint = (a, b) => {
    const c = mid(a), d = mid(b), dx = d.x - c.x, dy = d.y - c.y;
    const t = Math.min(Math.abs((a.w / 2) / (dx || 1e-9)), Math.abs((a.h / 2) / (dy || 1e-9)));
    return { x: c.x + dx * t, y: c.y + dy * t };
  };
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="IBM Plex Sans KR, Apple SD Gothic Neo, sans-serif">`;
  s += `<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#2747c9"/></marker>`;
  s += `<pattern id="g" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#d6dce8"/></pattern></defs>`;
  s += `<rect width="${w}" height="${h}" fill="#fbfcfd"/><rect width="${w}" height="${h}" fill="url(#g)"/>`;
  for (const [from, to, label, dashed] of edges) {
    const p = edgePoint(n[from], n[to]), q = edgePoint(n[to], n[from]);
    s += `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" stroke="#2747c9" stroke-width="2" ${dashed ? 'stroke-dasharray="6 5"' : ''} marker-end="url(#a)"/>`;
    if (label) {
      const lx = (p.x + q.x) / 2, ly = (p.y + q.y) / 2 - 8;
      s += `<rect x="${lx - label.length * 6 - 6}" y="${ly - 13}" width="${label.length * 12 + 12}" height="20" rx="4" fill="#fbfcfd"/>`;
      s += `<text x="${lx}" y="${ly + 2}" text-anchor="middle" font-size="12" fill="#5d6779">${label}</text>`;
    }
  }
  for (const x of nodes) {
    const fill = x.tone === 'store' ? '#eef2fd' : x.tone === 'queue' ? '#fdf3e4' : '#ffffff';
    s += `<rect x="${x.x}" y="${x.y}" width="${x.w}" height="${x.h}" rx="${x.tone === 'store' ? 14 : 8}" fill="${fill}" stroke="#1b2230" stroke-width="1.6"/>`;
    const lines = x.label.split('|');
    lines.forEach((ln, i) => {
      s += `<text x="${x.x + x.w / 2}" y="${x.y + x.h / 2 + (i - (lines.length - 1) / 2) * 17 + 5}" text-anchor="middle" font-size="${i ? 12 : 14}" font-weight="${i ? 400 : 600}" fill="${i ? '#5d6779' : '#1b2230'}">${ln}</text>`;
    });
  }
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s + '</svg>');
}

function demoSeed() {
  const today = kstDate();
  const t = (min) => new Date(Date.now() - min * 60000).toISOString();
  const users = [
    { id: 'u-mocha', nickname: '모카' }, { id: 'u-jun', nickname: '준' }, { id: 'u-haru', nickname: '하루' },
    { id: 'u-4', nickname: '라온' }, { id: 'u-5', nickname: '도토리' }, { id: 'u-6', nickname: '키위' },
    { id: 'u-7', nickname: '솔' }, { id: 'u-8', nickname: '바다' }, { id: 'u-9', nickname: '토끼' },
  ];
  const topics = [
    { id: 4, publish_date: addDays(today, 1), title: '알림 발송이 10배로 늘면 어디가 먼저 터질까?',
      description: '지금은 하루 10만 건의 푸시 알림을 API 서버가 직접 보냅니다. 다음 달 이벤트로 하루 100만 건이 예상돼요.\n가장 먼저 병목이 될 곳과, 최소한으로 바꿔서 버틸 방법을 적어주세요.' },
    { id: 3, publish_date: today, title: '좋아요 수, 정확하게 세야 할까?',
      description: '인기 게시글에 좋아요가 몰려서 피크 때 초당 5,000번 눌립니다. DB는 MySQL 한 대예요.\n화면에 보이는 좋아요 수는 얼마나 정확해야 할까요? 저장 방식, 그리고 정확도와 성능 사이에서 무엇을 포기할지 적어주세요.' },
    { id: 2, publish_date: addDays(today, -1), title: '피드는 쓸 때 만들까, 읽을 때 만들까?',
      description: '팔로우 기반 피드를 만듭니다. 사용자 대부분은 팔로워가 수백 명이지만, 몇몇 계정은 팔로워가 100만 명이 넘어요.\n글을 쓸 때 팔로워 피드에 미리 넣을지(push), 읽을 때 모아올지(pull) 골라주세요.' },
    { id: 1, publish_date: addDays(today, -2), title: 'URL 단축기의 키는 어떻게 만들까?',
      description: '하루 100만 개의 단축 URL이 생성됩니다. 키 길이는 7자 이내로 하고 싶어요.\n키 생성 방식(해시, 자동 증가 ID, 미리 만들어둔 키 풀 등)과 충돌 처리를 설명해 주세요.' },
  ];
  const posts = [
    { id: 101, topic_id: 3, user_id: 'u-mocha', created_at: t(48),
      image_url: diagram(
        [
          { id: 'c', x: 24, y: 40, w: 120, h: 52, label: '클라이언트' },
          { id: 'api', x: 250, y: 40, w: 140, h: 52, label: 'API 서버' },
          { id: 'r', x: 480, y: 34, w: 136, h: 64, label: 'Redis|INCR like:{id}', tone: 'store' },
          { id: 'b', x: 250, y: 200, w: 140, h: 56, label: '배치 워커|5초마다', tone: 'queue' },
          { id: 'db', x: 480, y: 196, w: 136, h: 64, label: 'MySQL|posts.like_count', tone: 'store' },
        ],
        [['c', 'api', '좋아요'], ['api', 'r', 'INCR'], ['r', 'b', '변경분 읽기', true], ['b', 'db', 'UPDATE']]),
      content: `## 요구사항 가정\n좋아요 수는 몇 초 늦어도 괜찮다. 단, 내가 누른 좋아요는 바로 반영돼야 한다.\n\n## 핵심 구성 요소\nRedis 카운터, 5초 주기 배치 워커, MySQL의 posts.like_count 컬럼\n\n## 선택한 방식과 이유\n좋아요가 오면 Redis에서 INCR만 하고 바로 응답한다. 배치 워커가 5초마다 변경된 글만 모아서 MySQL에 한 번에 UPDATE 한다.\n초당 5,000건을 MySQL 한 대가 행 잠금으로 받으면 인기 글 한 행에 경합이 몰리기 때문에, 쓰기를 메모리에서 흡수하는 쪽을 골랐다.\n\n## 포기한 것\nRedis가 죽으면 마지막 5초분 카운트가 사라질 수 있다. 좋아요 수는 돈이 아니니까 이 정도 유실은 감수한다.` },
    { id: 102, topic_id: 3, user_id: 'u-jun', created_at: t(95), image_url: null,
      content: `## 요구사항 가정\n좋아요 취소까지 정확해야 한다. 같은 사람이 두 번 누르면 안 된다.\n\n## 핵심 구성 요소\nlikes 테이블 (post_id, user_id 복합 PK), 집계용 like_count 컬럼\n\n## 선택한 방식과 이유\n중복 방지는 결국 DB 제약이 제일 확실하다고 봤다. likes 테이블 INSERT는 행이 다르니 경합이 없다.\n문제는 like_count 갱신인데, 매번 UPDATE 하지 않고 1분마다 COUNT(*)로 다시 계산한다. 인기 글만 대상으로 하면 부담이 크지 않다.\n\n## 포기한 것\n화면 숫자는 최대 1분 늦다. 대신 Redis 같은 추가 인프라 없이 MySQL 하나로 끝난다.` },
    { id: 103, topic_id: 3, user_id: 'u-haru', created_at: t(160),
      image_url: diagram(
        [
          { id: 'api', x: 24, y: 120, w: 130, h: 52, label: 'API 서버' },
          { id: 'k', x: 240, y: 112, w: 150, h: 68, label: 'Kafka|like-events', tone: 'queue' },
          { id: 'cons', x: 470, y: 40, w: 150, h: 52, label: '집계 컨슈머' },
          { id: 'db', x: 470, y: 200, w: 150, h: 64, label: 'MySQL|likes + 카운트', tone: 'store' },
        ],
        [['api', 'k', '이벤트 발행'], ['k', 'cons', '구독'], ['cons', 'db', '묶어서 반영']]),
      content: `## 요구사항 가정\n나중에 "누가 언제 좋아요를 눌렀는지"로 추천에도 쓸 것 같다.\n\n## 핵심 구성 요소\nKafka 토픽 like-events, 집계 컨슈머, MySQL\n\n## 선택한 방식과 이유\n좋아요를 이벤트로 남겨두면 집계도 하고, 나중에 추천 쪽에서 같은 이벤트를 다시 읽을 수 있다.\n\n## 포기한 것\n지금 규모에 Kafka는 과하다는 걸 안다. 운영 부담을 미래 확장성과 바꾼 선택이다.` },
    { id: 104, topic_id: 2, user_id: 'u-jun', created_at: t(60 * 26), image_url: null,
      content: `## 선택한 방식과 이유\n기본은 push, 팔로워 10만 명 이상 계정만 pull로 섞는다.\n일반 계정은 쓰기 비용이 작고 읽기가 빨라지는 이점이 크다. 대형 계정까지 push 하면 글 하나에 100만 번 쓰기가 생겨서 따로 뺐다.\n\n## 포기한 것\n두 방식을 같이 운영하는 복잡도. 피드 조회 때 두 결과를 합치는 로직이 필요하다.` },
  ];
  const likes = [];
  const like = (postId, userIds) => userIds.forEach((u, i) => likes.push({ post_id: postId, user_id: u, created_at: t(5 + postId % 10 * 7 + i * 13) }));
  like(101, ['u-jun', 'u-haru', 'u-4', 'u-5', 'u-6', 'u-7', 'u-8']);
  like(102, ['u-mocha', 'u-4', 'u-9']);
  like(103, ['u-5', 'u-7']);
  like(104, ['u-mocha', 'u-haru', 'u-6', 'u-8']);
  const comments = [
    { id: 201, post_id: 101, user_id: 'u-jun', created_at: t(40), content: '5초 동안은 내가 누른 좋아요도 숫자에 안 보이지 않나요?' },
    { id: 202, post_id: 101, user_id: 'u-mocha', created_at: t(33), content: '내가 눌렀는지는 likes 쪽을 따로 보고, 화면에서 +1 해서 보여주는 식으로 처리하려고 했어요.' },
    { id: 203, post_id: 103, user_id: 'u-4', created_at: t(120), content: '추천까지 생각한 건 좋은데, 그 전까지 Kafka 운영은 누가 하나요?' },
  ];
  const sponsors = [
    { id: 301, created_at: t(60 * 24), active: true, image_url: null, link_url: 'https://example.com',
      title: '시스템 설계 면접 스터디 모집', body: '매주 토요일 오전, 하루설계 문제로 모의 면접을 해요. 4명 남았어요.' },
  ];
  return { users, topics, posts, likes, comments, sponsors, events: demoEvents(), me: null, seq: 1000 };
}

// 데모용 지난 3주 이용 기록 (매번 같은 값이 나오도록 간단한 의사 난수 사용)
function demoEvents() {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const events = [];
  const paths = ['/today', '/today', '/today', '/archive', '/topic'];
  for (let d = 20; d >= 0; d--) {
    const day = new Date(Date.now() - d * 86400000);
    const visitors = Math.round(14 + d % 7 * 2 + rand() * 10);
    for (let v = 0; v < visitors; v++) {
      const vid = `demo-${d}-${v}`.padEnd(8, '0');
      const at = (min) => new Date(day.getTime() - min * 60000).toISOString();
      const views = 1 + Math.floor(rand() * 3);
      for (let i = 0; i < views; i++) events.push({ visitor_id: vid, type: 'view', path: paths[Math.floor(rand() * paths.length)], created_at: at(rand() * 600) });
      if (rand() < 0.3) events.push({ visitor_id: vid, type: 'like', path: 'on', created_at: at(rand() * 600) });
      if (rand() < 0.15) events.push({ visitor_id: vid, type: 'comment_create', path: rand() < 0.3 ? 'reply' : 'comment', created_at: at(rand() * 600) });
      if (rand() < 0.1) events.push({ visitor_id: vid, type: 'post_create', path: null, created_at: at(rand() * 600) });
      if (rand() < 0.08) events.push({ visitor_id: vid, type: 'ai_review', path: null, status: rand() < 0.1 ? 502 : 200, duration_ms: Math.round(18000 + rand() * 20000), created_at: at(rand() * 600) });
    }
  }
  return events;
}

// admin_metrics() SQL 과 같은 모양으로 집계한다 (데모 모드용)
function aggregateMetrics(events, days) {
  const today = kstDate();
  const first = addDays(today, -(days - 1));
  const ev = events.map((e) => ({ ...e, day: kstDate(new Date(e.created_at)) })).filter((e) => e.day >= first && e.day <= today);
  const daily = [];
  for (let d = first; d <= today; d = addDays(d, 1)) {
    const views = ev.filter((e) => e.day === d && e.type === 'view');
    daily.push({ day: d, visitors: new Set(views.map((e) => e.visitor_id)).size, views: views.length });
  }
  const groups = new Map();
  for (const e of ev) {
    const key = e.type + ' ' + (e.path || '');
    const g = groups.get(key) || { type: e.type, path: e.path || '', count: 0, today: 0, errors: 0, ms: [] };
    g.count++; if (e.day === today) g.today++;
    if (e.status >= 400) g.errors++;
    if (e.duration_ms != null) g.ms.push(e.duration_ms);
    groups.set(key, g);
  }
  const endpoints = [...groups.values()]
    .map(({ ms, ...g }) => ({ ...g, avg_ms: ms.length ? Math.round(ms.reduce((a, b) => a + b, 0) / ms.length) : null }))
    .sort((a, b) => b.count - a.count);
  const views = ev.filter((e) => e.type === 'view');
  return { days, today, daily, endpoints, range: { visitors: new Set(views.map((e) => e.visitor_id)).size, views: views.length } };
}

// 데모용 AI 점수: 적은 단락과 분량으로 점수를 정한다 (api/review.js 와 같은 모양)
function demoReview(p) {
  const has = (re) => re.test(p.content);
  const base = Math.min(3, Math.floor(meaningful(p.content).length / 120));
  const c = (name, bonus, comment) => ({ name, score: Math.min(10, 4 + base + bonus), comment });
  const criteria = [
    c('요구사항 이해', has(/요구사항|가정/) ? 2 : 0, '데모 점수예요. 문제의 조건을 얼마나 짚었는지 봐요.'),
    c('구성 요소 선택', has(/구성 요소|Redis|MySQL|Kafka/i) ? 2 : 0, '데모 점수예요. 규모에 맞는 구성인지 봐요.'),
    c('트레이드오프 판단', has(/포기/) ? 3 : 0, '데모 점수예요. 포기한 것을 적었는지 봐요.'),
    c('병목과 확장성', has(/병목|경합|피크|확장/) ? 2 : 0, '데모 점수예요. 먼저 터질 곳을 봤는지 봐요.'),
    c('설명의 명확성', 2, '데모 점수예요. 답안만 보고 설계가 이해되는지 봐요.'),
  ];
  const score = Math.round(criteria.reduce((a, x) => a + x.score, 0) * 2);
  return { score, summary: '데모 모드라 실제 AI 대신 글의 단락과 분량으로 매긴 점수예요.', criteria, strengths: [], improvements: [] };
}

// 데모용 AI 아키텍처: 글에 나온 구성 요소를 찾아 종류별 열에 놓고 흐름대로 잇는다
const DEMO_WORDS = {
  client: /클라이언트|사용자|앱/, cdn: /CDN/i, lb: /로드 ?밸런서|LB\b/i, gateway: /게이트웨이/, api: /API|서버/i,
  worker: /워커|컨슈머/, batch: /배치|스케줄러/, redis: /Redis/i, cache: /캐시/, kafka: /Kafka/i, queue: /큐|Queue|Stream/i,
  mysql: /MySQL/i, sql: /Postgre|SQL DB|RDB/i, nosql: /NoSQL|Mongo|Dynamo|Cassandra/i, search: /검색|Elastic/i, push: /푸시|FCM|APNs/i,
};
function demoDiagram(content) {
  const found = Object.keys(DEMO_WORDS).filter((t) => DEMO_WORDS[t].test(content));
  const types = [...new Set(['client', 'api', ...found])];
  if (types.length < 3) return null;
  const COL = { edge: 0, compute: 1, memory: 2, queue: 2, external: 3, store: 3 };
  const rows = {};
  const nodes = types.map((type, i) => {
    const t = DG_TYPES.find((x) => x.type === type);
    let col = COL[t.kind];
    if (type === 'worker' || type === 'batch') col = 3;
    if (t.kind === 'store' && (types.includes('worker') || types.includes('batch'))) col = 4;
    const row = (rows[col] = (rows[col] ?? -1) + 1);
    return { id: 'n' + (i + 1), type, label: t.name, x: 24 + col * 250, y: 24 + row * 100, dup: false };
  });
  const id = (type) => nodes.find((n) => n.type === type)?.id;
  const by = (kind) => nodes.filter((n) => DG_TYPES.find((x) => x.type === n.type).kind === kind && !['client', 'api'].includes(n.type));
  const edges = [];
  const link = (from, to, async = false) => { if (from && to && from !== to) edges.push({ id: 'e' + (edges.length + 1), from, to, async, label: '' }); };
  const edge = by('edge'), workers = nodes.filter((n) => n.type === 'worker' || n.type === 'batch');
  let prev = id('client');
  for (const n of edge) { link(prev, n.id); prev = n.id; }
  link(prev, id('api'));
  for (const n of [...by('memory'), ...by('external')]) link(id('api'), n.id);
  for (const n of by('queue')) { link(id('api'), n.id, true); for (const w of workers) link(n.id, w.id, true); }
  for (const n of by('store')) link(workers[0]?.id || id('api'), n.id);
  return { nodes, edges, seq: nodes.length + edges.length };
}

// 데모용 AI 대화: 정해진 질문을 차례로 묻고, 지금까지 답에 나온 낱말로 그림을 만든다 (api/interview.js 와 같은 모양)
const DEMO_QUESTIONS = [
  ['좋아요. 그 규모라면 요청은 어디로 먼저 들어오나요? 서버 앞에 로드 밸런서나 게이트웨이를 둘지 정해 볼까요?', ['로드 밸런서 뒤에 API 서버 여러 대', 'API 서버 한 대로 시작할게요']],
  ['데이터는 어디에 저장하나요? 읽기가 많다면 캐시도 생각해 볼 수 있어요.', ['MySQL에 저장하고 Redis 캐시', 'NoSQL 하나로 충분해요']],
  ['오래 걸리는 작업은 요청 안에서 처리하나요, 큐로 넘기나요?', ['Kafka로 넘기고 워커가 처리', '요청 안에서 바로 처리해요']],
  ['가장 먼저 병목이 될 곳은 어디라고 보시나요? 그리고 이번 설계에서 일부러 포기한 것도 알려 주세요.', []],
];
// 데모용 시뮬레이션 AI: 문제 제목의 낱말로 상황을 고르고, 결과 숫자로 해설을 만든다 (api/simulate.js 와 같은 모양)
function demoSimScenario(t) {
  const text = `${t.title} ${t.description || ''}`;
  if (/쿠폰|선착순|티켓|예매|이벤트/.test(text)) return { name: '선착순 오픈', desc: '15초에 선착순이 열리며 초당 2천 건이 20배로 몰려요.', base_rps: 2000, peak: 20, fails: [] };
  if (/좋아요|조회수|카운트|랭킹/.test(text)) return { name: '좋아요 폭주', desc: '인기 글에 초당 5천 건이 8배로 몰리는 동안 캐시가 멈춰요.', base_rps: 5000, peak: 8, fails: ['cache'] };
  if (/결제|주문|송금/.test(text)) return { name: '결제사 지연', desc: '초당 1천 건이 들어오는 중에 외부 결제 API가 느려져요.', base_rps: 1000, peak: 2, fails: ['external'] };
  return { name: '피크 시간', desc: '초당 1천 건이 5배로 늘고 주 DB 한 대가 멈춰요.', base_rps: 1000, peak: 5, fails: ['db'] };
}
function demoSimExplain({ diagram, result }) {
  const name = (id) => diagram.nodes.find((n) => n.id === id)?.label || id;
  const worst = [...result.nodes].sort((a, b) => b.fails - a.fails || b.peakUtil - a.peakUtil)[0];
  const spof = result.nodes.filter((n) => n.spof).map((n) => name(n.id));
  const ok = result.success >= 0.999;
  const points = [];
  if (worst && (worst.fails >= 1 || worst.peakUtil >= 100)) points.push({ title: `${name(worst.id)}가 먼저 버티지 못했어요`, body: `사용률이 최대 ${Math.round(worst.peakUtil)}%까지 올라 대기열이 2초를 넘긴 요청부터 실패했어요. 한 대를 더 두거나 앞에 캐시를 두면 실패 수가 줄어요.` });
  if (spof.length) points.push({ title: '한 대뿐인 곳', body: `${spof.slice(0, 3).join(', ')}는 멈추면 그 길의 요청이 모두 실패해요. ×2로 두면 비용은 늘지만 한 대가 멈춰도 버텨요.` });
  return {
    summary: ok ? `이 상황에서는 성공률 ${(result.success * 100).toFixed(1)}%로 잘 버텼어요. 트래픽을 더 올렸을 때 어디가 먼저 막히는지도 돌려 보세요.`
      : `성공률이 ${(result.success * 100).toFixed(1)}%까지 떨어졌고, 가장 나빴던 건 ${result.worstT}초였어요. 데모 모드라 실제 AI 대신 결과 숫자로 만든 해설이에요.`,
    points,
  };
}
// 데모에서도 서버처럼 JSON 글자를 조금씩 흘려 partialJson 으로 읽어 넘긴다
async function demoStream(result, onPartial) {
  if (!onPartial) return result;
  const text = JSON.stringify(result);
  for (let i = 8; i < text.length; i += 8) {
    await new Promise((r) => setTimeout(r, 25));
    const p = partialJson(text.slice(0, i));
    if (p) onPartial(p);
  }
  return result;
}
function demoInterview({ messages, diagram: cur, finish }) {
  const mine = messages.filter((m) => m.role === 'me').map((m) => m.text);
  const all = mine.join('\n');
  if (finish) {
    const list = (cur?.nodes || []).map((n) => `- ${n.label}`).join('\n');
    return { content: `## 요구사항 가정\n- ${mine[0] || ''}\n\n## 핵심 구성 요소\n${list}\n\n## 선택한 방식과 이유\n${mine.slice(1, -1).map((t) => `- ${t}`).join('\n')}\n\n## 포기한 것\n- ${mine.length > 1 ? mine[mine.length - 1] : ''}\n` };
  }
  const d = demoDiagram(all);
  if (!d) {
    // 아직 그릴 게 없으면 지금 그림을 그대로 돌려준다 (사용자가 직접 그린 것도 지우지 않도록)
    const [reply, choices] = DEMO_QUESTIONS[mine.length - 1] || DEMO_QUESTIONS[0];
    return { reply, choices, ready: false, nodes: (cur?.nodes || []).map((n) => ({ ...n, col: 0, row: 0 })), edges: cur?.edges || [] };
  }
  const byType = new Map((cur?.nodes || []).map((n) => [n.type, n.id]));
  const ids = new Map(d.nodes.map((n, i) => [n.id, byType.get(n.type) || 'new' + (i + 1)]));
  const many = /여러 ?대|2중화|이중화/.test(all);
  const [reply, choices] = DEMO_QUESTIONS[mine.length - 1] || ['충분히 모였어요. 아래 \'글로 정리하기\'를 누르면 지금까지 내용을 글로 옮겨 드려요.', []];
  return {
    reply, choices, ready: mine.length > DEMO_QUESTIONS.length,
    nodes: d.nodes.map((n) => ({ id: ids.get(n.id), type: n.type, kind: 'compute', label: n.label, col: Math.min(4, Math.round((n.x - 24) / 250)), row: Math.round((n.y - 24) / 100), dup: many && n.type === 'api' })),
    edges: d.edges.map((e) => ({ from: ids.get(e.from), to: ids.get(e.to), label: '', async: e.async })),
  };
}

// supabase/2026-10-25-admin-timeline.sql 의 admin_timeline() 과 같은 모양으로 모은다
function aggregateTimeline(events, hours) {
  hours = hours <= 24 ? 24 : hours <= 168 ? 168 : 720;
  const bucket = { 24: 3600, 168: 21600, 720: 86400 }[hours] * 1000, KST = 9 * 3600000;
  const floor = (ms) => Math.floor((ms + KST) / bucket) * bucket - KST;
  const since = floor(Date.now()) - bucket * (hours * 3600000 / bucket - 1);
  const ev = events.filter((e) => Date.parse(e.created_at) >= since);
  const map = new Map();
  for (const e of ev) {
    const ts = floor(Date.parse(e.created_at)), key = `${ts} ${e.type}`;
    const r = map.get(key) || { ts, type: e.type, count: 0, errors: 0 };
    r.count++; if (e.status >= 400) r.errors++;
    map.set(key, r);
  }
  const recent = [...ev].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 200)
    .map((e) => ({ created_at: e.created_at, type: e.type, path: e.path || '', status: e.status ?? null, duration_ms: e.duration_ms ?? null, visitor: (e.visitor_id || '').slice(0, 6), signed_in: false }));
  return { hours, bucket_ms: bucket, since, series: [...map.values()].sort((a, b) => a.ts - b.ts), recent };
}

function createDemoApi() {
  let db;
  try { db = JSON.parse(localStorage.getItem(DEMO_KEY)); } catch { db = null; }
  if (!db) db = demoSeed();
  const save = () => { try { localStorage.setItem(DEMO_KEY, JSON.stringify(db)); } catch { /* 저장 공간이 없으면 이번 방문 동안만 유지 */ } };
  const nextId = () => ++db.seq;
  const user = (id) => db.users.find((u) => u.id === id) || { id, nickname: '알 수 없음' };
  const today = () => kstDate();
  const need = () => { if (!db.me) throw new Error('닉네임을 먼저 정해주세요.'); return db.me; };
  const needAdmin = () => { if (!db.admin) throw new Error('관리자만 할 수 있어요.'); };
  const wait = () => new Promise((r) => setTimeout(r, 120));

  return {
    reset() { db = demoSeed(); save(); },
    async me() { return db.me ? { ...user(db.me), isAdmin: !!db.admin, isAnonymous: !db.admin } : null; },
    async ensureUser(nickname) {
      if (db.me) return;
      const u = { id: 'u-' + nextId(), nickname };
      db.users.push(u); db.me = u.id; db.admin = false; save();
    },
    async setNickname(nickname) { user(db.me).nickname = nickname; save(); },
    async adminSignIn({ code }) {
      if (code !== CONFIG.DEMO_ADMIN_CODE) throw new Error('관리자 코드가 맞지 않아요.');
      if (!db.users.some((u) => u.id === 'u-admin')) db.users.push({ id: 'u-admin', nickname: '관리자' });
      db.me = 'u-admin'; db.admin = true; save();
    },
    async signOut() { db.me = null; db.admin = false; save(); },

    async listTopics() {
      await wait();
      return db.topics
        .filter((t) => t.publish_date <= today() || db.admin)
        .map((t) => ({ ...t, post_count: db.posts.filter((p) => p.topic_id === t.id).length }))
        .sort((a, b) => b.publish_date.localeCompare(a.publish_date));
    },
    async saveTopic({ id, title, description, publish_date }) {
      needAdmin();
      if (db.topics.some((t) => t.publish_date === publish_date && t.id !== id)) {
        throw Object.assign(new Error('duplicate publish_date'), { code: '23505', message: 'publish_date' });
      }
      if (id) Object.assign(db.topics.find((t) => t.id === id), { title, description, publish_date });
      else db.topics.push({ id: nextId(), title, description, publish_date });
      save();
    },
    async deleteTopic(id) {
      needAdmin();
      const postIds = db.posts.filter((p) => p.topic_id === id).map((p) => p.id);
      db.topics = db.topics.filter((t) => t.id !== id);
      db.posts = db.posts.filter((p) => p.topic_id !== id);
      db.likes = db.likes.filter((l) => !postIds.includes(l.post_id));
      db.comments = db.comments.filter((c) => !postIds.includes(c.post_id));
      save();
    },

    async listPosts(topicId) {
      await wait();
      return db.posts.filter((p) => p.topic_id === topicId).map((p) => ({
        ...p, author: user(p.user_id),
        like_count: db.likes.filter((l) => l.post_id === p.id).length,
        comment_count: db.comments.filter((c) => c.post_id === p.id).length,
        liked: !!db.me && db.likes.some((l) => l.post_id === p.id && l.user_id === db.me),
      })).sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async createPost(topicId, content, file, diagram = null) {
      const me = need();
      if (db.posts.some((p) => p.topic_id === topicId && p.user_id === me)) throw Object.assign(new Error('dup'), { code: '23505', message: 'post' });
      let image_url = null;
      if (file) { const { blob } = await prepareImage(file, { max: 1200, forceCompress: true }); image_url = await blobToDataURL(blob); }
      db.posts.push({ id: nextId(), topic_id: topicId, user_id: me, content, image_url, diagram, created_at: new Date().toISOString() });
      save();
    },
    async deletePost(post) {
      db.posts = db.posts.filter((p) => p.id !== post.id);
      db.likes = db.likes.filter((l) => l.post_id !== post.id);
      db.comments = db.comments.filter((c) => c.post_id !== post.id);
      save();
    },
    async setLike(postId, on) {
      const me = need();
      db.likes = db.likes.filter((l) => !(l.post_id === postId && l.user_id === me));
      if (on) db.likes.push({ post_id: postId, user_id: me, created_at: new Date().toISOString() });
      save();
    },
    async listComments(postId) {
      await wait();
      return db.comments.filter((c) => c.post_id === postId).sort((a, b) => a.created_at.localeCompare(b.created_at)).map((c) => ({ ...c, author: user(c.user_id) }));
    },
    async addComment(postId, content, parentId = null) {
      const me = need();
      db.comments.push({ id: nextId(), post_id: postId, user_id: me, content, parent_id: parentId, created_at: new Date().toISOString() });
      save();
    },
    // 댓글을 지우면 달린 답글도 함께 지운다 (Supabase 의 on delete cascade 와 같게)
    async deleteComment(id) { db.comments = db.comments.filter((c) => c.id !== id && c.parent_id !== id); save(); },
    async recentActivity({ since }) {
      await wait();
      const post = (id) => db.posts.find((p) => p.id === id);
      const about = (p) => ({ owner: user(p.user_id).nickname, topic_id: p.topic_id, post_id: p.id });
      return [
        ...db.posts.map((p) => ({ kind: 'post', at: p.created_at, who: user(p.user_id).nickname, topic_id: p.topic_id, post_id: p.id })),
        ...db.comments.filter((c) => post(c.post_id)).map((c) => ({ kind: 'comment', at: c.created_at, who: user(c.user_id).nickname, text: c.content, ...about(post(c.post_id)) })),
      ].filter((x) => x.at >= since);
    },
    async review() { throw new Error('AI 평가는 데모 모드에서는 쓸 수 없어요.'); },
    async interview(payload, onPartial) {
      await new Promise((r) => setTimeout(r, 600));
      return demoStream(demoInterview(payload), onPartial);
    },
    async simScenario(topicId) {
      await new Promise((r) => setTimeout(r, 800));
      const t = db.topics.find((x) => x.id === topicId);
      return t ? { status: 'done', scenario: demoSimScenario(t) } : { status: 'failed' };
    },
    async simExplain(payload, onPartial) {
      need();
      await new Promise((r) => setTimeout(r, 1200));
      return demoStream(demoSimExplain(payload), onPartial);
    },
    // 데모에서는 Claude 대신 글 길이와 단락으로 그럴듯한 점수를 만든다
    async scorePost(postId) {
      await new Promise((r) => setTimeout(r, 2000));
      const p = db.posts.find((x) => x.id === postId);
      if (!p) throw new Error('글을 찾지 못했어요.');
      if (!p.ai_review) {
        p.ai_review = demoReview(p);
        p.ai_score = p.ai_review.score;
        p.ai_review_status = 'done';
        save();
      }
      return { status: 'done', score: p.ai_score, review: p.ai_review };
    },
    // 데모에서는 Claude 대신 글에 나온 구성 요소 이름으로 간단히 그린다
    async drawDiagram(postId) {
      await new Promise((r) => setTimeout(r, 1500));
      const p = db.posts.find((x) => x.id === postId);
      if (!p) throw new Error('글을 찾지 못했어요.');
      // 데모에서는 이미지를 읽지 않고 글로만 그린다
      if (!p.ai_diagram) {
        p.ai_diagram = demoDiagram(p.content);
        p.ai_diagram_status = p.ai_diagram ? 'done' : 'failed';
        save();
      }
      return p.ai_diagram ? { status: 'done', diagram: p.ai_diagram } : { status: 'failed' };
    },

    async listSponsors() {
      await wait();
      return (db.sponsors || []).filter((s) => s.active || db.admin).map((s) => ({ ...s }));
    },
    async saveSponsor({ id, title, body, link_url, active, image_style, sort_order, file, removeImage }) {
      needAdmin();
      db.sponsors = db.sponsors || [];
      const row = { title, body, link_url, active, image_style, ...(sort_order != null ? { sort_order } : {}) };
      if (file) { const { blob } = await prepareImage(file, { max: 600, forceCompress: true }); row.image_url = await blobToDataURL(blob); }
      else if (removeImage) row.image_url = null;
      if (id) Object.assign(db.sponsors.find((s) => s.id === id), row);
      else db.sponsors.push({ image_url: null, ...row, id: nextId(), created_at: new Date().toISOString() });
      save();
    },
    async setSponsorActive(id, active) { needAdmin(); db.sponsors.find((s) => s.id === id).active = active; save(); },
    async reorderSponsors(changes) { needAdmin(); for (const { id, sort_order } of changes) db.sponsors.find((s) => s.id === id).sort_order = sort_order; save(); },
    async deleteSponsor(s) { needAdmin(); db.sponsors = db.sponsors.filter((x) => x.id !== s.id); save(); },

    async subscribe(email) {
      await wait();
      db.subscribers = db.subscribers || [];
      if (db.subscribers.some((s) => s.email.toLowerCase() === email.toLowerCase())) return { already: true };
      db.subscribers.push({ id: nextId(), email, created_at: new Date().toISOString() });
      save();
      return { already: false };
    },
    async subscriberCount() { return 128 + (db.subscribers || []).length; },
    async listSubCompanies() {
      db.subCompanies = db.subCompanies || ['카카오', '토스', '우아한형제들'].map((name) => ({ id: nextId(), name, created_at: new Date().toISOString() }));
      return [...db.subCompanies];
    },
    async addSubCompany(name) {
      needAdmin(); await wait();
      db.subCompanies = db.subCompanies || [];
      if (db.subCompanies.some((c) => c.name === name)) throw new Error('이미 넣은 회사예요.');
      db.subCompanies.push({ id: nextId(), name, created_at: new Date().toISOString() }); save();
    },
    async deleteSubCompany(id) { needAdmin(); db.subCompanies = (db.subCompanies || []).filter((c) => c.id !== id); save(); },
    async listSubscribers() { needAdmin(); await wait(); return [...(db.subscribers || [])].sort((a, b) => b.created_at.localeCompare(a.created_at)); },
    async deleteSubscriber(id) { needAdmin(); db.subscribers = (db.subscribers || []).filter((s) => s.id !== id); save(); },
    async sendFeedback(row) { await wait(); db.feedback = (db.feedback || []).concat({ ...row, id: nextId(), created_at: new Date().toISOString() }); save(); },
    async listFeedback() { needAdmin(); await wait(); return [...(db.feedback || [])].sort((a, b) => b.created_at.localeCompare(a.created_at)); },
    async deleteFeedback(id) { needAdmin(); db.feedback = (db.feedback || []).filter((f) => f.id !== id); save(); },
    async lastNewsletter() { return null; },
    async sendTestMail() { throw new Error('메일 발송은 데모 모드에서는 쓸 수 없어요.'); },
    async generateTopic() { throw new Error('AI 문제 만들기는 데모 모드에서는 쓸 수 없어요.'); },

    async track(row) {
      db.events = (db.events || []).concat({ ...row, created_at: new Date().toISOString() }).slice(-3000);
      save();
    },
    async adminMetrics(days) { needAdmin(); await wait(); return aggregateMetrics(db.events || [], days); },
    async adminTimeline(hours) { needAdmin(); await wait(); return aggregateTimeline(db.events || [], hours); },
  };
}

/* =====================================================================
   앱 상태와 화면
   ===================================================================== */
let api;
const state = {
  view: 'today',          // today | archive | topic | admin
  me: null,
  topics: [],
  topicId: null,
  posts: [],
  sort: 'top',            // top | new
  expanded: new Set(),    // 펼친 본문
  openScores: new Set(),  // 세부 점수를 펼친 글
  openComments: new Set(),
  comments: {},           // postId -> comment[]
  replyTo: null,          // 답글 입력 중인 자리: { postId, rootId, nick }
  commentDrafts: {},      // 입력 칸 id -> 쓰던 댓글 (다시 그려도 남도록)
  draft: TEMPLATE,
  draftFile: null,
  draftPreview: null,
  diagram: null,          // 캔버스 그림 (dgNew())
  dgMode: 'canvas',       // canvas | image
  editingTopic: null,
  composing: false,       // 작성 폼 열림 여부
  composeMode: null,      // 작성 방식: null(고르는 화면) | write(직접 쓰기) | chat(AI와 대화하며 쓰기)
  chat: null,             // AI 대화: { topicId, log: [{ role: 'ai'|'me', text, choices, changes }], input, loading, error, ready, finishing, lastDraft }
  busy: false,
  review: null,           // AI 평가: { loading } | { result } | { error }
  metrics: null,          // 관리자 지표: { days, data, loading, error }
  timeline: null,         // 관리자 요청 모니터링: { hours, data, loading, error, only, failOnly }
  subEmail: '',           // 상단 공지에 쓰던 이메일
  subDone: false,         // 방금 구독함 (이번 방문 동안 고마움 표시)
  subCount: null,         // 구독자 수 (상단 공지에 표시)
  subCompanies: [],       // 구독 카드에 돌아가며 보일 회사 [{ id, name }]
  subCoIdx: 0,            // 지금 보이는 회사 순서
  subscribers: null,      // 관리자: { list, loading, error }
  feedback: null,         // 관리자: 받은 의견 { list, loading, error }
  sponsors: [],           // 켜진 스폰서 (관리자는 전부), sort_order 순
  editingSponsor: null,   // 관리자: 수정 중인 스폰서
  sponsorFile: null,      // 관리자: 새로 고른 이미지 { file, url }
  feed: [],               // 왼쪽 최근 활동 (글, 댓글), 최신순
};

/* ---------- 이용 기록 (관리자 지표용) ---------- */
// 브라우저마다 임의의 id 하나만 둔다. IP 나 기기 정보는 남기지 않는다.
const VISITOR_KEY = 'harusolgye-visitor';
// randomUUID 는 https 에서만 있으므로 없으면 난수 문자열로 대신한다
const randomId = () => crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
const visitorId = (() => {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) { id = randomId(); localStorage.setItem(VISITOR_KEY, id); }
    return id;
  } catch { return randomId(); }
})();
// 배포 직후 Vercel 이 미리 보기 화면을 찍으려고 띄우는 브라우저처럼 사람이 아닌 방문은 빼고 센다
const IS_BOT = navigator.webdriver || /headless|bot|crawl|spider|vercel|lighthouse|preview/i.test(navigator.userAgent);
// 관리자 본인의 사용은 지표에서 뺀다. 기록이 실패해도 화면에는 영향이 없다.
function track(type, path = null, extra = {}) {
  if (!api || state.me?.isAdmin || IS_BOT) return;
  api.track({ visitor_id: visitorId, type, path, ...extra }).catch(() => {});
}

const publishedTopics = () => state.topics.filter((t) => t.publish_date <= kstDate());
const currentTopic = () => state.topics.find((t) => t.id === state.topicId) || null;

// 화면을 옮길 때마다 주소를 history 에 쌓아 브라우저 뒤로 가기가 사이트 안에서 움직이게 한다.
// 뒤로/앞으로 가기(popstate)와 처음 열 때(boot)는 이미 그 주소에 있으므로 쌓지 않고 바꾸기만 한다.
let navReplace = false;
function go(view, topicId = null) {
  state.view = view;
  if (topicId != null) state.topicId = topicId;
  const hash = view === 'topic' ? `topic/${encodeURIComponent(state.topicId)}` : view === 'lesson' ? `learn/${encodeURIComponent(state.lessonId)}` : view;
  const url = view === 'today' ? location.pathname + location.search : '#' + hash;
  const same = url === (url.startsWith('#') ? location.hash : location.pathname + location.search + location.hash);
  // 팝업 칸 위에서 화면을 옮기면 그 칸을 새 화면으로 바꿔 쓴다 (팝업 칸이 history 에 남지 않게)
  const replace = navReplace || same || !!history.state?.popup;
  try { history[replace ? 'replaceState' : 'pushState'](null, '', url); } catch { /* frame may refuse */ }
  window.scrollTo({ top: 0 });
  render();
  track('view', '/' + view);
  if (view === 'admin' && state.me?.isAdmin) { loadMetrics(); loadTimeline(); loadSubscribers(); loadSubCompanies().then(renderSubscribers); loadFeedback(); refreshSponsors().then(() => { const w = $('.sponsor-rows-wrap'); if (w) w.outerHTML = sponsorRowsHtml(); }); }
}

async function refreshMe() { state.me = await api.me(); }
async function refreshTopics() { state.topics = await api.listTopics(); }
async function refreshPosts() {
  if (state.topicId == null) { state.posts = []; return; }
  state.posts = await api.listPosts(state.topicId);
  for (const id of state.openComments) state.comments[id] = await api.listComments(id);
  drawMissingDiagrams();
  aiScore.fill();
}

/* ---------- AI 백그라운드 작업 (그림, 점수) ---------- */
// 글마다 한 번 서버에서 만들어 저장하는 AI 결과를 동시 MAX 개씩 부탁하고, 오는 대로 그 글만 다시 그린다.
// 결과는 서버에 저장되므로 글마다 처음 본 한 사람만 기다리고, 그다음부터는 바로 보인다.
// needs(p): 아직 결과가 없는 글인지 / status(p): 서버 상태 / call(id): api 호출 / apply(p, r): 'done' 결과 반영
function aiJob({ needs, status, call, apply, fail }) {
  const job = { running: new Set(), queue: [], tries: {}, off: false, MAX: 2, RETRY_MS: 15000, TRIES: 5 };
  job.busy = (p) => needs(p) && !job.off && (job.running.has(p.id) || job.queue.includes(p.id) || status(p) === 'pending');
  job.fill = () => {
    if (job.off) return;
    for (const p of state.posts) {
      if (needs(p) && !job.running.has(p.id) && !job.queue.includes(p.id) && (job.tries[p.id] || 0) < job.TRIES) job.queue.push(p.id);
    }
    pump();
  };
  const pump = () => { while (!job.off && job.running.size < job.MAX && job.queue.length) run(job.queue.shift()); };
  async function run(id) {
    job.running.add(id);
    job.tries[id] = (job.tries[id] || 0) + 1;
    let retry = false;
    try {
      const r = await call(id);
      const p = state.posts.find((x) => x.id === id);
      if (p && r.status === 'done') apply(p, r);
      else if (p && r.status === 'failed') fail(p);
      retry = r.status === 'pending';  // 다른 사람이 맡아 하는 중이면 잠시 뒤 결과를 받으러 다시 온다
    } catch (e) {
      // 서버 설정 전(503)이나 DB 변경 전이면 이번 방문 동안은 더 부르지 않는다
      if (e.status === 503 || e.status === 500 || e.status === 400) job.off = true;
      else retry = true;
    }
    job.running.delete(id);
    if (retry && job.tries[id] < job.TRIES) setTimeout(() => { if (state.posts.some((p) => p.id === id)) job.fill(); }, job.RETRY_MS);
    else if (retry) { const p = state.posts.find((x) => x.id === id); if (p) fail(p); }
    rerenderPost(id);
    pump();
  }
  return job;
}

// 다이어그램 없이 글만 있는 답안은 AI 에게 그림을 부탁한다
const aiDraw = aiJob({
  // 그림 없는 글은 붙여 보여 줄 그림을, 이미지로 올린 글(캔버스 데이터 없음)은 시뮬레이션에 쓸 그림을 만든다
  needs: (p) => !p.diagram && !p.ai_diagram && p.ai_diagram_status !== 'failed' && (!!p.image_url || !!meaningful(p.content || '')),
  status: (p) => p.ai_diagram_status,
  call: (id) => api.drawDiagram(id),
  apply: (p, r) => { p.ai_diagram = r.diagram; p.ai_diagram_status = 'done'; },
  fail: (p) => { p.ai_diagram_status = 'failed'; },
});
const isDrawing = aiDraw.busy;
const drawMissingDiagrams = aiDraw.fill;

// 올라온 글마다 AI 가 한 번 채점한다. 예시 답안은 채점하지 않는다.
const aiScore = aiJob({
  needs: (p) => !p.is_sample && p.ai_score == null && p.ai_review_status !== 'failed' && !!meaningful(p.content || ''),
  status: (p) => p.ai_review_status,
  call: (id) => api.scorePost(id),
  apply: (p, r) => { p.ai_score = r.score; p.ai_review = r.review; p.ai_review_status = 'done'; },
  fail: (p) => { p.ai_review_status = 'failed'; },
});

// 입력 중인 글이나 스크롤이 날아가지 않게 해당 글의 그림 자리만 바꾼다
function rerenderPost(id) {
  const box = document.getElementById(`post-${id}`);
  const p = state.posts.find((x) => x.id === id);
  if (!box || !p) return;
  box.querySelector('.post-fig')?.replaceWith(htmlNode(postFigHtml(p)));
  box.querySelector('.post-score')?.replaceWith(htmlNode(postScoreHtml(p)));
  box.querySelector('.score-detail')?.replaceWith(htmlNode(scoreDetailHtml(p)));
}
const htmlNode = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

/* ---------- header ---------- */
function renderChrome() {
  // 관리자 페이지는 맨 아래 링크로 들어간다
  const items = [['today', '오늘의 문제'], ['archive', '지난 문제'], ['learn', '학습']];
  const active = state.view === 'topic' ? 'archive' : state.view === 'lesson' ? 'learn' : state.view;
  $('#nav').innerHTML = items.map(([v, label]) => `<button type="button" data-nav="${v}" ${active === v ? 'aria-current="page"' : ''}>${label}</button>`).join('')
    + '<button type="button" class="nav-feedback" data-act="feedback">개발자 혼내러가기</button>';
  $('#who').innerHTML = !state.me
    ? `<button class="btn ghost small" type="button" data-act="nickname">닉네임 정하기</button>`
    : state.me.isAdmin
      ? `<span class="chip">관리자</span><span class="name">${esc(state.me.nickname)}</span><button class="btn ghost small" type="button" data-act="logout">로그아웃</button>`
      : `<button class="btn ghost small" type="button" data-act="nickname" aria-label="닉네임 바꾸기"><span class="avatar" aria-hidden="true">${initial(state.me.nickname)}</span><span class="name">${esc(state.me.nickname)}</span></button>`;
  const moved = MOVED
    ? `<div class="move-banner" role="status"><strong>사이트 주소가 바뀌었어요</strong><span>문제와 올린 설계는 그대로예요. 닉네임만 새 주소에서 다시 정해 주세요.</span><a class="btn small primary" href="${NEW_SITE}/${location.hash}">새 주소로 가기</a></div>`
    : '';
  const notice = state.subDone
    ? `<div class="notice" role="status"><span class="chip">구독</span><div class="notice-body"><strong>이메일을 남겼어요</strong><span>매일 올라오는 설계 문제를 ${esc(state.subDone)}(으)로 보내 드릴게요.</span></div><button class="btn ghost small" type="button" data-act="dismiss-notice" aria-label="공지 닫기">✕</button></div>`
    : noticeClosed || state.me?.isAdmin ? ''
    : `<div class="notice subscribe" role="region" aria-label="이메일 구독"><span class="chip">NEW</span><div class="notice-body"><strong>매일 올라오는 설계 문제를 이메일로 받고 싶다면 이메일을 남겨주세요!</strong>
        <form class="sub-form" id="sub-form"><input type="email" id="sub-email" required maxlength="254" placeholder="name@example.com" autocomplete="email" aria-label="이메일" value="${esc(state.subEmail)}"><button class="btn small primary" type="submit">받아보기</button></form>
        <span class="sub-note">${state.subCount >= SUB_COUNT_MIN ? `지금 <b>${fmtNum(state.subCount)}명</b>이 매일 아침 이메일로 설계 문제를 받고 있어요 · ` : ''}문제 발송에만 써요.</span>${subCompaniesHtml()}</div><button class="btn ghost small" type="button" data-act="dismiss-notice" aria-label="공지 닫기">✕</button></div>`;
  // 이메일을 쓰는 중에 화면이 다시 그려져도 입력 위치를 지킨다
  const typingEmail = document.activeElement?.id === 'sub-email';
  $('#banner').innerHTML = moved + notice + (DEMO
    ? `<div class="demo-banner"><strong>데모 모드</strong><span>데이터는 이 브라우저에만 저장돼요. 관리자 페이지는 맨 아래 링크에서 코드 <b class="mono">${esc(CONFIG.DEMO_ADMIN_CODE)}</b>로 들어갈 수 있어요.</span><button class="btn small" type="button" data-act="reset-demo">예시 데이터로 되돌리기</button></div>`
    : '');
  if (typingEmail) $('#sub-email')?.focus();
}

function subCompaniesHtml() {
  const list = state.subCompanies;
  if (!list.length) return '';
  const name = list[state.subCoIdx % list.length].name;
  return `<span class="sub-companies"><b class="sub-co">${esc(name)}</b>에 다니는 분들도 받아보고 있어요</span>`;
}
// 인프런처럼 회사 이름만 돌아가며 바꾼다. 입력 중인 이메일을 건드리지 않게 글자만 고친다.
async function loadSubCompanies() {
  try { state.subCompanies = shuffle(await api.listSubCompanies()); } catch { state.subCompanies = []; }
  state.subCoIdx = 0;
  renderChrome();
}
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
setInterval(() => {
  const el = $('.sub-co');
  if (!el || state.subCompanies.length < 2 || document.visibilityState !== 'visible') return;
  state.subCoIdx = (state.subCoIdx + 1) % state.subCompanies.length;
  el.classList.remove('swap');
  void el.offsetWidth; // 애니메이션을 다시 시작
  el.textContent = state.subCompanies[state.subCoIdx].name;
  el.classList.add('swap');
}, SUB_CO_MS);

/* ---------- topic sheet ---------- */
const myPost = () => state.me && state.posts.find((p) => p.user_id === state.me.id && !p.is_sample);

function sheetHtml(topic, { isToday }) {
  const d = topic.publish_date;
  const action = myPost() ? `<span class="mine-note">이미 설계를 올렸어요 · 다시 쓰려면 내 글을 삭제해 주세요</span>` : '';
  const chip = isToday ? '<span class="chip">오늘의 문제</span>' : '<span class="chip past">지난 문제</span>';
  return `
  <section class="sheet" aria-labelledby="topic-title">
    <div class="sheet-meta">${chip}<span class="mono">${fmtDate(d)} (${weekday(d)}) · DAY ${dayOfYear(d)}</span>${bookmarkBtn(topic)}</div>
    <h1 id="topic-title">${esc(topic.title)}</h1>
    <p class="desc">${esc(topic.description)}</p>
    <div class="foot"><span class="count">지금까지 <b class="mono">${state.posts.filter((p) => !p.is_sample).length}</b>명이 설계를 올렸어요</span>${action}</div>
  </section>`;
}

const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" stroke-width="1.8" stroke-linejoin="round"/></svg>';
function bookmarkBtn(topic) {
  const on = isBookmarked(topic.id);
  return `<button class="bookmark-btn" type="button" data-act="bookmark" data-id="${topic.id}" aria-pressed="${on}" aria-label="즐겨찾기" title="${on ? '즐겨찾기에서 빼기' : '즐겨찾기'}">${STAR}</button>`;
}

/* ---------- composer ---------- */
const PENCIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';

/* 화면을 밀어내지 않도록 떠 있는 버튼 → 떠 있는 작성 시트로 연다.
   시트를 처음 열면 직접 쓰기 / AI와 대화하며 쓰기 중 하나를 고르고, 쓰는 중에도 위에서 바꿀 수 있다.
   두 방식은 같은 글(state.draft)과 같은 캔버스(state.diagram)를 쓴다. */
function composerHtml(topic) {
  if (myPost()) return '';
  if (!state.composing) return `<button class="btn primary fab" type="button" data-act="compose" aria-label="설계 작성하기">${PENCIL}<span>설계 작성하기</span></button>`;
  const mode = state.composeMode;
  const seg = mode ? `<div class="seg compose-modes" role="group" aria-label="작성 방식">
      <button type="button" data-act="compose-mode" data-mode="chat" aria-pressed="${mode === 'chat'}">AI와 대화</button>
      <button type="button" data-act="compose-mode" data-mode="write" aria-pressed="${mode === 'write'}">직접 쓰기</button>
    </div>` : '';
  const body = !mode ? composePickHtml() : mode === 'chat' ? chatComposeHtml() : writeComposeHtml();
  return `
  <div class="overlay compose-overlay" data-act="backdrop-compose">
  <section class="panel compose-sheet${mode === 'chat' ? ' wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="composer-title">
    <div class="compose-head">
      <h2 id="composer-title">내 설계 올리기</h2>
      ${seg}
      <button class="btn ghost small" type="button" data-act="cancel-compose" aria-label="닫기" ${state.busy ? 'disabled' : ''}>✕</button>
    </div>
    <details class="compose-ref"><summary>문제 다시 보기 · ${esc(topic.title)}</summary><p>${esc(topic.description)}</p></details>
    ${body}
  </section>
  </div>`;
}

function composePickHtml() {
  return `
    <p class="hint">어떻게 쓸지 골라 주세요. 쓰는 중에도 위에서 바꿀 수 있어요.</p>
    <div class="compose-pick">
      <button class="pick-card" type="button" data-act="compose-mode" data-mode="chat">
        <span class="pick-badge">새 기능</span>
        <b>AI와 대화하며 쓰기</b>
        <span>AI가 면접관처럼 하나씩 물어봐요. 답할 때마다 아키텍처 그림이 같이 바뀌고, 끝나면 글로 정리해 줘요.</span>
      </button>
      <button class="pick-card" type="button" data-act="compose-mode" data-mode="write">
        <b>직접 쓰기</b>
        <span>템플릿에 맞춰 글을 쓰고, 캔버스에 직접 그리거나 이미지를 올려요.</span>
      </button>
    </div>`;
}

function writeComposeHtml() {
  return `
    <p class="hint">정답은 없어요. 무엇을 고르고 무엇을 포기했는지가 핵심이에요. 빈 칸은 지워도 됩니다.</p>
    <form class="composer-grid" id="composer">
      ${state.me
        ? `<p class="mine-note">작성자 <b>${esc(state.me.nickname)}</b>${state.me.isAdmin ? '' : ' <button class="btn ghost small" type="button" data-act="nickname">바꾸기</button>'}</p>`
        : `<div class="field"><label for="post-nick">닉네임 <span class="sub">가입 없이 이 브라우저에서 계속 쓰여요</span></label><input type="text" id="post-nick" maxlength="20" placeholder="예: 누누" autocomplete="nickname" value="${esc(state.draftNick || '')}"></div>`}
      <div class="field">
        <label for="post-content">설계 설명</label>
        <textarea id="post-content" name="content" spellcheck="false">${esc(state.draft)}</textarea>
      </div>
      ${dgShellHtml()}
      ${reviewHtml()}
      <div class="actions">
        <span class="note">한 문제에 한 번 올릴 수 있어요</span>
        <button class="btn ghost" type="button" data-act="cancel-compose" ${state.busy ? 'disabled' : ''}>닫기</button>
        <button class="btn primary" type="submit" ${state.busy ? 'disabled' : ''}>${state.busy ? '올리는 중…' : '설계 올리기'}</button>
      </div>
    </form>`;
}

/* ---------- AI와 대화하며 쓰기 ---------- */
// 대화는 저장하지 않는다. 그림은 캔버스(state.diagram)에 바로 그리고, '설계 올리기'를 누르면 대화를 글로 정리해 그림과 함께 바로 올린다.
function chatStart() {
  const t = currentTopic();
  state.chat = {
    topicId: state.topicId, input: '', loading: false, error: null, ready: false, finishing: false, lastDraft: null,
    log: [{
      role: 'ai',
      text: `'${t?.title || '오늘의 문제'}' 설계를 같이 정리해 볼게요. 제가 하나씩 여쭤보면 편하게 답해 주세요. 답할 때마다 그림을 같이 그려 드려요.\n\n먼저 규모부터 정해 볼까요? 사용자 수나 초당 요청 수, 읽기와 쓰기 중 어느 쪽이 많은지 알려 주세요.`,
      choices: ['하루 100만 명 정도, 읽기가 훨씬 많아요', '잘 모르겠어요. 흔한 가정을 알려 주세요'],
    }],
  };
}

const CHANGE_LABEL = { add: '+', del: '−', edit: '수정' };
function chatLogHtml() {
  const c = state.chat;
  const last = c.log.length - 1;
  const items = c.log.map((m, i) => {
    if (m.role === 'me') return `<div class="chat-msg me"><p>${esc(m.text)}</p></div>`;
    const changes = (m.changes || []).slice(0, 8);
    const canPick = i === last && !c.loading && !c.finishing && m.choices?.length;
    // 방금 스트리밍으로 받은 답(m.fade)은 남은 문장과 그림 변경·답 후보까지 차례로 나타난다
    const fade = m.fade || noFade;
    return `<div class="chat-msg ai">
      <span class="chat-ava" aria-hidden="true">AI</span>
      <div class="chat-body">
        <p>${m.fade ? fadeText(fade, 'r', m.text, true) : esc(m.text)}</p>
        ${changes.length ? `<button class="chat-changes" type="button" data-act="chat-see-canvas" title="그림에서 보기" aria-label="그림에서 바뀐 것 보기"${fade('chg')}>${changes.map((x) => `<span class="chg ${x.op}">${CHANGE_LABEL[x.op]} ${esc(x.label)}</span>`).join('')}</button>` : ''}
        ${canPick ? `<div class="chat-choices"${fade('pick')}>${m.choices.map((t) => `<button class="btn small" type="button" data-act="chat-choice" data-text="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
      </div>
    </div>`;
  }).join('');
  // 답이 만들어지는 중이면 끝난 문장부터 한 줄씩 보여 주고, 아직 한 문장도 없으면 점 세 개
  const streamed = c.loading && c.fade ? fadeText(c.fade, 'r', c.partial, false) : '';
  const wait = !c.loading ? '' : `<div class="chat-msg ai"><span class="chat-ava" aria-hidden="true">AI</span><div class="chat-body">${streamed
    ? `<p class="chat-streaming">${streamed}</p>`
    : '<p class="chat-typing" aria-label="답을 쓰는 중"><i></i><i></i><i></i></p>'}</div></div>`;
  const err = c.error ? `<div class="chat-err" role="alert"><span>${esc(c.error)}</span><button class="btn small" type="button" data-act="chat-retry">다시 보내기</button></div>` : '';
  return items + wait + err;
}

function chatFinishLabel() {
  const c = state.chat;
  return !c.finishing ? '설계 올리기' : c.step === 'post' ? '올리는 중…' : '글로 정리하는 중…';
}

function chatComposeHtml() {
  const c = state.chat;
  const answered = c.log.some((m) => m.role === 'me');
  return `
    <div class="chat-layout">
      <div class="chat-col">
        <div class="chat-log" id="chat-log" aria-live="polite">${chatLogHtml()}</div>
        <form class="chat-form" id="chat-form">
          <textarea id="chat-input" aria-label="답 적기" rows="2" maxlength="1500" placeholder="답을 적어 주세요 · Enter로 보내기, Shift+Enter로 줄바꿈">${esc(c.input)}</textarea>
          <button class="btn primary small" type="submit" ${c.loading || c.finishing ? 'disabled' : ''}>보내기</button>
        </form>
      </div>
      <div class="chat-canvas">${dgShellHtml({ tabs: false })}</div>
    </div>
    <div class="actions">
      <span class="note">그림은 직접 고쳐도 돼요. 다음 답부터 AI가 고친 그림을 보고 이어 가요.</span>
      <button class="btn ghost" type="button" data-act="chat-reset" ${c.loading || c.finishing || !answered ? 'disabled' : ''}>처음부터</button>
      <button class="btn ${c.ready ? 'primary' : ''}" type="button" data-act="chat-finish" ${c.loading || c.finishing || !answered ? 'disabled' : ''}>${chatFinishLabel()}</button>
    </div>`;
}

// 대화 칸만 다시 그린다 (입력 중인 글과 캔버스를 건드리지 않도록)
function renderChat() {
  const log = $('#chat-log');
  if (!log || !state.chat) return;
  const c = state.chat, busy = c.loading || c.finishing, answered = c.log.some((m) => m.role === 'me');
  log.innerHTML = chatLogHtml();
  log.scrollTop = log.scrollHeight;
  const send = $('#chat-form [type="submit"]'); if (send) send.disabled = busy;
  const fin = $('[data-act="chat-finish"]');
  if (fin) { fin.disabled = busy || !answered; fin.textContent = chatFinishLabel(); fin.classList.toggle('primary', !!c.ready); }
  const reset = $('[data-act="chat-reset"]'); if (reset) reset.disabled = busy || !answered;
}

const dgForAi = () => ({
  nodes: state.diagram.nodes.map((n) => ({ id: n.id, type: n.type, kind: n.kind, label: n.label, dup: !!n.dup })),
  edges: state.diagram.edges.map((e) => ({ from: e.from, to: e.to, label: e.label || '', async: !!e.async })),
});
const chatPayload = (extra = {}) => {
  const t = currentTopic();
  return { topic: { title: t.title, description: t.description }, messages: state.chat.log.map((m) => ({ role: m.role, text: m.text })), diagram: dgForAi(), ...extra };
};

async function chatSend(text) {
  const c = state.chat;
  text = String(text || '').trim();
  if (!c || !text || c.loading || c.finishing) return;
  c.log.push({ role: 'me', text });
  c.input = '';
  const input = $('#chat-input'); if (input) input.value = '';
  return chatTurn();
}

async function chatTurn() {
  const c = state.chat;
  if (!c || !currentTopic()) return;
  c.loading = true; c.error = null; c.partial = ''; c.fade = fader(); renderChat();
  const started = performance.now();
  const paint = onNextFrame(renderChat);
  try {
    const r = await api.interview(chatPayload(), (p) => {
      if (typeof p.reply === 'string' && p.reply !== c.partial && state.chat === c) { c.partial = p.reply; paint(); }
    });
    track('ai_interview', 'turn', { status: 200, duration_ms: Math.round(performance.now() - started) });
    const { fresh, changes } = dgMutate(() => dgApplyAi(r));
    c.log.push({ role: 'ai', text: r.reply, choices: r.choices || [], changes, fade: c.fade });
    c.ready = c.ready || !!r.ready;
    dgFlash(fresh);
  } catch (e) {
    track('ai_interview', 'turn', { status: e.status || 500, duration_ms: Math.round(performance.now() - started) });
    c.error = friendlyError(e);
  }
  c.loading = false; c.partial = ''; c.fade = null;
  renderChat();
  if ($('#dg-svg')) dgRender();
  $('#chat-input')?.focus({ preventScroll: true });
}

// 지금 글(content)과 그림을 올리고 글쓰기 상태를 비운다. 직접 쓰기 제출과 AI 대화의 '설계 올리기'가 같이 쓴다.
async function publishDraft(content) {
  const canvas = state.dgMode !== 'image' && state.diagram.nodes.length;
  const file = canvas ? await dgExportPng() : state.dgMode === 'image' ? state.draftFile : null;
  await api.createPost(state.topicId, content, file, canvas ? dgSaveShape(state.diagram) : null);
  track('post_create');
  updateFeed();
  if (state.draftPreview?.startsWith('blob:')) URL.revokeObjectURL(state.draftPreview);
  state.draft = TEMPLATE; state.draftFile = null; state.draftPreview = null; state.composing = false;
  state.diagram = dgNew(); dgResetHistory(); state.dgMode = 'canvas'; state.review = null; state.composeMode = null; state.chat = null;
  await refreshPosts(); await refreshTopics();
  state.sort = 'new';
  toast('설계를 올렸어요. 다른 사람들의 답도 둘러보세요');
}

// AI 대화의 '설계 올리기': 대화를 글로 정리해 그림과 함께 바로 올린다.
// 닉네임이 없으면 먼저 정하게 한 뒤 이어서 올린다 (정리 요청 전에 막아 토큰을 헛쓰지 않게).
async function chatFinish() {
  const c = state.chat;
  if (!c || c.loading || c.finishing) return;
  if (!state.me) return openNickname(() => chatFinish());
  c.finishing = true; c.step = 'write'; renderChat();
  const started = performance.now();
  let content = null;
  try {
    const r = await api.interview(chatPayload({ finish: true }));
    track('ai_interview', 'finish', { status: 200, duration_ms: Math.round(performance.now() - started) });
    content = r.content; c.lastDraft = r.content;
  } catch (e) {
    track('ai_interview', 'finish', { status: e.status || 500, duration_ms: Math.round(performance.now() - started) });
    c.finishing = false; renderChat();
    return toast(friendlyError(e));
  }
  c.step = 'post'; renderChat();
  try {
    state.dgMode = 'canvas';
    await publishDraft(content);
    render();
  } catch (e) {
    // 올리기만 실패하면 정리한 글을 직접 쓰기로 옮겨, 다시 올릴 수 있게 둔다
    state.draft = content; state.review = null; state.composeMode = 'write'; c.finishing = false;
    render();
    toast(`${friendlyError(e)} · 정리한 글은 남겨 뒀어요`);
  }
}

/* ---------- AI 평가 ---------- */
function reviewHtml() {
  const r = state.review;
  const loading = !!r?.loading;
  const head = `
    <div class="ai-head">
      <div class="ai-title"><b>AI 평가</b><span>올리기 전에 점수와 피드백을 받아볼 수 있어요. 이 결과는 나에게만 보이고, 올린 글에는 AI 점수가 따로 매겨져요.</span></div>
      <button class="btn small" type="button" data-act="ai-review" ${loading || state.busy ? 'disabled' : ''}>${loading ? '평가하는 중…' : r?.result ? '다시 평가받기' : 'AI 평가 받기'}</button>
    </div>`;
  let body = '';
  // 평가가 만들어지는 중이면 다 쓰인 항목만(r.partial) 같은 모양으로, 한 줄씩 나타나게 보여 준다.
  // 어떤 항목이 다 쓰였는지는 그 뒤 항목이 시작됐는지로 안다.
  const x = r?.result || (loading && r.partial);
  if (r?.error) body = `<p class="err" role="alert">${esc(r.error)}</p>`;
  else if (x) {
    const done = !!r.result, fade = r.fade || noFade;
    const arr = (v) => (Array.isArray(v) ? v : []);
    const num = (v) => (Number.isFinite(v) ? v : null);
    const upto = (items, more) => items.filter((_, i) => done || more || i < items.length - 1);
    const crits = upto(arr(x.criteria).filter((c) => c?.name), x.strengths !== undefined);
    const strs = upto(arr(x.strengths).filter((s) => typeof s === 'string' && s), x.improvements !== undefined);
    const fixes = upto(arr(x.improvements).filter((s) => typeof s === 'string' && s), false);
    const list = (key, items) => `<ul>${items.map((s, i) => `<li${fade(key + i)}>${esc(s)}</li>`).join('')}</ul>`;
    const score = num(x.score);
    body = score == null ? '' : `
      <div class="ai-score"><b class="mono"${fade('score')}>${score}</b><span${fade('score')}>/ 100</span><p>${fadeText(fade, 'sum', x.summary, done || x.criteria !== undefined)}</p></div>
      <div class="ai-criteria">${crits.map((c) => `
        <div class="ai-crit"${fade('c' + c.name)}>
          <div class="ai-crit-head"><span>${esc(c.name)}</span><b class="mono">${num(c.score) ?? '–'}<small>/10</small></b></div>
          <div class="ai-bar" aria-hidden="true"><i style="width:${(num(c.score) ?? 0) * 10}%"></i></div>
          <p>${esc(c.comment)}</p>
        </div>`).join('')}</div>
      ${strs.length ? `<div class="ai-list good"><h4${fade('good')}>잘한 점</h4>${list('g', strs)}</div>` : ''}
      ${fixes.length ? `<div class="ai-list fix"><h4${fade('fix')}>더 좋아질 수 있는 점</h4>${list('f', fixes)}</div>` : ''}`;
  }
  if (loading && !body) body = '<p class="ai-wait">글과 다이어그램을 읽고 있어요. 보통 20~40초 걸려요.</p>';
  return `<section class="ai-review" aria-live="polite" aria-busy="${loading}">${head}${body}</section>`;
}
// 평가 칸만 다시 그린다 (스트리밍 중에 글쓰기 화면 전체를 다시 그리지 않도록)
function renderReview() {
  const el = $('.ai-review');
  if (el) el.outerHTML = reviewHtml();
}

async function runReview() {
  const topic = currentTopic();
  if (!topic || state.review?.loading) return;
  state.draft = $('#post-content')?.value ?? state.draft;
  const content = state.draft.trim();
  if (!meaningful(content)) return toast('설계 내용을 한 줄 이상 적은 뒤 평가받을 수 있어요.');
  const nickname = $('#post-nick')?.value.trim().slice(0, 20);
  if (!state.me && !nickname) { $('#post-nick')?.focus(); return toast('닉네임을 먼저 입력해 주세요.'); }
  state.review = { loading: true }; render();
  let started = 0;
  try {
    if (!state.me) { await api.ensureUser(nickname); await refreshMe(); }
    const file = state.dgMode === 'image' ? state.draftFile : await dgExportPng();
    let image = null;
    if (file) { const { blob } = await prepareImage(file, { max: 1400 }); image = await blobToDataURL(blob); }
    started = performance.now();
    const ask = state.review;
    ask.fade = fader();
    const paint = onNextFrame(renderReview);
    const result = await api.review({ topic: { title: topic.title, description: topic.description }, content, image }, (p) => {
      if (state.review === ask) { ask.partial = p; paint(); }
    });
    track('ai_review', null, { status: 200, duration_ms: Math.round(performance.now() - started) });
    state.review = { result, fade: ask.fade };
  } catch (e) {
    if (started) track('ai_review', null, { status: e.status || 500, duration_ms: Math.round(performance.now() - started) });
    state.review = { error: friendlyError(e) };
  }
  render();
}

/* =====================================================================
   설계 캔버스: 컴포넌트 카드를 추가하고, 끌어 옮기고, 화살표로 잇는다.
   다 그린 그림은 올릴 때 PNG로 바뀌어 기존 이미지 첨부 자리에 들어간다.
   ===================================================================== */
const DG_TYPES = [
  { type: 'client', name: '클라이언트', kind: 'edge' },
  { type: 'dns', name: 'DNS', kind: 'edge' },
  { type: 'cdn', name: 'CDN', kind: 'edge' },
  { type: 'lb', name: '로드 밸런서', kind: 'edge' },
  { type: 'gateway', name: 'API 게이트웨이', kind: 'edge' },
  { type: 'api', name: 'API 서버', kind: 'compute' },
  { type: 'auth', name: '인증 서버', kind: 'compute' },
  { type: 'ws', name: 'WebSocket 서버', kind: 'compute' },
  { type: 'worker', name: '워커', kind: 'compute' },
  { type: 'batch', name: '배치/스케줄러', kind: 'compute' },
  { type: 'redis', name: 'Redis', kind: 'memory' },
  { type: 'cache', name: '분산 캐시', kind: 'memory' },
  { type: 'local', name: '로컬 캐시', kind: 'memory' },
  { type: 'mysql', name: 'MySQL', kind: 'store' },
  { type: 'sql', name: 'SQL DB', kind: 'store' },
  { type: 'replica', name: '읽기 복제본', kind: 'store' },
  { type: 'nosql', name: 'NoSQL', kind: 'store' },
  { type: 'blob', name: 'Blob Store', kind: 'store' },
  { type: 'search', name: '검색 엔진', kind: 'store' },
  { type: 'dw', name: '데이터 웨어하우스', kind: 'store' },
  { type: 'kafka', name: 'Kafka', kind: 'queue' },
  { type: 'queue', name: '메시지 큐', kind: 'queue' },
  { type: 'ext', name: '외부 API', kind: 'external' },
  { type: 'push', name: '푸시 알림', kind: 'external' },
  { type: 'monitor', name: '모니터링', kind: 'external' },
];
// 직접 추가한 카드는 type 'custom' 에 종류(kind)를 따로 들고 있다
const DG_KIND_LABEL = { edge: '진입점', compute: '서버', memory: '캐시', store: '저장소', queue: '큐', external: '외부' };
const DG_KIND = {
  edge:     { fill: '#e8f8f0', stroke: '#03965a', chip: '#03b26c' },
  compute:  { fill: '#ffffff', stroke: '#333d4b', chip: '#4e5968' },
  memory:   { fill: '#fff0f1', stroke: '#e0323f', chip: '#f04452' },
  store:    { fill: '#e8f3ff', stroke: '#1b64da', chip: '#3182f6' },
  queue:    { fill: '#fff3e0', stroke: '#d97a00', chip: '#fe9800' },
  external: { fill: '#f2f4f6', stroke: '#8b95a1', chip: '#8b95a1', dashed: true },
};
const DG = { NODE_H: 58, MIN_W: 124, MAX_W: 220, GRID: 8, H_WIDE: 440, H_NARROW: 380, H_MAX: 1100, BLUE: '#3182f6', INK: '#191f28', MUTED: '#6b7684' };
const DG_FONT = '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

const dgType = (t) => DG_TYPES.find((x) => x.type === t) || DG_TYPES.find((x) => x.type === 'api');
const dgNodeType = (n) => (n.type === 'custom'
  ? { type: 'custom', name: DG_KIND_LABEL[n.kind] || DG_KIND_LABEL.compute, kind: DG_KIND[n.kind] ? n.kind : 'compute' }
  : dgType(n.type));
const dgNew = () => ({ nodes: [], edges: [], seq: 0 });
const dgView = { w: 600, h: DG.H_WIDE, sel: null, connectFrom: null, drag: null, ro: null, customOpen: false, customKind: 'compute', customName: '', typing: null };

/* ---------- 되돌리기 / 다시 하기 ---------- */
const dgHist = { past: [], future: [] };
const dgSnapshot = () => JSON.stringify(state.diagram);
function dgRecord(snap = dgSnapshot()) {
  dgHist.past.push(snap);
  if (dgHist.past.length > 100) dgHist.past.shift();
  dgHist.future = [];
}
// 그림을 바꾸는 동작을 감싸서, 실제로 바뀌었을 때만 되돌리기 한 단계로 남긴다
function dgMutate(fn) {
  if (dgView.sim?.host === 'canvas') dgSimClose();
  const before = dgSnapshot();
  const out = fn();
  if (dgSnapshot() !== before) dgRecord(before);
  return out;
}
function dgStep(from, to) {
  if (!from.length || dgView.sim?.host === 'canvas') return;
  to.push(dgSnapshot());
  state.diagram = JSON.parse(from.pop());
  dgView.sel = null; dgView.connectFrom = null;
  dgRender();
}
const dgUndo = () => dgStep(dgHist.past, dgHist.future);
const dgRedo = () => dgStep(dgHist.future, dgHist.past);
function dgResetHistory() { dgHist.past = []; dgHist.future = []; }
function dgRenderHistory() {
  const u = $('[data-dg-act="undo"]'), r = $('[data-dg-act="redo"]');
  if (u) u.disabled = !dgHist.past.length;
  if (r) r.disabled = !dgHist.future.length;
}

function dgTextWidth(s, size) {
  let w = 0;
  for (const ch of String(s)) w += ch.charCodeAt(0) > 255 ? size * 1.02 : size * 0.6;
  return w;
}
function dgNodeW(n) {
  const t = dgNodeType(n);
  const w = Math.max(dgTextWidth(n.label, 14), n.label !== t.name ? dgTextWidth(t.name, 11) : 0) + 36;
  return Math.round(Math.min(DG.MAX_W, Math.max(DG.MIN_W, w)));
}
function dgClip(s, maxW, size) {
  if (dgTextWidth(s, size) <= maxW) return s;
  let out = '';
  for (const ch of s) { if (dgTextWidth(out + ch + '…', size) > maxW) break; out += ch; }
  return out + '…';
}
const dgSnap = (v) => Math.round(v / DG.GRID) * DG.GRID;
const dgFind = (id) => state.diagram.nodes.find((n) => n.id === id);

function dgBorderPoint(n, toward) {
  const w = dgNodeW(n), h = DG.NODE_H;
  const cx = n.x + w / 2, cy = n.y + h / 2, dx = toward.x - cx, dy = toward.y - cy;
  if (!dx && !dy) return { x: cx, y: cy };
  const t = Math.min(Math.abs((w / 2 + 4) / (dx || 1e-9)), Math.abs((h / 2 + 4) / (dy || 1e-9)));
  return { x: cx + dx * t, y: cy + dy * t };
}
const dgCenter = (n) => ({ x: n.x + dgNodeW(n) / 2, y: n.y + DG.NODE_H / 2 });

/* ---------- SVG markup (편집 화면과 내보내기에서 같이 씀) ---------- */
function dgEdgeGeom(e, d) {
  const a = d.nodes.find((n) => n.id === e.from), b = d.nodes.find((n) => n.id === e.to);
  if (!a || !b) return null;
  let p = dgBorderPoint(a, dgCenter(b)), q = dgBorderPoint(b, dgCenter(a));
  // 곡선(2차 베지어)의 한 점. 직선이면 조절점이 가운데라 그대로 직선이 된다
  const geom = (p, q, c) => {
    const at = (t) => ({ x: (1 - t) ** 2 * p.x + 2 * (1 - t) * t * c.x + t * t * q.x, y: (1 - t) ** 2 * p.y + 2 * (1 - t) * t * c.y + t * t * q.y });
    const m = at(0.5);
    return { p, q, c, at, mx: m.x, my: m.y, path: `M${p.x} ${p.y}Q${c.x} ${c.y} ${q.x} ${q.y}` };
  };
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  if (d.edges.some((o) => o.from === e.to && o.to === e.from)) {
    const len = Math.hypot(q.x - p.x, q.y - p.y) || 1, ox = -(q.y - p.y) / len * 7, oy = (q.x - p.x) / len * 7;
    p = { x: p.x + ox, y: p.y + oy }; q = { x: q.x + ox, y: q.y + oy };
    return geom(p, q, mid(p, q));
  }
  // 곧은 선이 다른 카드를 지나가면, 옆으로 휘어 카드를 피하는 곡선을 찾아 본다
  const boxes = d.nodes.filter((n) => n !== a && n !== b).map((n) => ({ x: n.x - 6, y: n.y - 6, r: n.x + dgNodeW(n) + 6, b: n.y + DG.NODE_H + 6 }));
  const blocked = (g) => {
    for (let i = 1; i < 24; i++) { const pt = g.at(i / 24); if (boxes.some((o) => pt.x > o.x && pt.x < o.r && pt.y > o.y && pt.y < o.b)) return true; }
    return false;
  };
  const straight = geom(p, q, mid(p, q));
  if (!boxes.length || !blocked(straight)) return straight;
  const ca = dgCenter(a), cb = dgCenter(b), m = mid(ca, cb);
  const len = Math.hypot(cb.x - ca.x, cb.y - ca.y) || 1, nx = -(cb.y - ca.y) / len, ny = (cb.x - ca.x) / len;
  for (const off of [50, -50, 90, -90, 140, -140, 200, -200]) {
    const c = { x: m.x + nx * off, y: m.y + ny * off };
    const g = geom(dgBorderPoint(a, c), dgBorderPoint(b, c), c);
    if (!blocked(g)) return g;
  }
  return straight;
}

/* 화살표 이름표 자리: 기본은 선 한가운데, 다른 이름표나 카드와 겹치면 선을 따라 앞뒤로 옮겨 본다.
   돌려주는 값: Map(edge id → { g, x, y }) */
function dgLabelSpots(d) {
  const out = new Map(), boxes = d.nodes.map((n) => ({ x: n.x - 2, y: n.y - 2, w: dgNodeW(n) + (n.dup ? 10 : 4), h: DG.NODE_H + (n.dup ? 10 : 4) }));
  // 겹치는 넓이의 합 (0이면 안 겹침)
  const hit = (a) => boxes.reduce((s, b) => s + Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)), 0);
  for (const e of d.edges) {
    const g = dgEdgeGeom(e, d);
    if (!g) continue;
    let spot = { x: g.mx, y: g.my };
    if (e.label) {
      const lw = dgTextWidth(e.label, 12) + 14;
      const box = (t) => { const pt = g.at(t); return { x: pt.x - lw / 2 - 3, y: pt.y - 14, w: lw + 6, h: 28 }; };
      const ts = [0.5, 0.38, 0.62, 0.28, 0.72, 0.2, 0.8];
      const t = ts.find((t) => !hit(box(t))) ?? ts.reduce((best, t) => (hit(box(t)) < hit(box(best)) ? t : best));
      spot = g.at(t);
      boxes.push(box(t));
    }
    out.set(e.id, { g, ...spot });
  }
  return out;
}

function dgSvgBody(d, { sel = null, connectFrom = null, forExport = false, fresh = null, sim = null } = {}) {
  let s = '', labels = '', badges = '';
  const spots = dgLabelSpots(d);
  for (const e of d.edges) {
    const sp = spots.get(e.id);
    if (!sp) continue;
    const g = sp.g;
    const on = sel && sel.kind === 'edge' && sel.id === e.id;
    const color = on ? DG.BLUE : '#4e5968';
    s += `<g class="dg-edge" data-id="${e.id}">`;
    if (!forExport) s += `<path d="${g.path}" fill="none" stroke="transparent" stroke-width="16"/>`;
    s += `<path d="${g.path}" fill="none" stroke="${sim ? '#b0b8c1' : color}" stroke-width="${on ? 2.5 : 1.8}" ${e.async ? 'stroke-dasharray="7 5"' : ''} marker-end="url(#${on ? 'dg-arrow-on' : 'dg-arrow'})"/>`;
    if (sim) s += simFlowPath(g, e, sim);
    if (e.label) {
      const lw = dgTextWidth(e.label, 12) + 14;
      labels += `<g class="dg-edge" data-id="${e.id}"><rect x="${sp.x - lw / 2}" y="${sp.y - 11}" width="${lw}" height="22" rx="11" fill="#ffffff" stroke="${on ? DG.BLUE : '#d1d6db'}"/>`;
      labels += `<text x="${sp.x}" y="${sp.y + 4}" text-anchor="middle" font-size="12" font-weight="500" fill="${on ? DG.BLUE : '#4e5968'}">${esc(e.label)}</text></g>`;
    }
    s += '</g>';
  }
  for (const n of d.nodes) {
    const t = dgNodeType(n), k = DG_KIND[t.kind], w = dgNodeW(n), h = DG.NODE_H;
    const on = sel && sel.kind === 'node' && sel.id === n.id;
    const from = connectFrom === n.id;
    const st = sim && simNodeStatus(sim.nodes.get(n.id), n);
    const stroke = st ? st.color : on || from ? DG.BLUE : k.stroke;
    const fill = st?.dead ? '#f2f4f6' : k.fill;
    const dash = k.dashed ? 'stroke-dasharray="5 4"' : '';
    s += `<g class="dg-node" data-id="${n.id}" transform="translate(${n.x} ${n.y})">`;
    if (st && on) s += `<rect x="-5" y="-5" width="${w + (n.dup ? 16 : 10)}" height="${h + (n.dup ? 16 : 10)}" rx="16" fill="none" stroke="${DG.BLUE}" stroke-width="2.5"/>`;
    if (fresh?.has(n.id)) s += `<rect class="dg-ring" x="-5" y="-5" width="${w + (n.dup ? 16 : 10)}" height="${h + (n.dup ? 16 : 10)}" rx="16" fill="none" stroke="${DG.BLUE}" stroke-width="3"/>`;
    if (n.dup) s += `<rect x="6" y="6" width="${w}" height="${h}" rx="12" fill="${k.fill}" stroke="${k.stroke}" stroke-width="1.4" opacity=".7" ${dash}/>`;
    s += `<rect width="${w}" height="${h}" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="${on || from || st ? 2.5 : 1.6}" ${dash}/>`;
    s += `<rect x="10" y="${h / 2 - 9}" width="4" height="18" rx="2" fill="${k.chip}"/>`;
    const two = n.label !== t.name;
    const label = dgClip(n.label, w - 30, 14);
    s += `<text x="${w / 2 + 4}" y="${two ? h / 2 - 3 : h / 2 + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="${DG.INK}">${esc(label)}</text>`;
    if (two) s += `<text x="${w / 2 + 4}" y="${h / 2 + 15}" text-anchor="middle" font-size="11" fill="${DG.MUTED}">${esc(t.name)}</text>`;
    if (n.dup) s += `<g transform="translate(${w - 4} -6)"><rect x="-18" y="-1" width="30" height="18" rx="9" fill="${DG.INK}"/><text x="-3" y="12" text-anchor="middle" font-size="11" font-weight="700" fill="#ffffff">×2</text></g>`;
    if (st?.dead) s += `<g transform="translate(${w - 14} 14)" stroke="${st.color}" stroke-width="2.4" stroke-linecap="round"><path d="M-5 -5L5 5M5 -5L-5 5"/></g>`;
    if (!forExport && !sim) s += `<circle class="dg-port" cx="${w}" cy="${h / 2}" r="7" fill="#ffffff" stroke="${DG.BLUE}" stroke-width="2"/>`;
    s += '</g>';
    if (st?.text) badges += simBadge(n, w, st);
  }
  return s + labels + badges;
}

const dgDefs = () => `<defs>
  <marker id="dg-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#4e5968"/></marker>
  <marker id="dg-arrow-on" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${DG.BLUE}"/></marker>
</defs>`;

/* ---------- 편집 화면 ---------- */
const UNDO_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 010 11H11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// AI와 대화하며 쓰기에서는 { tabs: false } 로 캔버스만 보여 준다
function dgShellHtml({ tabs: withTabs = true } = {}) {
  const mode = withTabs ? state.dgMode || 'canvas' : 'canvas';
  const tabs = withTabs ? `<div class="seg dg-tabs" role="group" aria-label="다이어그램 방식">
      <button type="button" data-dg-act="mode" data-mode="canvas" aria-pressed="${mode === 'canvas'}">캔버스로 그리기</button>
      <button type="button" data-dg-act="mode" data-mode="image" aria-pressed="${mode === 'image'}">이미지 올리기</button>
    </div>` : '';
  if (mode === 'image') {
    return `<div class="field"><div class="dg-label-row"><label for="post-image">다이어그램 <span class="sub">선택</span></label>${tabs}</div>
      ${state.draftPreview
        ? `<div class="preview"><img src="${state.draftPreview}" alt="첨부한 다이어그램 미리보기"><button class="btn small" type="button" data-act="remove-image">이미지 빼기</button></div>`
        : `<label class="drop" id="drop" for="post-image">클릭하거나 이미지를 끌어다 놓으세요 · PNG, JPG, WEBP<input id="post-image" type="file" accept="image/*"></label>`}
    </div>`;
  }
  return `<div class="field"><div class="dg-label-row"><span class="dg-title" id="dg-title">다이어그램 <span class="sub">${withTabs ? '선택' : '대화에 따라 같이 그려져요'}</span></span>${tabs}</div>
    <div class="dg" id="dg">
      <div class="dg-palette" role="toolbar" aria-label="컴포넌트 추가">
        <button type="button" class="dg-chip dg-chip-custom" data-dg-act="custom-open">+ 직접 추가</button>
        ${DG_TYPES.map((t) => `<button type="button" class="dg-chip" data-dg-add="${t.type}"><i style="background:${DG_KIND[t.kind].chip}"></i>${t.name}</button>`).join('')}
      </div>
      <div class="dg-stage" id="dg-stage">
        <svg id="dg-svg" role="img" aria-labelledby="dg-title" xmlns="http://www.w3.org/2000/svg">${dgDefs()}<g id="dg-layer"></g><line id="dg-temp" stroke="${DG.BLUE}" stroke-width="2" stroke-dasharray="4 4" visibility="hidden"/></svg>
        <div class="dg-empty" id="dg-empty" hidden>
          <p>위에서 컴포넌트를 눌러 추가하고,<br>카드 오른쪽 점을 끌어 다른 카드에 연결하세요.</p>
          <button class="btn small" type="button" data-dg-act="starter">클라이언트 → API 서버 → DB로 시작</button>
        </div>
      </div>
      <div class="dg-bar" id="dg-bar"></div>
      <div class="dg-sim" id="dg-sim" hidden></div>
      <div class="dg-foot">
        <p class="dg-legend"><span><b class="ln"></b>동기 호출</span><span><b class="ln dash"></b>비동기</span><span><b class="x2">×2</b>2중화 (같은 역할 두 대)</span></p>
        <div class="dg-history">
          <button class="btn small ghost" type="button" data-dg-act="undo" title="되돌리기 (Ctrl+Z)" aria-label="되돌리기" disabled>${UNDO_ICON}되돌리기</button>
          <button class="btn small ghost" type="button" data-dg-act="redo" title="다시 하기 (Ctrl+Shift+Z)" aria-label="다시 하기" disabled><span class="flip">${UNDO_ICON}</span></button>
        </div>
      </div>
    </div>
  </div>`;
}

// 캔버스 크기: 기본 높이에서 카드가 아래로 내려간 만큼 늘린다 (카드를 아래 끝으로 끌면 조금씩 넓어진다)
function dgSize(svg, w) {
  const base = w < 560 ? DG.H_NARROW : DG.H_WIDE;
  const bottom = Math.max(0, ...state.diagram.nodes.map((n) => n.y + DG.NODE_H + (n.dup ? 12 : 6)));
  const h = Math.min(DG.H_MAX, Math.max(base, Math.ceil(bottom + 16)));
  if (w === dgView.w && h === dgView.h && svg.getAttribute('viewBox')) return;
  dgView.w = w; dgView.h = h;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('width', w); svg.setAttribute('height', h);
  for (const n of state.diagram.nodes) dgClamp(n);
}

function dgRender() {
  const svg = $('#dg-svg');
  if (!svg) return;
  const stage = $('#dg-stage');
  dgSize(svg, Math.max(320, Math.round(stage.clientWidth)));
  $('#dg-layer').innerHTML = dgSvgBody(state.diagram, { sel: dgView.sim?.host === 'canvas' ? simSel(dgView.sim) : dgView.sel, connectFrom: dgView.connectFrom, fresh: dgView.fresh, sim: dgSimView() });
  $('#dg-empty').hidden = state.diagram.nodes.length > 0;
  svg.classList.toggle('connecting', !!dgView.connectFrom);
  if (!dgView.ro) {
    dgView.ro = new ResizeObserver(() => { if ($('#dg-svg')) dgRenderSvg(); });
  }
  dgView.ro.disconnect(); dgView.ro.observe(stage);
  $('#dg').classList.toggle('simming', dgView.sim?.host === 'canvas');
  dgRenderBar();
  dgRenderHistory();
  dgSimRenderPanel();
}
function dgRenderSvg() {
  const stage = $('#dg-stage'), svg = $('#dg-svg');
  if (!stage || !svg) return;
  dgSize(svg, Math.max(320, Math.round(stage.clientWidth)));
  $('#dg-layer').innerHTML = dgSvgBody(state.diagram, { sel: dgView.sim?.host === 'canvas' ? simSel(dgView.sim) : dgView.sel, connectFrom: dgView.connectFrom, fresh: dgView.fresh, sim: dgSimView() });
  $('#dg-empty').hidden = state.diagram.nodes.length > 0;
  svg.classList.toggle('connecting', !!dgView.connectFrom);
  dgRenderHistory();
}

function dgRenderBar() {
  const bar = $('#dg-bar');
  if (!bar) return;
  const sel = dgView.sel;
  dgView.typing = null;
  if (dgView.sim?.host === 'canvas') { bar.innerHTML = simBarHtml(); return; }
  if (dgView.connectFrom) {
    bar.innerHTML = `<span class="dg-tip on">연결할 카드를 눌러주세요</span><button class="btn small" type="button" data-dg-act="cancel-connect">취소</button>`;
    return;
  }
  if (dgView.customOpen) {
    bar.innerHTML = `
      <input type="text" id="dg-custom-name" maxlength="20" value="${esc(dgView.customName)}" aria-label="새 카드 이름" placeholder="이름 (예: Elasticsearch)">
      <div class="seg" role="group" aria-label="카드 종류">
        ${Object.entries(DG_KIND_LABEL).map(([k, label]) => `<button type="button" data-dg-act="custom-kind" data-kind="${k}" aria-pressed="${dgView.customKind === k}">${label}</button>`).join('')}
      </div>
      <button class="btn small primary" type="button" data-dg-act="custom-add">추가</button>
      <button class="btn small ghost" type="button" data-dg-act="custom-cancel">취소</button>`;
    return;
  }
  if (sel?.kind === 'node') {
    const n = dgFind(sel.id);
    if (!n) { dgView.sel = null; return dgRenderBar(); }
    bar.innerHTML = `
      <input type="text" id="dg-name" maxlength="20" value="${esc(n.label)}" aria-label="카드 이름" placeholder="${esc(dgNodeType(n).name)}">
      <button class="btn small ${n.dup ? 'on' : ''}" type="button" data-dg-act="dup" aria-pressed="${!!n.dup}">×2 2중화</button>
      <button class="btn small" type="button" data-dg-act="connect">연결하기</button>
      <button class="btn small danger" type="button" data-dg-act="del">삭제</button>`;
    return;
  }
  if (sel?.kind === 'edge') {
    const e = state.diagram.edges.find((x) => x.id === sel.id);
    if (!e) { dgView.sel = null; return dgRenderBar(); }
    bar.innerHTML = `
      <div class="seg" role="group" aria-label="호출 방식">
        <button type="button" data-dg-act="sync" aria-pressed="${!e.async}">동기</button>
        <button type="button" data-dg-act="async" aria-pressed="${!!e.async}">비동기</button>
      </div>
      <input type="text" id="dg-elabel" maxlength="16" value="${esc(e.label || '')}" aria-label="화살표 이름" placeholder="화살표 이름 (예: 조회)">
      <button class="btn small" type="button" data-dg-act="flip">방향 바꾸기</button>
      <button class="btn small danger" type="button" data-dg-act="del">삭제</button>`;
    return;
  }
  bar.innerHTML = state.diagram.nodes.length
    ? `<span class="dg-tip">카드를 누르면 이름을 바꾸거나 2중화할 수 있고, 화살표를 누르면 동기/비동기를 고를 수 있어요.</span>${state.diagram.edges.length ? '<button class="btn small primary" type="button" data-dg-act="sim">▶ 시뮬레이션</button>' : ''}${state.diagram.nodes.length > 1 ? '<button class="btn small ghost" type="button" data-dg-act="tidy">자동 정렬</button>' : ''}<button class="btn small ghost" type="button" data-dg-act="clear">전체 지우기</button>`
    : `<span class="dg-tip">그림 없이 글만 올려도 괜찮아요.</span>`;
}

function dgClamp(n) {
  n.x = Math.max(4, Math.min(dgView.w - dgNodeW(n) - (n.dup ? 12 : 6), n.x));
  n.y = Math.max(10, Math.min(dgView.h - DG.NODE_H - (n.dup ? 12 : 6), n.y));
}

/* 그림 전체를 단계별로 다시 놓는다. 넓으면 왼쪽→오른쪽, 한 줄에 안 들어가면 위→아래로 흐른다.
   단계는 화살표를 따라 가장 긴 경로로 정하고, 같은 단계 안 순서는 이웃 카드의 평균 위치로 맞춰 선이 덜 엇갈리게 한다.
   hint: Map(id → { col, row }) — AI가 준 칸. 순환을 끊을 때와 처음 순서를 정할 때만 참고한다. */
function dgAutoLayout(d, hint = new Map()) {
  const N = d.nodes;
  if (!N.length) return;
  const H = (id, k) => Number(hint.get(id)?.[k]) || 0;
  const idx = new Map(N.map((n, i) => [n.id, i]));
  const es = d.edges.filter((e) => idx.has(e.from) && idx.has(e.to) && e.from !== e.to);
  const out = new Map(N.map((n) => [n.id, []])), indeg = new Map(N.map((n) => [n.id, 0]));
  for (const e of es) { out.get(e.from).push(e.to); indeg.set(e.to, indeg.get(e.to) + 1); }
  const byHint = (a, b) => H(a, 'col') - H(b, 'col') || idx.get(a) - idx.get(b);
  for (const l of out.values()) l.sort(byHint);
  // 1. 순환 끊기: 들어오는 화살표가 없는 카드부터 DFS, 되돌아가는 화살표는 단계 계산에서 뺀다
  const mark = new Map(), fwd = [], finish = [];
  const visit = (id) => {
    mark.set(id, 1);
    for (const t of out.get(id)) { if (mark.get(t) === 1) continue; fwd.push([id, t]); if (!mark.get(t)) visit(t); }
    mark.set(id, 2); finish.push(id);
  };
  for (const id of N.map((n) => n.id).sort((a, b) => (indeg.get(a) > 0) - (indeg.get(b) > 0) || byHint(a, b))) if (!mark.get(id)) visit(id);
  // 2. 단계: 가장 긴 경로. 시작 카드는 받는 쪽 바로 앞 단계로 당긴다 (모니터링처럼 혼자 떨어진 시작점)
  const layer = new Map(N.map((n) => [n.id, 0]));
  const topo = finish.reverse();
  for (const id of topo) for (const [f, t] of fwd) if (f === id) layer.set(t, Math.max(layer.get(t), layer.get(f) + 1));
  for (const id of topo) {
    const ins = fwd.filter(([, t]) => t === id), outs = fwd.filter(([f]) => f === id);
    if (!ins.length && outs.length) layer.set(id, Math.max(0, Math.min(...outs.map(([, t]) => layer.get(t))) - 1));
  }
  const linked = new Set(es.flatMap((e) => [e.from, e.to]));
  const maxL = Math.max(0, ...[...layer.values()]);
  for (const n of N) if (!linked.has(n.id)) layer.set(n.id, Math.min(maxL, Math.max(0, H(n.id, 'col'))));
  const layers = [];
  for (const n of N) (layers[layer.get(n.id)] ||= []).push(n.id);
  const L = layers.filter((l) => l?.length);
  L.forEach((l) => l.sort((a, b) => H(a, 'row') - H(b, 'row') || idx.get(a) - idx.get(b)));
  // 3. 여러 단계를 건너뛰는 화살표는 중간 단계마다 빈 자리(가상 점)를 두어, 선이 카드 위를 지나가지 않게 길을 비운다
  const li = new Map(); L.forEach((l, i) => l.forEach((id) => li.set(id, i)));
  const nb = new Map(N.map((n) => [n.id, []]));
  let vn = 0;
  for (const e of es) {
    const [lo, hi] = li.get(e.from) < li.get(e.to) ? [e.from, e.to] : [e.to, e.from];
    let prev = lo;
    for (let i = li.get(lo) + 1; i < li.get(hi); i++) {
      const v = '~' + vn++;
      L[i].push(v); li.set(v, i); nb.set(v, []);
      nb.get(prev).push(v); nb.get(v).push(prev); prev = v;
    }
    if (prev !== hi) { nb.get(prev).push(hi); nb.get(hi).push(prev); }
  }
  // 같은 단계 안 순서: 앞뒤로 번갈아 훑으며 이웃 평균 위치로 정렬
  const pos = new Map();
  const setPos = (l) => l.forEach((id, j) => pos.set(id, j - (l.length - 1) / 2));
  L.forEach(setPos);
  for (let it = 0; it < 12; it++) {
    const down = it % 2 === 0;
    for (let k = 0; k < L.length; k++) {
      const i = down ? k : L.length - 1 - k;
      const bary = new Map(L[i].map((id) => {
        const ns = nb.get(id).filter((x) => (down ? li.get(x) < i : li.get(x) > i));
        return [id, ns.length ? ns.reduce((s, x) => s + pos.get(x), 0) / ns.length : pos.get(id)];
      }));
      L[i].sort((a, b) => bary.get(a) - bary.get(b));
      setPos(L[i]);
    }
  }
  // 4. 좌표. 단계 사이 간격은 그 사이 화살표 이름표가 들어갈 만큼 둔다
  const node = new Map(N.map((n) => [n.id, n]));
  const real = (id) => node.has(id);
  const w = (id) => (real(id) ? dgNodeW(node.get(id)) + (node.get(id).dup ? 8 : 0) : 20);
  const gapAfter = L.map((_, i) => Math.min(170, Math.max(72, ...es.filter((e) => Math.min(li.get(e.from), li.get(e.to)) === i && e.label).map((e) => dgTextWidth(e.label, 12) + 44))));
  const colW = L.map((l) => Math.max(...l.filter(real).map(w)));
  let total = colW.reduce((a, b) => a + b, 0) + gapAfter.slice(0, -1).reduce((a, b) => a + b, 0);
  // 조금 넘치면 단계 사이를 좁혀서라도 왼쪽→오른쪽으로 둔다
  if (total + 32 > dgView.w && L.length > 1) {
    const room = dgView.w - 32 - colW.reduce((a, b) => a + b, 0), need = gapAfter.slice(0, -1).reduce((a, b) => a + b, 0);
    if (room >= 52 * (L.length - 1)) { const k = room / need; gapAfter.forEach((g, i) => { gapAfter[i] = Math.max(52, g * k); }); total = dgView.w - 32; }
  }
  const top = 24;
  if (total + 32 <= dgView.w && !(dgView.w < 560 && L.length > 1)) {
    // 왼쪽→오른쪽: 단계마다 한 칸, 가상 점은 낮은 자리만 차지한다
    const slot = (id) => (real(id) ? DG.NODE_H + 40 : 30);
    const colH = L.map((l) => l.reduce((s, id) => s + slot(id), 0));
    const most = Math.max(...colH);
    // 그림이 낮으면 캔버스 가운데쯤에 둔다
    const y0 = Math.max(top, ((dgView.w < 560 ? DG.H_NARROW : DG.H_WIDE) - most + 40) / 2);
    let x = Math.max(16, (dgView.w - total) / 2);
    L.forEach((l, i) => {
      let y = y0 + (most - colH[i]) / 2;
      for (const id of l) { if (real(id)) { const n = node.get(id); n.x = dgSnap(x + (colW[i] - w(id)) / 2); n.y = dgSnap(y); } y += slot(id); }
      x += colW[i] + gapAfter[i];
    });
    return;
  }
  // 위→아래: 단계마다 한 줄, 너무 길면 여러 줄로 나눈다
  const gapX = 28, lineH = DG.NODE_H + 66;
  let y = top;
  for (const l of L) {
    const lines = [[]];
    let width = 0;
    for (const id of l) {
      if (lines.at(-1).some(real) && real(id) && width + gapX + w(id) > dgView.w - 32) { lines.push([]); width = 0; }
      width += (lines.at(-1).length ? gapX : 0) + w(id);
      lines.at(-1).push(id);
    }
    for (const line of lines) {
      const lw = line.reduce((s, id) => s + w(id), 0) + gapX * (line.length - 1);
      let x = Math.max(16, (dgView.w - lw) / 2);
      for (const id of line) { if (real(id)) { const n = node.get(id); n.x = dgSnap(x); n.y = dgSnap(y); } x += w(id) + gapX; }
      if (line.some(real)) y += lineH;
    }
  }
}

/* AI 대화가 준 그림({ nodes: [{ id, type, kind, label, col, row, dup }], edges })을 캔버스에 반영한다.
   이미 있던 카드는 자리를 그대로 두고(사용자가 옮긴 자리 유지), 새 카드만 격자 칸에 놓는다.
   dgMutate 안에서 불러야 되돌리기에 남는다. 돌려주는 값: { fresh: 강조할 카드 id, changes: 바뀐 것 목록 } */
function dgApplyAi(r) {
  const d = state.diagram;
  const list = Array.isArray(r?.nodes) ? r.nodes.slice(0, 14) : [];
  // 아무것도 안 왔으면 지우지 않고 그대로 둔다
  if (!list.length) return { fresh: new Set(), changes: [] };
  const old = new Map(d.nodes.map((n) => [n.id, n]));
  // 넓은 화면은 왼쪽→오른쪽, 좁은 화면은 위→아래로 흐르게 놓는다 (col, row 는 0~4)
  const narrow = dgView.w < 560;
  const sx = Math.max(0, (dgView.w - 32 - DG.MIN_W - 20) / 4), sy = Math.max(0, (dgView.h - 32 - DG.NODE_H - 12) / 4);
  const cell = (v) => Math.max(0, Math.min(4, Math.round(Number(v) || 0)));
  const at = (col, row) => (narrow ? { x: dgSnap(16 + cell(row) * sx), y: dgSnap(16 + cell(col) * sy) } : { x: dgSnap(16 + cell(col) * sx), y: dgSnap(16 + cell(row) * sy) });
  const ids = new Map(), nodes = [], fresh = new Set(), changes = [], added = [];
  for (const x of list) {
    const key = String(x?.id ?? '');
    if (!key || ids.has(key)) continue;
    const type = DG_TYPES.some((t) => t.type === x.type) ? x.type : 'custom';
    const label = String(x.label ?? '').trim().slice(0, 24) || dgType(type).name;
    const prev = old.get(key);
    const n = prev ? { ...prev } : { id: 'n' + (++d.seq), ...at(x.col, x.row) };
    n.type = type; n.label = label; n.dup = !!x.dup;
    if (type === 'custom') n.kind = DG_KIND[x.kind] ? x.kind : prev?.kind || 'compute'; else delete n.kind;
    if (!prev) { fresh.add(n.id); changes.push({ op: 'add', label }); added.push(n); }
    else if (prev.label !== label || prev.type !== type || !!prev.dup !== n.dup) { fresh.add(n.id); changes.push({ op: 'edit', label }); }
    ids.set(key, n.id); nodes.push(n);
  }
  const kept = new Set(ids.values());
  for (const n of d.nodes) if (!kept.has(n.id)) changes.push({ op: 'del', label: n.label });
  // 사용자가 카드를 직접 옮긴 적이 없으면 매번 전체를 깔끔하게 다시 놓는다
  if (!d.manual) added.length = 0;
  // 새 카드가 다른 카드와 겹치면 아래 칸, 그다음 오른쪽 칸으로 옮겨 본다
  const hit = (a, b) => Math.abs(a.x - b.x) < (a.x < b.x ? dgNodeW(a) : dgNodeW(b)) + 14 && Math.abs(a.y - b.y) < DG.NODE_H + 14;
  for (const n of added) {
    dgClamp(n);
    for (let i = 0; i < 40 && nodes.some((o) => o !== n && hit(n, o)); i++) {
      n.y += DG.NODE_H + 18;
      if (n.y > dgView.h - DG.NODE_H - 10) { n.y = 16; n.x += DG.MIN_W + 24; }
      if (n.x > dgView.w - DG.MIN_W - 6) n.x = 16;
      n.x = dgSnap(n.x); n.y = dgSnap(n.y);
    }
    dgClamp(n);
  }
  const edges = [];
  for (const e of Array.isArray(r.edges) ? r.edges : []) {
    const from = ids.get(String(e?.from)), to = ids.get(String(e?.to));
    if (!from || !to || from === to || edges.some((o) => o.from === from && o.to === to)) continue;
    const prev = d.edges.find((o) => o.from === from && o.to === to);
    edges.push({ id: prev?.id || 'e' + (++d.seq), from, to, async: !!e.async, label: String(e.label ?? '').trim().slice(0, 24) });
    if (edges.length >= 20) break;
  }
  d.nodes = nodes; d.edges = edges;
  if (!d.manual) dgAutoLayout(d, new Map(list.filter((x) => ids.has(String(x?.id ?? ''))).map((x) => [ids.get(String(x.id)), { col: x.col, row: x.row }])));
  const sel = dgView.sel;
  if (sel && !(sel.kind === 'node' ? nodes : edges).some((x) => x.id === sel.id)) dgView.sel = null;
  if (dgView.connectFrom && !kept.has(dgView.connectFrom)) dgView.connectFrom = null;
  return { fresh, changes };
}
// 방금 바뀐 카드를 잠깐 파란 테두리로 보여 준다
function dgFlash(ids) {
  clearTimeout(dgView.flashTimer);
  dgView.fresh = ids?.size ? ids : null;
  if (!dgView.fresh) return;
  dgView.flashTimer = setTimeout(() => { dgView.fresh = null; if ($('#dg-svg')) dgRenderSvg(); }, 2600);
}

function dgAdd(type, at, custom) {
  const d = state.diagram, t = dgType(type);
  const n = { id: 'n' + (++d.seq), type, label: t.name, x: 0, y: 0, dup: false };
  if (custom) { n.kind = custom.kind; n.label = custom.label; }
  if (at) { n.x = at.x; n.y = at.y; }
  else {
    // 비어 있는 자리를 왼쪽 위부터 격자로 찾는다
    const colW = 168, rowH = 96, cols = Math.max(1, Math.floor((dgView.w - 16) / colW));
    for (let i = 0; i < 60; i++) {
      const x = 16 + (i % cols) * colW, y = 24 + Math.floor(i / cols) * rowH;
      const hit = d.nodes.some((o) => Math.abs(o.x - x) < 120 && Math.abs(o.y - y) < 64);
      if (!hit) { n.x = x; n.y = y; break; }
      n.x = 24 + (i % 5) * 12; n.y = 24 + (i % 5) * 12;
    }
  }
  dgClamp(n);
  d.nodes.push(n);
  return n;
}

function dgConnect(from, to) {
  const d = state.diagram;
  if (!from || !to || from === to) return null;
  if (d.edges.some((e) => e.from === from && e.to === to)) return null;
  const e = { id: 'e' + (++d.seq), from, to, async: false, label: '' };
  d.edges.push(e);
  return e;
}

function dgDeleteSelected() {
  const d = state.diagram, sel = dgView.sel;
  if (!sel) return;
  dgMutate(() => {
    if (sel.kind === 'node') {
      d.nodes = d.nodes.filter((n) => n.id !== sel.id);
      d.edges = d.edges.filter((e) => e.from !== sel.id && e.to !== sel.id);
    } else {
      d.edges = d.edges.filter((e) => e.id !== sel.id);
    }
  });
  dgView.sel = null;
  dgRender();
}

function dgAddCustom() {
  const label = ($('#dg-custom-name')?.value ?? dgView.customName).trim();
  if (!label) { $('#dg-custom-name')?.focus(); return toast('카드 이름을 입력해 주세요.'); }
  const n = dgMutate(() => dgAdd('custom', null, { label, kind: dgView.customKind }));
  dgView.customOpen = false; dgView.customName = '';
  dgView.sel = { kind: 'node', id: n.id };
  dgRender();
}

function dgPoint(ev) {
  const svg = $('#dg-svg'), m = svg.getScreenCTM();
  const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY;
  return p.matrixTransform(m.inverse());
}
function dgNodeAt(pt) {
  const list = [...state.diagram.nodes].reverse();
  return list.find((n) => pt.x >= n.x - 4 && pt.x <= n.x + dgNodeW(n) + 8 && pt.y >= n.y - 4 && pt.y <= n.y + DG.NODE_H + 8);
}

/* ---------- 입력 ---------- */
document.addEventListener('pointerdown', (ev) => {
  const svg = ev.target.closest('#dg-svg');
  if (!svg) return;
  // 시뮬레이션 중에는 편집 대신, 누른 카드의 가정값을 바꾸는 칸을 연다
  if (dgView.sim?.host === 'canvas') { const nd = ev.target.closest('.dg-node'); if (nd) simTuneOpen(nd.dataset.id); return; }
  ev.preventDefault();
  // 글 입력칸에 포커스가 남아 있으면 Ctrl+Z 가 글 되돌리기로 가버리므로 풀어준다
  const focused = document.activeElement;
  if (focused && (focused.tagName === 'INPUT' || focused.tagName === 'TEXTAREA')) focused.blur();
  const pt = dgPoint(ev);
  const port = ev.target.closest('.dg-port');
  const nodeEl = ev.target.closest('.dg-node');
  const edgeEl = ev.target.closest('.dg-edge');

  if (dgView.connectFrom) {
    const target = nodeEl ? nodeEl.dataset.id : null;
    if (target && target !== dgView.connectFrom) {
      const e = dgMutate(() => dgConnect(dgView.connectFrom, target));
      dgView.sel = e ? { kind: 'edge', id: e.id } : { kind: 'node', id: target };
      dgView.connectFrom = null;
    } else if (!target) dgView.connectFrom = null;
    return dgRender();
  }
  if (nodeEl || edgeEl) dgView.customOpen = false;
  if (port && nodeEl) {
    const n = dgFind(nodeEl.dataset.id);
    dgView.drag = { mode: 'link', from: n.id };
    const c = { x: n.x + dgNodeW(n), y: n.y + DG.NODE_H / 2 };
    const tmp = $('#dg-temp');
    tmp.setAttribute('x1', c.x); tmp.setAttribute('y1', c.y); tmp.setAttribute('x2', pt.x); tmp.setAttribute('y2', pt.y);
    tmp.setAttribute('visibility', 'visible');
    svg.setPointerCapture(ev.pointerId);
    return;
  }
  if (nodeEl) {
    const n = dgFind(nodeEl.dataset.id);
    const snap = dgSnapshot();
    // 맨 앞으로 가져오기
    state.diagram.nodes = state.diagram.nodes.filter((x) => x !== n).concat(n);
    dgView.sel = { kind: 'node', id: n.id };
    dgView.drag = { mode: 'move', id: n.id, dx: pt.x - n.x, dy: pt.y - n.y, moved: false, snap, from: { x: n.x, y: n.y } };
    svg.setPointerCapture(ev.pointerId);
    return dgRender();
  }
  if (edgeEl) { dgView.sel = { kind: 'edge', id: edgeEl.dataset.id }; return dgRender(); }
  if (dgView.sel) { dgView.sel = null; dgRender(); }
});

document.addEventListener('pointermove', (ev) => {
  const drag = dgView.drag;
  if (!drag || !$('#dg-svg')) return;
  const pt = dgPoint(ev);
  if (drag.mode === 'move') {
    const n = dgFind(drag.id);
    if (!n) return;
    n.x = dgSnap(pt.x - drag.dx); n.y = dgSnap(pt.y - drag.dy);
    dgClamp(n);
    drag.moved = true;
    dgRenderSvg();
  } else if (drag.mode === 'link') {
    const tmp = $('#dg-temp');
    tmp.setAttribute('x2', pt.x); tmp.setAttribute('y2', pt.y);
  }
});

function dgEndDrag(ev) {
  const drag = dgView.drag;
  if (!drag) return;
  dgView.drag = null;
  if (!$('#dg-svg')) return;
  if (drag.mode === 'move') {
    const n = dgFind(drag.id);
    // 실제로 자리를 옮겼을 때만 되돌리기 한 단계로 남긴다 (클릭만 한 경우 제외)
    if (n && (n.x !== drag.from.x || n.y !== drag.from.y)) { state.diagram.manual = true; dgRecord(drag.snap); dgRenderHistory(); dgRender(); }
  }
  if (drag.mode === 'link') {
    $('#dg-temp').setAttribute('visibility', 'hidden');
    const target = dgNodeAt(dgPoint(ev));
    if (target && target.id !== drag.from) {
      const e = dgMutate(() => dgConnect(drag.from, target.id));
      if (e) dgView.sel = { kind: 'edge', id: e.id };
    } else {
      dgView.sel = { kind: 'node', id: drag.from };
    }
    dgRender();
  }
}
document.addEventListener('pointerup', dgEndDrag);
document.addEventListener('pointercancel', dgEndDrag);

document.addEventListener('click', (ev) => {
  const add = ev.target.closest('[data-dg-add]');
  if (add) {
    const n = dgMutate(() => dgAdd(add.dataset.dgAdd));
    dgView.sel = { kind: 'node', id: n.id }; dgView.customOpen = false;
    return dgRender();
  }
  const simNode = ev.target.closest('#sim-svg .dg-node');
  if (simNode) return simTuneOpen(simNode.dataset.id);
  const b = ev.target.closest('[data-dg-act]');
  if (!b) return;
  const act = b.dataset.dgAct, d = state.diagram, sel = dgView.sel;
  const node = sel?.kind === 'node' ? dgFind(sel.id) : null;
  const edge = sel?.kind === 'edge' ? d.edges.find((e) => e.id === sel.id) : null;
  switch (act) {
    case 'mode':
      state.draft = $('#post-content')?.value ?? state.draft;
      state.dgMode = b.dataset.mode; dgView.sel = null; dgView.connectFrom = null;
      return render();
    case 'starter': {
      const narrow = dgView.w < 560;
      const pos = narrow
        ? [{ x: 16, y: 40 }, { x: dgSnap((dgView.w - DG.MIN_W) / 2), y: 160 }, { x: dgView.w - DG.MIN_W - 20, y: 280 }]
        : (() => { const gap = Math.min(240, (dgView.w - 32 - DG.MIN_W) / 2); const y = dgSnap(dgView.h / 2 - DG.NODE_H / 2); return [0, 1, 2].map((i) => ({ x: dgSnap(16 + gap * i), y })); })();
      dgMutate(() => {
        const a = dgAdd('client', pos[0]);
        const s = dgAdd('api', pos[1]);
        const db = dgAdd('sql', pos[2]);
        dgConnect(a.id, s.id); dgConnect(s.id, db.id);
      });
      dgView.sel = null;
      return dgRender();
    }
    case 'dup': if (node) dgMutate(() => { node.dup = !node.dup; }); return dgRender();
    case 'connect': if (node) { dgView.connectFrom = node.id; } return dgRender();
    case 'cancel-connect': dgView.connectFrom = null; return dgRender();
    case 'sync': if (edge) dgMutate(() => { edge.async = false; }); return dgRender();
    case 'async': if (edge) dgMutate(() => { edge.async = true; }); return dgRender();
    case 'flip': if (edge) dgMutate(() => { [edge.from, edge.to] = [edge.to, edge.from]; }); return dgRender();
    case 'del': return dgDeleteSelected();
    case 'clear':
      if (!confirmed(b)) return;
      dgMutate(() => { state.diagram = dgNew(); });
      dgView.sel = null;
      return dgRender();
    case 'tidy':
      dgMutate(() => { dgAutoLayout(d); delete d.manual; });
      dgView.sel = null;
      return dgRender();
    case 'undo': return dgUndo();
    case 'redo': return dgRedo();
    case 'custom-open':
      dgView.customOpen = true; dgView.sel = null; dgView.connectFrom = null;
      dgRender(); $('#dg-custom-name')?.focus();
      return;
    case 'custom-kind':
      dgView.customName = $('#dg-custom-name')?.value ?? dgView.customName;
      dgView.customKind = b.dataset.kind;
      dgRenderBar(); $('#dg-custom-name')?.focus();
      return;
    case 'custom-add': return dgAddCustom();
    case 'custom-cancel': dgView.customOpen = false; dgView.customName = ''; return dgRenderBar();
    case 'sim': return dgSimOpen();
    case 'sim-close': dgSimClose(); return dgRender();
    case 'sim-run': return dgSimStart();
    case 'sim-scenario': dgView.simScenario = b.dataset.id; return dgSimStart();
    case 'sim-rate': dgView.simRate = Number(b.dataset.rate); return dgSimStart();
    case 'sim-explain': return simExplain();
    case 'sim-tune-close': if (dgView.sim) { dgView.sim.tune = null; simRenderTune(); simPaint(dgView.sim); } return;
    case 'sim-tune-reset': {
      const v = dgView.sim, n = v?.tune && simD(v).nodes.find((x) => x.id === v.tune);
      if (n) { delete n.sim; simRenderTune(); dgSimStart({ silent: true }); }
      return;
    }
  }
});

// 이름을 바꾸는 동안은 글자마다가 아니라 한 번의 편집을 되돌리기 한 단계로 남긴다
function dgRecordTyping(key) {
  if (dgView.typing === key) return;
  dgView.typing = key;
  dgRecord();
  dgRenderHistory();
}

document.addEventListener('input', (ev) => {
  if (ev.target.id === 'dg-name') {
    const n = dgView.sel && dgFind(dgView.sel.id);
    if (n) { dgRecordTyping('n:' + n.id); n.label = ev.target.value.trim() || dgNodeType(n).name; dgRenderSvg(); }
  }
  if (ev.target.id === 'dg-elabel') {
    const e = dgView.sel && state.diagram.edges.find((x) => x.id === dgView.sel.id);
    if (e) { dgRecordTyping('e:' + e.id); e.label = ev.target.value.trim(); dgRenderSvg(); }
  }
  if (ev.target.id === 'dg-custom-name') dgView.customName = ev.target.value;
});

document.addEventListener('keydown', (ev) => {
  if (!$('#dg-svg')) return;
  const tag = document.activeElement?.tagName;
  const typing = tag === 'INPUT' || tag === 'TEXTAREA';
  // 글을 쓰는 중이 아니면 Ctrl/Cmd+Z 는 그림 되돌리기, Ctrl/Cmd+Shift+Z 와 Ctrl+Y 는 다시 하기
  if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !typing) {
    const k = ev.key.toLowerCase();
    if (k === 'z') { ev.preventDefault(); return ev.shiftKey ? dgRedo() : dgUndo(); }
    if (k === 'y') { ev.preventDefault(); return dgRedo(); }
  }
  if (ev.key === 'Escape' && dgView.sim?.host === 'canvas') { ev.stopPropagation(); dgSimClose(); dgRender(); return; }
  if (ev.key === 'Escape' && (dgView.connectFrom || dgView.sel || dgView.customOpen)) {
    // 연결 중이거나 선택된 게 있으면 작성 창을 닫지 않고 그것만 푼다
    ev.stopPropagation(); dgView.connectFrom = null; dgView.sel = null; dgView.customOpen = false; dgRender(); return;
  }
  if (typing) {
    if (ev.key === 'Enter' && ev.target.id === 'dg-custom-name' && !ev.isComposing) { ev.preventDefault(); dgAddCustom(); }
    else if (ev.key === 'Enter' && (ev.target.id === 'dg-name' || ev.target.id === 'dg-elabel')) { ev.preventDefault(); ev.target.blur(); }
    return;
  }
  if (!dgView.sel) return;
  if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); dgDeleteSelected(); }
}, true);

/* =====================================================================
   시뮬레이션: 캔버스 그림에 1초 단위로 트래픽을 흘려 어디가 느린지, 어디서 실패하는지 본다.
   수치는 종류별 가정값(SIM_SPEC)이고 대기열 근사로 계산한다.
   - 사용률이 오르면 지연이 늘고, 처리량을 넘으면 대기열이 쌓이다 2초를 넘기면 타임아웃 실패
   - 같은 종류끼리는 나눠 받고(로드 밸런싱), 캐시 뒤 DB는 놓친 만큼만, 읽기 복제본은 읽기 몫을 받는다
   - 비동기 선과 큐 뒤쪽은 응답을 기다리지 않는다. 못 따라가면 실패 대신 밀린 작업으로 쌓인다
   - 서버는 아래 응답을 기다리는 동안 스레드가 묶여서, 아래가 느려지면 처리량도 준다 (장애 전파)
   ===================================================================== */
// cap: 한 대가 1초에 처리하는 요청, lat: 기본 지연(ms), fail: 평소 실패율, hit: 캐시 적중률
const SIM_SPEC = {
  client: { cap: Infinity, lat: 0 }, dns: { cap: Infinity, lat: 0 },
  cdn: { cap: 200000, lat: 5, hit: 0.9 }, lb: { cap: 50000, lat: 1 }, gateway: { cap: 20000, lat: 3 },
  api: { cap: 1500, lat: 25 }, auth: { cap: 3000, lat: 15 }, ws: { cap: 5000, lat: 5 }, worker: { cap: 800, lat: 40 }, batch: { cap: 300, lat: 80 },
  redis: { cap: 80000, lat: 1, hit: 0.85 }, cache: { cap: 100000, lat: 2, hit: 0.85 }, local: { cap: Infinity, lat: 0.1, hit: 0.6 },
  mysql: { cap: 2500, lat: 8 }, sql: { cap: 2500, lat: 8 }, replica: { cap: 2500, lat: 8 }, nosql: { cap: 10000, lat: 5 },
  blob: { cap: 5000, lat: 40 }, search: { cap: 2000, lat: 25 }, dw: { cap: 100, lat: 800 },
  kafka: { cap: 200000, lat: 3 }, queue: { cap: 30000, lat: 3 },
  ext: { cap: 5000, lat: 150, fail: 0.002 }, push: { cap: 5000, lat: 120, fail: 0.002 }, monitor: { cap: 100000, lat: 2 },
};
const SIM_KIND_SPEC = { edge: 'lb', compute: 'api', memory: 'redis', store: 'sql', queue: 'queue', external: 'ext' };
const SIM = { T: 60, FROM: 15, TO: 45, TICK_MS: 100, MAX_WAIT: 2, THREAD_BUDGET: 0.25 };
const SIM_RATES = [100, 1000, 10000, 100000];
const simIsDb = (x) => ['mysql', 'sql', 'replica', 'nosql'].includes(x.n.type) || (x.n.type === 'custom' && x.kind === 'store');
// 문제 구간 동안 멈추거나 느려지는 부품 (api/simulate.js 의 FAILS 와 같은 목록)
const SIM_FAILS = {
  cache: (m) => m.topo.filter((x) => x.kind === 'memory'),
  db: (m) => m.topo.filter((x) => simIsDb(x) && x.n.type !== 'replica').slice(0, 1),
  external: (m) => m.topo.filter((x) => x.kind === 'external' && x.n.type !== 'monitor'),
  queue: (m) => m.topo.filter((x) => x.kind === 'queue'),
};
// peak: 문제 구간에 트래픽이 몇 배가 되나, fails: 멈추는 부품
const SIM_SCENARIOS = [
  { id: 'normal', name: '평소', desc: '평소 트래픽이 꾸준히 들어와요.' },
  { id: 'spike', name: '트래픽 10배', desc: '15초부터 요청이 10배로 늘었다가 45초에 돌아와요.', peak: 10 },
  { id: 'cache', name: '캐시 다운', desc: '15~45초 동안 캐시가 멈춰서 요청이 전부 DB로 가요.', fails: ['cache'], none: '그림에 캐시가 없어요' },
  { id: 'db', name: 'DB 장애', desc: '15~45초 동안 주 DB 한 대가 멈춰요. ×2면 남은 한 대가 받아요.', fails: ['db'], none: '그림에 DB가 없어요' },
  { id: 'ext', name: '외부 API 장애', desc: '15~45초 동안 외부 API가 2.5초씩 걸리고 30%가 실패해요.', fails: ['external'], none: '그림에 외부 API가 없어요' },
];
const simTargets = (sc, m) => (sc.fails || []).flatMap((f) => (SIM_FAILS[f] ? SIM_FAILS[f](m) : []));
// 고정 상황은 멈출 부품이 그림에 없으면 고를 수 없다. 문제에 맞춘 AI 상황은 트래픽만으로도 돌린다
const simUsable = (sc, m) => sc.ai || !sc.fails || simTargets(sc, m).length > 0;

function simModel(d) {
  const nodes = d.nodes.map((n) => {
    const t = dgNodeType(n);
    return { id: n.id, n, kind: t.kind, group: n.type === 'custom' ? `custom:${t.kind}:${n.label}` : n.type, spec: simSpecOf(n), inst: n.dup ? 2 : 1, out: [], qs: 0, qa: 0, D: 0, P: 0, S: 1 };
  });
  const by = new Map(nodes.map((x) => [x.id, x]));
  const hasIn = new Set(d.edges.map((e) => e.to));
  let sources = nodes.filter((x) => x.n.type === 'client' && d.edges.some((e) => e.from === x.id));
  if (!sources.length) sources = nodes.filter((x) => !hasIn.has(x.id) && d.edges.some((e) => e.from === x.id));
  if (!sources.length) sources = nodes.filter((x) => d.edges.some((e) => e.from === x.id)).slice(0, 1);
  // 출발점에서 깊이 우선으로 돌며 되돌아가는 선(순환)은 뺀다. post: 아래부터, topo: 위부터
  const post = [], mark = new Map();
  const visit = (x) => {
    mark.set(x.id, 1);
    for (const e of d.edges) {
      if (e.from !== x.id || !by.has(e.to)) continue;
      const y = by.get(e.to);
      if (mark.get(y.id) === 1) continue;
      x.out.push({ e, to: y, async: !!e.async || x.kind === 'queue' });
      if (!mark.has(y.id)) visit(y);
    }
    mark.set(x.id, 2); post.push(x);
  };
  sources.forEach((x) => { if (!mark.has(x.id)) visit(x); });
  return { nodes, by, sources, post, topo: [...post].reverse() };
}

// 이 카드에서 나가는 선마다 받는 몫
function simWeights(x, down) {
  const groups = new Map();
  for (const o of x.out) groups.set(o.to.group, (groups.get(o.to.group) || 0) + 1);
  const pass = x.spec.hit != null ? (down.has(x.id) ? 1 : 1 - x.spec.hit) : 1;
  let dbShare = 1;
  for (const o of x.out) if (o.to.kind === 'memory') dbShare *= down.has(o.to.id) ? 1 : 1 - (o.to.spec.hit ?? 0);
  const replica = x.out.some((o) => o.to.n.type === 'replica') && x.out.some((o) => simIsDb(o.to) && o.to.n.type !== 'replica');
  return x.out.map((o) => {
    let w = pass / groups.get(o.to.group);
    if (simIsDb(o.to) && x.kind !== 'memory') {
      w *= dbShare;
      if (replica) w *= o.to.n.type === 'replica' ? 0.7 : 0.3;
    }
    return w;
  });
}

function simTick(m, sc, base, t) {
  const peak = sc.peak || 1;
  const mult = t < SIM.FROM ? 1 : t < SIM.FROM + 5 ? 1 + (peak - 1) * (t - SIM.FROM) / 5 : t < SIM.TO ? peak : 1;
  const on = t >= SIM.FROM && t < SIM.TO;
  const down = new Set(on ? simTargets(sc, m).map((x) => x.id) : []);
  const rate = base * mult, edges = new Map(), nodes = new Map();
  for (const x of m.nodes) { x.s = 0; x.a = 0; }
  for (const x of m.sources) x.s += rate / m.sources.length;
  for (const x of m.topo) {
    const sp = x.spec, hit = down.has(x.id);
    const slow = hit && x.kind === 'external';
    const bypass = hit && x.kind === 'memory';
    const dead = hit && !slow && !bypass && x.inst === 1;
    const lat = slow ? 2500 : sp.lat, fail = slow ? 0.3 : sp.fail || 0;
    let mu = sp.cap * (hit && !slow && !bypass ? x.inst - 1 : x.inst);
    // 아래 응답을 기다리는 동안 스레드가 묶인다: 동시 처리 한도 / (자기 시간 + 아래 시간)
    if (x.kind === 'compute' && Number.isFinite(mu) && mu > 0) mu = Math.min(mu, sp.cap * x.inst * SIM.THREAD_BUDGET / ((lat + x.D) / 1000));
    let ps, pa, drop = 0;
    const offered = x.s + x.a;
    if (bypass) { ps = x.s; pa = x.a; x.qs = 0; x.qa = 0; }
    else if (dead) { ps = 0; pa = 0; drop = x.s + x.qs; x.qs = 0; x.qa += x.a; }
    else {
      ps = Math.min(x.s + x.qs, mu); x.qs = x.s + x.qs - ps;
      if (x.qs > mu * SIM.MAX_WAIT) { drop = x.qs - mu * SIM.MAX_WAIT; x.qs = mu * SIM.MAX_WAIT; }
      pa = Math.min(x.a + x.qa, mu - ps); x.qa = x.a + x.qa - pa;
    }
    const finite = Number.isFinite(mu) && mu > 0;
    const rho = finite ? Math.min(0.95, (ps + pa) / mu) : 0;
    x.err = dead ? 1 : x.s > 0 ? Math.min(1, (drop + ps * fail) / x.s) : 0;
    x.mean = bypass ? 0 : lat / (1 - rho) + (finite ? x.qs / mu * 1000 : 0);
    x.p99 = bypass ? 0 : lat * 1.5 + (x.mean - lat) * 4.6;
    x.w = simWeights(x, down);
    x.out.forEach((o, i) => {
      const w = x.w[i], s = o.async ? 0 : ps * w, a = o.async ? (ps + pa) * w : pa * w;
      o.to.s += s; o.to.a += a; edges.set(o.e.id, s + a);
    });
    nodes.set(x.id, { x, rps: ps + pa, offered, sync: x.s, util: finite ? offered / mu : dead && offered ? Infinity : 0, p99: x.p99, err: x.err, fails: drop + ps * fail, backlog: x.qa, lag: finite ? x.qa / mu : 0, dead, bypass, slow, half: hit && !slow && !bypass && !dead, client: x.n.type === 'client' });
  }
  // 아래부터 올라오며 응답 시간(D, P)과 성공 확률(S)을 모은다
  for (const x of m.post) {
    let D = 0, P = 0, S = 1 - x.err;
    x.out.forEach((o, i) => {
      if (o.async) return;
      const w = Math.min(1, x.w[i]), c = o.to;
      D += w * (c.mean + c.D); P += w * (c.p99 + c.P); S *= 1 - w * (1 - c.S);
    });
    // 아래 응답 시간은 다음 초의 처리 여력에 쓰인다. 바로 반영하면 매초 오르내리므로 조금씩 따라가게 한다
    x.D = x.D ? x.D * 0.6 + D * 0.4 : D; x.P = P; x.S = S;
  }
  const avg = (f) => m.sources.reduce((s, x) => s + f(x), 0) / m.sources.length;
  return { t, rate, success: avg((x) => x.S), p99: avg((x) => x.p99 + x.P), nodes, edges, down };
}

// 한 대뿐이라 멈추면 요청이 같이 실패하는 곳 (캐시는 건너뛸 수 있어서 뺀다)
function simSpofs(m) {
  return m.topo.filter((x) => x.inst === 1 && !['client', 'dns', 'monitor'].includes(x.n.type) && x.kind !== 'memory'
    && !m.topo.some((y) => y !== x && y.group === x.group && m.topo.some((p) => p.out.some((o) => o.to === x) && p.out.some((o) => o.to === y))));
}

/* ---------- 화면 ---------- */
const simFmtRate = (v) => (v >= 1e4 ? `${(v / 1e4).toFixed(v >= 1e5 ? 0 : 1).replace(/\.0$/, '')}만` : v >= 1e3 ? `${(v / 1e3).toFixed(1).replace(/\.0$/, '')}천` : `${Math.round(v)}`);
const simFmtMs = (v) => (v >= 1000 ? `${(v / 1000).toFixed(1).replace(/\.0$/, '')}초` : `${v < 10 ? v.toFixed(1).replace(/\.0$/, '') : Math.round(v)}ms`);
const simFmtPct = (v) => `${v >= 0.1 ? Math.round(v * 100) : (v * 100).toFixed(1).replace(/\.0$/, '')}%`;
const SIM_COLOR = { ok: '#03b26c', warn: '#fe9800', bad: '#f04452', dead: '#8b95a1', none: '#8b95a1' };

function simNodeStatus(r, n) {
  if (!r) return { color: '#d1d6db', text: '' };
  if (r.client) return { color: '#4e5968', tone: 'none', text: `${simFmtRate(r.rps)}/초 보냄` };
  if (r.dead) return { color: SIM_COLOR.bad, tone: 'bad', dead: true, text: '멈춤 · 요청 실패' };
  if (r.bypass) return { color: SIM_COLOR.dead, tone: 'none', dead: true, text: '멈춤 · 건너뜀' };
  if (!r.offered && !r.backlog) return { color: '#d1d6db', tone: 'none', text: '' };
  const tone = r.err >= 0.05 || (r.util >= 1 && r.sync > 0) || r.lag >= 10 ? 'bad' : r.half || r.err >= 0.005 || r.util >= 0.7 || r.lag >= 1 ? 'warn' : 'ok';
  let text = r.sync > 0 ? `${simFmtRate(r.rps)}/초 · ${simFmtMs(r.p99)}` : `${simFmtRate(r.rps)}/초 처리`;
  if (r.err >= 0.001) text += ` · 실패 ${simFmtPct(r.err)}`;
  if (r.lag >= 1) text += ` · ${simFmtRate(r.backlog)}건 밀림`;
  if (r.half) text = `1대 멈춤 · ${text}`;
  return { color: SIM_COLOR[tone], tone, text };
}
function simBadge(n, w, st) {
  const bw = dgTextWidth(st.text, 11) + 16, y = n.y + DG.NODE_H + (n.dup ? 10 : 4);
  const bg = { ok: '#e8f8f0', warn: '#fff3e0', bad: '#ffeeee', none: '#f2f4f6' }[st.tone], ink = { ok: '#03965a', warn: '#c25a00', bad: '#e0323f', none: '#4e5968' }[st.tone];
  return `<g class="dg-badge" transform="translate(${n.x + w / 2 - bw / 2} ${y})"><rect width="${bw}" height="20" rx="10" fill="${bg}" stroke="#ffffff" stroke-width="2"/><text x="${bw / 2}" y="14" text-anchor="middle" font-size="11" font-weight="700" fill="${ink}">${esc(st.text)}</text></g>`;
}
// 트래픽이 흐르는 선 위에 움직이는 점. 많을수록 굵게, 받는 쪽이 실패 중이면 빨갛게
function simFlowPath(g, e, sim) {
  const v = sim.edges.get(e.id) || 0;
  if (v < 0.5) return '';
  const r = sim.nodes.get(e.to), bad = r && (r.err >= 0.05 || r.dead);
  const width = 2.5 + 4 * Math.min(1, Math.log10(1 + v) / Math.log10(1 + sim.maxEdge));
  const delay = -((performance.now() % 800) / 1000);
  return `<path class="dg-flow" d="${g.path}" fill="none" stroke="${bad ? SIM_COLOR.bad : DG.BLUE}" stroke-width="${width.toFixed(1)}" style="animation-delay:${delay}s"/>`;
}

function simBarHtml() {
  const v = dgView.sim, m = v.model;
  const topic = simTopicState(v.topicId);
  const aiBtn = topic === 'loading' ? '<button type="button" class="sim-ai-sc" disabled><span class="spinner" aria-hidden="true"></span>문제 상황 만드는 중</button>'
    : topic ? `<button type="button" class="sim-ai-sc" data-dg-act="sim-scenario" data-id="topic" aria-pressed="${v.scenario.id === 'topic'}" title="${esc(topic.desc)}"><span class="chip ai">AI</span>${esc(topic.name)}</button>` : '';
  return `<div class="seg" role="group" aria-label="문제 상황">${aiBtn}${SIM_SCENARIOS.map((sc) => {
    const off = !simUsable(sc, m);
    return `<button type="button" data-dg-act="sim-scenario" data-id="${sc.id}" aria-pressed="${v.scenario.id === sc.id}" ${off ? `disabled title="${sc.none}"` : ''}>${sc.name}</button>`;
  }).join('')}</div>
    ${v.scenario.ai ? `<span class="sim-ai-rate">평소 ${simFmtRate(v.rate)}/초${v.scenario.peak > 1 ? ` → ${v.scenario.peak}배` : ''}</span>` : `<div class="seg" role="group" aria-label="평소 트래픽">${SIM_RATES.map((r) => `<button type="button" data-dg-act="sim-rate" data-rate="${r}" aria-pressed="${v.rate === r}">${simFmtRate(r)}/초</button>`).join('')}</div>`}
    <span class="dg-tip"></span>
    <button class="btn small" type="button" data-dg-act="sim-run">${v.timer ? '처음부터' : '다시 실행'}</button>
    ${v.host === 'canvas' ? '<button class="btn small ghost" type="button" data-dg-act="sim-close">편집으로 돌아가기</button>' : ''}`;
}

/* ---------- 카드별 가정값 바꾸기 ----------
   바꾼 값은 카드의 n.sim 에 둔다. 내 캔버스에서는 글과 함께 저장되고, 남의 글에서는 이 화면에서만 바뀐다. */
const SIM_TUNE = [
  { key: 'cap', label: '처리량', unit: '/초 · 한 대', min: 1, max: 1e7, show: (b) => Number.isFinite(b.cap) },
  { key: 'lat', label: '기본 지연', unit: 'ms', min: 0, max: 60000, show: () => true },
  { key: 'hit', label: '캐시 적중률', unit: '%', min: 0, max: 99, pct: true, show: (b) => b.hit != null },
];
const simBaseSpec = (n) => SIM_SPEC[n.type] || SIM_SPEC[SIM_KIND_SPEC[dgNodeType(n).kind]];
const simSpecOf = (n) => ({ ...simBaseSpec(n), ...(n.sim || {}) });
// 저장된 값이나 남의 글에서 온 값은 범위 안의 숫자만 받는다
function simCleanTune(o) {
  if (!o || typeof o !== 'object') return undefined;
  const out = {};
  for (const f of SIM_TUNE) {
    const v = Number(o[f.key]);
    if (o[f.key] != null && Number.isFinite(v)) out[f.key] = Math.min(f.pct ? f.max / 100 : f.max, Math.max(f.min, v));
  }
  return Object.keys(out).length ? out : undefined;
}
function simTuneHtml(v) {
  const n = v.tune && simD(v).nodes.find((x) => x.id === v.tune);
  if (!n) return '<p class="dg-sim-hint">카드를 누르면 그 카드의 처리량과 지연을 바꿔서 다시 돌려 볼 수 있어요.</p>';
  if (n.type === 'client') return `<div class="dg-sim-tune-head"><b>${esc(n.label)}</b><span>요청을 보내는 쪽이에요. 트래픽은 위에서 골라요.</span><button class="btn small ghost" type="button" data-dg-act="sim-tune-close">닫기</button></div>`;
  const base = simBaseSpec(n), cur = simSpecOf(n);
  const fields = SIM_TUNE.filter((f) => f.show(base)).map((f) => {
    const val = f.pct ? Math.round(cur[f.key] * 100) : cur[f.key];
    const def = f.pct ? Math.round(base[f.key] * 100) : base[f.key];
    return `<label class="dg-sim-field"><span>${f.label} <small>기본 ${fmtNum(def)}</small></span><span class="dg-sim-input"><input type="number" inputmode="decimal" data-sim-tune="${f.key}" min="${f.min}" max="${f.max}" value="${val}"><em>${f.unit}</em></span></label>`;
  }).join('');
  return `<div class="dg-sim-tune-head"><b>${esc(n.label)}</b><span>가정값 · ${v.host === 'canvas' ? '글을 올리면 같이 저장돼요' : '이 화면에서만 바뀌어요'}</span>
      ${n.sim ? '<button class="btn small ghost" type="button" data-dg-act="sim-tune-reset">기본값으로</button>' : ''}<button class="btn small ghost" type="button" data-dg-act="sim-tune-close">닫기</button></div>
    <div class="dg-sim-fields">${fields}</div>`;
}
function simTuneSet(key, raw) {
  const v = dgView.sim, n = v?.tune && simD(v).nodes.find((x) => x.id === v.tune);
  const f = SIM_TUNE.find((x) => x.key === key);
  if (!n || !f || raw === '' || !Number.isFinite(Number(raw))) return;
  const val = Math.min(f.max, Math.max(f.min, Number(raw))) / (f.pct ? 100 : 1);
  const next = { ...(n.sim || {}), [key]: val };
  if (val === simBaseSpec(n)[key]) delete next[key];
  if (Object.keys(next).length) n.sim = next; else delete n.sim;
  simRenderTune();
  dgSimStart({ silent: true });
}
function simTuneOpen(id) {
  const v = dgView.sim;
  if (!v) return;
  v.tune = v.tune === id ? null : id;
  simRenderTune();
  simPaint(v);
  $('[data-sim-tune]')?.focus();
}
function simRenderTune() {
  const el = $(simHost().tune);
  if (el && dgView.sim) el.innerHTML = simTuneHtml(dgView.sim);
}

/* ---------- 시간 그래프: 요청 · 성공률 · p99 를 같은 시간축의 작은 그래프 셋으로 ---------- */
function simChartsHtml(v) {
  const s = v.series;
  if (!s.length) return '';
  const W = 600, H = 56, x = (t) => (t / (SIM.T - 1)) * W;
  const at = v.hoverT != null && s[v.hoverT] ? s[v.hoverT] : s[s.length - 1];
  const band = v.scenario.id !== 'normal' ? `<rect x="${x(SIM.FROM)}" y="0" width="${x(SIM.TO) - x(SIM.FROM)}" height="${H}" fill="#eef0f3"/>` : '';
  const cross = v.hoverT != null ? `<line x1="${x(at.t)}" x2="${x(at.t)}" y1="0" y2="${H}" stroke="#8b95a1" stroke-width="1" vector-effect="non-scaling-stroke"/>` : '';
  const minS = Math.min(...s.map((p) => p.success));
  const sLo = minS >= 0.99 ? 0.98 : minS >= 0.9 ? 0.9 : minS >= 0.5 ? 0.5 : 0;
  const charts = [
    { name: '들어온 요청', get: (p) => p.rate, lo: 0, hi: niceMax(Math.max(...s.map((p) => p.rate)) * 1.2), fmt: (v) => `${simFmtRate(v)}/초` },
    { name: '성공률', get: (p) => p.success, lo: sLo, hi: 1, fmt: simFmtPct2 },
    { name: '응답 p99', get: (p) => p.p99, lo: 0, hi: niceMax(Math.max(1, ...s.map((p) => p.p99)) * 1.2), fmt: simFmtMs },
  ];
  const plot = (c) => {
    const y = (p) => H - ((Math.max(c.lo, Math.min(c.hi, c.get(p))) - c.lo) / (c.hi - c.lo || 1)) * (H - 2) - 1;
    const pts = s.map((p) => `${x(p.t).toFixed(1)},${y(p).toFixed(1)}`).join(' ');
    return `<div class="sim-chart">
      <div class="sim-chart-head"><span>${c.name}</span><b class="mono">${c.fmt(c.get(at))}</b></div>
      <div class="sim-plot"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${band}
        <line x1="0" x2="${W}" y1="${H - 0.5}" y2="${H - 0.5}" stroke="#d1d6db" stroke-width="1" vector-effect="non-scaling-stroke"/>
        <polyline points="${pts}" fill="none" stroke="${DG.BLUE}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>${cross}</svg>
        <span class="sim-y top mono">${c.fmt(c.hi)}</span><span class="sim-y bot mono">${c.fmt(c.lo)}</span></div></div>`;
  };
  const tip = v.hoverT != null ? `<div class="sim-tip" style="left:${Math.min(80, Math.max(20, (at.t / (SIM.T - 1)) * 100))}%"><b>${at.t + 1}초</b> 요청 ${simFmtRate(at.rate)}/초 · 성공 ${simFmtPct2(at.success)} · p99 ${simFmtMs(at.p99)}</div>` : '';
  const sum = `${SIM.T}초 동안 요청 최대 ${simFmtRate(Math.max(...s.map((p) => p.rate)))}/초, 성공률 최저 ${simFmtPct2(minS)}, p99 최대 ${simFmtMs(Math.max(...s.map((p) => p.p99)))}`;
  return `<div class="sim-charts" role="img" aria-label="${sum}">${charts.map(plot).join('')}
    <div class="sim-x mono" aria-hidden="true"><span>0초</span><span>${SIM.T / 2}초</span><span>${SIM.T}초</span></div>${tip}
    ${band ? `<p class="sim-band-note"><i></i>${v.scenario.name} 구간 (${SIM.FROM}~${SIM.TO}초)</p>` : ''}</div>`;
}
function simRenderCharts() {
  const el = $('#sim-charts-wrap');
  if (el && dgView.sim) el.innerHTML = simChartsHtml(dgView.sim);
}

function simSummary(v) {
  const acc = v.acc, m = v.model, done = !v.timer;
  const last = v.last;
  const stat = (label, val, tone) => `<div class="dg-sim-stat"><span>${label}</span><b class="mono ${tone || ''}">${val}</b></div>`;
  const success = acc.total ? 1 - acc.failed / acc.total : 1;
  const tone = (s) => (s >= 0.999 ? 'ok' : s >= 0.99 ? 'warn' : 'bad');
  const event = v.scenario.id !== 'normal' && last && last.t >= SIM.FROM && last.t < SIM.TO ? `<span class="chip future">${v.scenario.name} 중</span>` : '';
  let html = `<div class="dg-sim-head"><p>${v.scenario.desc} <span class="sub">수치는 종류별 가정값이에요.</span></p>
    <div class="dg-sim-prog" aria-hidden="true"><i style="width:${((last ? last.t + 1 : 0) / SIM.T) * 100}%"></i></div>
    <p class="dg-sim-time"><span class="mono">${last ? last.t + 1 : 0}초 / ${SIM.T}초</span>${event}${done && v.worst ? `<span>그림은 가장 나빴던 ${v.worst.t + 1}초 모습이에요</span>` : ''}</p></div>`;
  html += `<div class="dg-sim-stats">
    ${done ? stat('성공률', simFmtPct2(success), tone(success)) : stat('지금 성공률', simFmtPct2(last?.success ?? 1), tone(last?.success ?? 1))}
    ${done ? stat('가장 느릴 때 응답 p99', simFmtMs(acc.maxP99), acc.maxP99 > 1000 ? 'bad' : acc.maxP99 > 300 ? 'warn' : 'ok') : stat('지금 응답 p99', simFmtMs(last?.p99 ?? 0))}
    ${done ? stat('실패한 요청', `${fmtNum(Math.round(acc.failed))}건`, acc.failed >= 1 ? 'bad' : 'ok') : stat('지금 들어오는 요청', `${simFmtRate(last?.rate ?? 0)}/초`)}
  </div>`;
  if (!done) return html;
  const ns = [...acc.nodes.values()].filter((a) => !a.client);
  const name = (a) => esc(a.x.n.label);
  const list = (title, items) => (items.length ? `<div class="dg-sim-list"><h4>${title}</h4><ul>${items.join('')}</ul></div>` : '');
  const slow = ns.filter((a) => a.peakP99 >= 100 || a.peakUtil >= 0.7).sort((a, b) => b.peakP99 + b.peakUtil - (a.peakP99 + a.peakUtil)).slice(0, 3)
    .map((a) => `<li><b>${name(a)}</b><span>p99 최대 ${simFmtMs(a.peakP99)} · 사용률 최대 ${a.peakUtil === Infinity ? '—' : simFmtPct(a.peakUtil)}</span></li>`);
  const failing = ns.filter((a) => a.fails >= 1).sort((a, b) => b.fails - a.fails).slice(0, 4)
    .map((a) => `<li><b>${name(a)}</b><span>${fmtNum(Math.round(a.fails))}건 실패 (${simFmtPct(a.fails / Math.max(1, a.reqs))})${a.deadTicks ? ` · ${a.deadTicks}초 멈춤` : ''}</span></li>`);
  const backlog = ns.filter((a) => a.maxLag >= 1).sort((a, b) => b.maxLag - a.maxLag).slice(0, 3)
    .map((a) => `<li><b>${name(a)}</b><span>최대 ${simFmtRate(a.maxBacklog)}건 밀림 (따라잡는 데 약 ${simFmtMs(a.maxLag * 1000)})</span></li>`);
  const spofs = simSpofs(m).map((x) => `<li><b>${esc(x.n.label)}</b><span>한 대뿐이라 멈추면 이 길의 요청이 실패해요</span></li>`);
  const TIP = { store: '앞에 캐시를 두거나 읽기 복제본으로 나눠 보세요.', compute: '×2로 늘리거나, 기다릴 필요 없는 일은 큐로 빼 보세요.', external: '비동기로 바꾸거나 타임아웃과 서킷 브레이커를 두세요.', edge: '×2로 늘려 보세요.', memory: '×2로 늘리거나 키를 나눠 보세요.', queue: '소비자(워커)를 늘려 보세요.', consumer: '워커를 ×2로 늘리거나 한 번에 여러 건씩 처리해 보세요.' };
  const tips = [];
  for (const a of ns.filter((a) => a.peakUtil >= 1 || a.fails >= 1).sort((a, b) => b.fails - a.fails || b.peakUtil - a.peakUtil).slice(0, 3)) {
    tips.push(`<li><b>${name(a)}</b><span>${!a.reqs ? `작업이 밀려요. ${TIP.consumer}` : `${a.peakUtil >= 1 ? '처리량을 넘었어요. ' : '요청이 실패했어요. '}${TIP[a.x.kind] || TIP.compute}`}</span></li>`);
  }
  html += `<div class="dg-sim-lists">${list('느린 곳', slow)}${list('실패한 곳', failing)}${list('밀린 작업', backlog)}${list('단일 장애 지점', spofs)}${list('이렇게 고쳐 볼 수 있어요', tips)}</div>`;
  if (!failing.length && !backlog.length && success >= 0.999) html += `<p class="dg-sim-ok">이 상황에서는 문제없이 버텼어요. 트래픽을 올리거나 다른 상황도 돌려 보세요.</p>`;
  return html + simExplainHtml(v);
}
const simFmtPct2 = (v) => `${(Math.floor(v * 1000) / 10).toFixed(1).replace(/\.0$/, '')}%`;

/* ---------- AI: 문제에 맞춘 상황 + 결과 해설 (api/simulate.js) ---------- */
// 문제마다 한 번 받아 둔다. undefined: 아직 안 물어봄, 'loading', null: 없음, 객체: 상황
const simTopicCache = new Map();
const simTopicState = (id) => simTopicCache.get(id);
async function simLoadTopic(id, tries = 0) {
  if (id == null || (simTopicCache.has(id) && simTopicCache.get(id) !== 'loading') || (simTopicCache.get(id) === 'loading' && !tries)) return;
  simTopicCache.set(id, 'loading');
  let next = null;
  try {
    const r = await api.simScenario(id);
    if (r.status === 'pending' && tries < 6) { setTimeout(() => simLoadTopic(id, tries + 1), 3000); return; }
    const s = r.scenario;
    if (r.status === 'done' && s) {
      next = { id: 'topic', ai: true, name: s.name, desc: s.desc, base: s.base_rps, peak: s.peak, fails: s.fails, none: '' };
    }
  } catch { /* 없으면 버튼만 안 보인다 */ }
  simTopicCache.set(id, next);
  const v = dgView.sim;
  if (v && v.topicId === id) { const bar = $(simHost(v).bar); if (bar) bar.innerHTML = simBarHtml(); }
}

function simExplainHtml(v) {
  const x = v.explain;
  if (!x) return '<div class="dg-sim-ai"><button class="btn small" type="button" data-dg-act="sim-explain"><span class="chip ai">AI</span>이 결과 해설 듣기</button></div>';
  if (x === 'loading') return '<div class="dg-sim-ai" role="status"><span class="spinner" aria-hidden="true"></span>AI가 결과를 읽고 있어요</div>';
  if (x.error) return `<div class="dg-sim-ai"><p class="err">${esc(x.error)}</p><button class="btn small" type="button" data-dg-act="sim-explain">다시 시도</button></div>`;
  // x.partial 이면 아직 만들어지는 중인 해설이다. 다 쓰인 문장과 항목만 한 줄씩 나타나게 보여 준다.
  const fade = x.fade || noFade, done = !x.partial;
  const all = (Array.isArray(x.points) ? x.points : []).filter((p) => p && (p.title || p.body));
  const points = all.filter((_, i) => done || i < all.length - 1);
  return `<div class="dg-sim-ai done" aria-busy="${!done}"><h4><span class="chip ai">AI</span>해설${done ? '' : '<span class="spinner" aria-hidden="true"></span>'}</h4><p>${fadeText(fade, 's', x.summary, done || x.points !== undefined)}</p>
    ${points.length ? `<ul>${points.map((p, i) => `<li${fade('p' + i)}><b>${esc(p.title)}</b><span>${esc(p.body)}</span></li>`).join('')}</ul>` : ''}
    ${done ? `<p class="ai-fig-note"${fade('note')}>가정값으로 계산한 결과를 AI가 풀어 쓴 참고용 해설이에요.</p>` : ''}</div>`;
}
// 해설 칸만 다시 그린다 (스트리밍 중에 차트까지 다시 그리지 않도록)
function simRenderExplain(v) {
  const el = $(`${simHost(v).panel} .dg-sim-ai`);
  if (el) el.outerHTML = simExplainHtml(v); else dgSimRenderPanel();
}
async function simExplain() {
  const v = dgView.sim;
  if (!v || v.timer || v.explain === 'loading' || v.explain?.partial) return;
  const topic = state.topics.find((t) => t.id === v.topicId);
  const d = simD(v), spofs = new Set(simSpofs(v.model).map((x) => x.id));
  const acc = v.acc, run = v.acc;
  const payload = {
    topic: { title: topic?.title || '', description: topic?.description || '' },
    diagram: dgSaveShape(d),
    scenario: { name: v.scenario.name, desc: v.scenario.desc, rate: v.rate },
    result: {
      success: acc.total ? 1 - acc.failed / acc.total : 1, maxP99: acc.maxP99, failed: acc.failed, worstT: (v.worst?.t ?? 0) + 1,
      nodes: [...acc.nodes.values()].filter((a) => !a.client).map((a) => ({
        id: a.x.id, cap: Number.isFinite(a.x.spec.cap) ? a.x.spec.cap * a.x.inst : 1e8, lat: a.x.spec.lat,
        peakUtil: Number.isFinite(a.peakUtil) ? a.peakUtil * 100 : 0, peakP99: a.peakP99, fails: a.fails, maxBacklog: a.maxBacklog, deadTicks: a.deadTicks, spof: spofs.has(a.x.id),
      })),
    },
  };
  v.explain = 'loading'; dgSimRenderPanel();
  track('simulate', 'explain');
  try {
    const fade = fader();
    const paint = onNextFrame(() => { if (dgView.sim === v && v.acc === run) simRenderExplain(v); });
    const r = await api.simExplain(payload, (p) => {
      if (dgView.sim === v && v.acc === run && typeof p.summary === 'string') { v.explain = { summary: p.summary, points: p.points, partial: true, fade }; paint(); }
    });
    if (dgView.sim === v && v.acc === run) v.explain = { summary: r.summary || '', points: r.points || [], fade };
  } catch (e) {
    if (dgView.sim === v && v.acc === run) v.explain = { error: e.status === 401 ? '닉네임을 정한 뒤에 쓸 수 있어요. 글을 올리거나 댓글을 달면 닉네임이 생겨요.' : friendlyError(e) };
  }
  if (dgView.sim === v) dgSimRenderPanel();
}

/* ---------- 실행 ----------
   시뮬레이션은 한 번에 하나(dgView.sim). host 'canvas' 는 글쓰기 캔버스, 'post' 는 올라온 글을 띄운 창이다. */
const SIM_HOSTS = {
  canvas: { svg: '#dg-svg', bar: '#dg-bar', panel: '#dg-sim', tune: '#dg-sim-tune' },
  post: { svg: '#sim-svg', bar: '#sim-bar', panel: '#sim-panel', tune: '#dg-sim-tune' },
};
const simHost = (v = dgView.sim) => SIM_HOSTS[v?.host || 'canvas'];
const simD = (v) => (v.host === 'canvas' ? state.diagram : v.d);
// 실행 중에는 지금 모습, 끝나면 가장 나빴던 순간을 그림에 보여 준다
const simViewOf = (v) => (v.timer ? v.last : v.worst || v.last);
const dgSimView = () => (dgView.sim?.host === 'canvas' ? simViewOf(dgView.sim) : null);
const simSel = (v) => (v.tune ? { kind: 'node', id: v.tune } : null);

function simPaint(v) {
  if (v.host === 'canvas') return dgRenderSvg();
  const layer = $('#sim-layer');
  if (layer) layer.innerHTML = dgSvgBody(v.d, { forExport: true, sel: simSel(v), sim: simViewOf(v) });
}
function dgSimRenderPanel() {
  const v = dgView.sim, el = $(simHost(v).panel);
  if (!el) return;
  if (v?.host === 'canvas' || v?.host === 'post') {
    el.hidden = false;
    if (!$('#dg-sim-body', el)) {
      el.innerHTML = `<div class="dg-sim-tune" id="dg-sim-tune"></div><div id="dg-sim-body"></div><div id="sim-charts-wrap"></div>`;
      simRenderTune();
    }
    $('#dg-sim-body', el).innerHTML = simSummary(v);
    simRenderCharts();
  } else { el.hidden = true; el.innerHTML = ''; }
}

function dgSimOpen() {
  if (dgView.sim) dgSimClose();
  if (!simModel(state.diagram).sources.length) return;
  dgView.sel = null; dgView.connectFrom = null; dgView.customOpen = false;
  dgView.sim = { host: 'canvas', topicId: state.topicId, scenario: SIM_SCENARIOS[0], rate: dgView.simRate || 1000, tune: null };
  simLoadTopic(state.topicId);
  dgSimStart();
}
function dgSimStart({ silent = false } = {}) {
  const v = dgView.sim;
  if (!v) return;
  clearInterval(v.timer);
  v.model = simModel(simD(v));
  const topic = simTopicState(v.topicId);
  const sc = dgView.simScenario === 'topic' && topic && topic !== 'loading' ? topic : SIM_SCENARIOS.find((x) => x.id === dgView.simScenario) || SIM_SCENARIOS[0];
  v.scenario = simUsable(sc, v.model) ? sc : SIM_SCENARIOS[0];
  v.rate = v.scenario.base || dgView.simRate || 1000;
  v.acc = { total: 0, failed: 0, maxP99: 0, nodes: new Map() };
  v.last = null; v.worst = null; v.t = 0; v.series = []; v.hoverT = null; v.explain = null;
  v.timer = setInterval(dgSimStep, SIM.TICK_MS);
  if (!silent) track('simulate', v.host);
  dgSimStep();
  if (v.host === 'canvas') dgRender();
  else { const bar = $('#sim-bar'); if (bar) bar.innerHTML = simBarHtml(); }
}
function dgSimStep() {
  const v = dgView.sim;
  if (!v) return;
  if (!$(simHost(v).svg)) { clearInterval(v.timer); dgView.sim = null; return; }
  const r = simTick(v.model, v.scenario, v.rate, v.t);
  r.maxEdge = Math.max(1, ...r.edges.values());
  const acc = v.acc;
  acc.total += r.rate; acc.failed += r.rate * (1 - r.success); acc.maxP99 = Math.max(acc.maxP99, r.p99);
  for (const [id, n] of r.nodes) {
    const a = acc.nodes.get(id) || { x: n.x, client: n.client, peakP99: 0, peakUtil: 0, fails: 0, reqs: 0, maxBacklog: 0, maxLag: 0, deadTicks: 0 };
    if (n.sync > 0 && !n.dead && !n.bypass) a.peakP99 = Math.max(a.peakP99, n.p99);
    if (n.offered > 0) a.peakUtil = Math.max(a.peakUtil, n.util);
    a.fails += n.fails; a.reqs += n.sync; a.maxBacklog = Math.max(a.maxBacklog, n.backlog); a.maxLag = Math.max(a.maxLag, n.lag);
    if (n.dead) a.deadTicks++;
    acc.nodes.set(id, a);
  }
  v.series.push({ t: r.t, rate: r.rate, success: r.success, p99: r.p99 });
  v.last = r; v.t++;
  const score = (x) => x.success - Math.min(1, x.p99 / 10000) * 0.01;
  if (!v.worst || score(r) < score(v.worst)) v.worst = r;
  if (v.t >= SIM.T) {
    clearInterval(v.timer); v.timer = null;
    if (v.host === 'canvas') dgRenderBar(); else $('#sim-bar').innerHTML = simBarHtml();
  }
  simPaint(v);
  dgSimRenderPanel();
}
function dgSimClose() {
  if (dgView.sim) clearInterval(dgView.sim.timer);
  dgView.sim = null;
}

/* ---------- 올라온 글의 설계 돌려 보기 ---------- */
// 캔버스로 그려 올린 글은 그림 데이터(posts.diagram), 그 밖의 글(글만, 또는 이미지로 올린 글)은 AI 가 옮긴 그림(ai_diagram)을 쓴다
function simDiagramOf(p) {
  for (const [raw, ai] of [[p.diagram, false], [p.ai_diagram, true]]) {
    const d = raw && dgNormalize(raw);
    if (d && d.edges.length) return { d, ai };
  }
  return null;
}
function openSimPost(p) {
  const found = simDiagramOf(p);
  if (!found) return;
  if (dgView.sim) { const wasCanvas = dgView.sim.host === 'canvas'; dgSimClose(); if (wasCanvas && $('#dg-svg')) dgRender(); }
  const { d, ai } = found;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of d.nodes) { x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x + dgNodeW(n) + 12); y1 = Math.max(y1, n.y + DG.NODE_H + 34); }
  const pad = 24, w = Math.max(320, x1 - x0 + pad * 2), h = y1 - y0 + pad * 2;
  const pw = 120; // 카드 아래 배지가 카드보다 넓어 양옆으로 넘칠 수 있어 여유를 둔다
  $('#layer').innerHTML = `<div class="overlay" data-act="close-layer">
    <div class="modal sim-modal" role="dialog" aria-modal="true" aria-labelledby="sim-title">
      <div class="sim-modal-head"><h2 id="sim-title">${esc(p.author.nickname)}님 설계 시뮬레이션</h2><button class="btn ghost small" type="button" data-act="close-layer" aria-label="닫기">닫기</button></div>
      ${ai ? `<p class="ai-fig-note"><span class="chip ai">AI</span>${p.image_url ? '올린 그림과 글을 AI가 읽어 옮긴 그림으로 돌려요. 원래 그림과 조금 다를 수 있어요.' : '글을 읽고 AI가 그린 그림으로 돌려요. 실제 설계와 다를 수 있어요.'}</p>` : ''}
      <div class="sim-stage"><svg id="sim-svg" viewBox="${x0 - pad - pw / 2} ${y0 - pad} ${w + pw} ${h}" role="img" aria-label="시뮬레이션 중인 설계 다이어그램" xmlns="http://www.w3.org/2000/svg" font-family='${DG_FONT}'>${dgDefs()}<g id="sim-layer"></g></svg></div>
      <div class="dg-bar" id="sim-bar"></div>
      <div class="dg-sim" id="sim-panel"></div>
    </div></div>`;
  dgView.sim = { host: 'post', d, postId: p.id, topicId: p.topic_id, scenario: SIM_SCENARIOS[0], rate: dgView.simRate || 1000, tune: null };
  simLoadTopic(p.topic_id);
  dgSimStart();
}

// 시간 그래프 위에서 움직이면 그 초의 값을 보여 준다
document.addEventListener('pointermove', (ev) => {
  const v = dgView.sim;
  if (!v?.series?.length) return;
  const plot = ev.target.closest?.('.sim-charts') && $('.sim-plot', ev.target.closest('.sim-charts'));
  let t = null;
  if (plot) {
    const r = plot.getBoundingClientRect();
    t = Math.max(0, Math.min(v.series.length - 1, Math.round(((ev.clientX - r.left) / r.width) * (SIM.T - 1))));
  }
  if (t !== v.hoverT) { v.hoverT = t; simRenderCharts(); }
});
document.addEventListener('change', (ev) => {
  const el = ev.target.closest?.('[data-sim-tune]');
  if (el) simTuneSet(el.dataset.simTune, el.value);
});

/* ---------- PNG로 내보내기 ---------- */
function dgExportSvg(d) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of d.nodes) {
    x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y - 8);
    x1 = Math.max(x1, n.x + dgNodeW(n) + (n.dup ? 8 : 0)); y1 = Math.max(y1, n.y + DG.NODE_H + (n.dup ? 8 : 0));
  }
  for (const [id, sp] of dgLabelSpots(d)) {
    const e = d.edges.find((x) => x.id === id), m = sp.g.at(0.5);
    x0 = Math.min(x0, m.x - 4); x1 = Math.max(x1, m.x + 4); y0 = Math.min(y0, m.y - 4); y1 = Math.max(y1, m.y + 4);
    if (e.label) { const lw = dgTextWidth(e.label, 12) / 2 + 10; x0 = Math.min(x0, sp.x - lw); x1 = Math.max(x1, sp.x + lw); y0 = Math.min(y0, sp.y - 12); y1 = Math.max(y1, sp.y + 12); }
  }
  const pad = 28;
  const legend = d.edges.some((e) => e.async) || d.nodes.some((n) => n.dup);
  const w = Math.ceil(x1 - x0 + pad * 2), h = Math.ceil(y1 - y0 + pad * 2 + (legend ? 30 : 0));
  let lg = '';
  if (legend) {
    const ly = h - 22;
    lg = `<g font-size="12" fill="${DG.MUTED}">
      <line x1="${pad}" y1="${ly}" x2="${pad + 24}" y2="${ly}" stroke="#4e5968" stroke-width="1.8"/><text x="${pad + 30}" y="${ly + 4}">동기</text>
      <line x1="${pad + 72}" y1="${ly}" x2="${pad + 96}" y2="${ly}" stroke="#4e5968" stroke-width="1.8" stroke-dasharray="7 5"/><text x="${pad + 102}" y="${ly + 4}">비동기</text>
      <text x="${pad + 156}" y="${ly + 4}">×2 = 2중화</text></g>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family='${DG_FONT}'>
    ${dgDefs()}<rect width="${w}" height="${h}" fill="#ffffff"/>
    <g transform="translate(${pad - x0} ${pad - y0})">${dgSvgBody(d, { forExport: true })}</g>${lg}</svg>`;
  return { svg, w, h };
}

async function dgExportPng() {
  const d = state.diagram;
  if (!d.nodes.length) return null;
  const { svg, w, h } = dgExportSvg(d);
  const scale = Math.min(2, 1600 / Math.max(w, h));
  const img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  return new File([blob], 'diagram.png', { type: 'image/png' });
}

state.diagram = dgNew();

// 서버에서 온 AI 그림을 캔버스 형식으로 다시 맞춘다 (id·좌표·종류를 믿지 않고 새로 만든다)
const aiSvgCache = new WeakMap();
function aiDiagramUrl(raw) {
  if (aiSvgCache.has(raw)) return aiSvgCache.get(raw);
  const { nodes, edges } = dgNormalize(raw);
  const url = nodes.length ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(dgExportSvg({ nodes, edges }).svg) : null;
  if (raw && typeof raw === 'object') aiSvgCache.set(raw, url);
  return url;
}
// 저장된 그림(AI 그림·올린 캔버스)을 믿지 않고 캔버스 형식으로 다시 만든다
function dgNormalize(raw) {
  const ids = new Map();
  const nodes = (Array.isArray(raw?.nodes) ? raw.nodes : []).slice(0, 20).map((n, i) => {
    ids.set(n.id, 'n' + i);
    const x = { id: 'n' + i, type: DG_TYPES.some((t) => t.type === n.type) ? n.type : 'custom', label: String(n.label ?? '').slice(0, 30), x: Number(n.x) || 0, y: Number(n.y) || 0, dup: !!n.dup };
    if (x.type === 'custom') x.kind = DG_KIND[n.kind] ? n.kind : 'compute';
    const tune = simCleanTune(n.sim);
    if (tune) x.sim = tune;
    return x;
  });
  const edges = (Array.isArray(raw?.edges) ? raw.edges : []).slice(0, 30)
    .map((e, i) => ({ id: 'e' + i, from: ids.get(e.from), to: ids.get(e.to), async: !!e.async, label: String(e.label ?? '').slice(0, 30) }))
    .filter((e) => e.from && e.to);
  return { nodes, edges };
}
// 글과 함께 저장할 캔버스 그림 (다른 사람도 시뮬레이션해 볼 수 있게)
const dgSaveShape = (d) => ({
  nodes: d.nodes.map((n) => ({ id: n.id, type: n.type, ...(n.type === 'custom' ? { kind: n.kind } : {}), label: n.label, x: Math.round(n.x), y: Math.round(n.y), dup: !!n.dup, ...(n.sim ? { sim: n.sim } : {}) })),
  edges: d.edges.map((e) => ({ id: e.id, from: e.from, to: e.to, async: !!e.async, label: e.label || '' })),
});

/* ---------- posts ---------- */
function contentHtml(text) {
  const blocks = [];
  let para = [];
  const flush = () => { if (para.length) { blocks.push({ type: 'p', lines: para }); para = []; } };
  for (const line of text.split('\n')) {
    if (/^#{1,3}\s+/.test(line)) { flush(); blocks.push({ type: 'h', text: line.replace(/^#{1,3}\s+/, '') }); }
    else if (!line.trim()) flush();
    else para.push(line);
  }
  flush();
  return blocks
    .filter((b, i) => b.type !== 'h' || (blocks[i + 1] && blocks[i + 1].type === 'p'))
    .map((b) => (b.type === 'h' ? `<h4>${esc(b.text)}</h4>` : `<p>${b.lines.map(esc).join('<br>')}</p>`))
    .join('');
}

const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.2-9.3C1.6 7.8 3.8 4.5 7.3 4.5c2 0 3.4 1.1 4.7 2.7 1.3-1.6 2.7-2.7 4.7-2.7 3.5 0 5.7 3.3 4.5 6.7-1.7 4.7-9.2 9.3-9.2 9.3z" fill="currentColor"/></svg>';
const HEART_O = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.2-9.3C1.6 7.8 3.8 4.5 7.3 4.5c2 0 3.4 1.1 4.7 2.7 1.3-1.6 2.7-2.7 4.7-2.7 3.5 0 5.7 3.3 4.5 6.7-1.7 4.7-9.2 9.3-9.2 9.3z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
const BUBBLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v10.5H9.5L5.5 19.5V16H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';

function sortedPosts() {
  const list = [...state.posts];
  if (state.sort === 'top') list.sort((a, b) => b.like_count - a.like_count || b.comment_count - a.comment_count || a.created_at.localeCompare(b.created_at));
  return list;
}

function likeBtn(p) {
  return `<button class="react ${p.liked ? 'liked' : ''}" type="button" data-act="like" data-id="${p.id}" aria-pressed="${p.liked}" aria-label="좋아요 ${p.like_count}개">${p.liked ? HEART : HEART_O}<span class="n">${p.like_count}</span></button>`;
}

// 답글 맨 앞의 @닉네임 은 강조해서 보여준다
const commentText = (s) => esc(s).replace(/^@(\S+)/, '<span class="mention">@$1</span>');

// 댓글 입력 칸: Enter 는 줄바꿈, Ctrl/Cmd+Enter 로 등록. 쓰던 내용은 다시 그려도 남는다.
const SUBMIT_KEY = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl';
function commentFormHtml({ id, postId, parentId = null, placeholder, label, initial = '' }) {
  const value = state.commentDrafts[id] ?? initial;
  return `
    <form class="c-form ${parentId ? 'reply-form' : ''}" data-post="${postId}"${parentId ? ` data-parent="${parentId}"` : ''}>
      <div class="c-box">
        <textarea id="${id}" name="c" rows="1" maxlength="1000" placeholder="${esc(placeholder)}" aria-label="${label}" data-c-input>${esc(value)}</textarea>
        <div class="c-actions">
          <span class="c-hint">Enter 줄바꿈 · ${SUBMIT_KEY}+Enter 등록</span>
          <span class="c-count mono" ${value.length < 800 ? 'hidden' : ''}>${value.length}/1000</span>
          ${parentId ? '<button class="btn small ghost" type="button" data-act="cancel-reply">취소</button>' : ''}
          <button class="btn small" type="submit">등록</button>
        </div>
      </div>
    </form>`;
}
// 내용에 맞춰 높이를 늘린다 (최대 높이를 넘으면 스크롤)
function fitTextarea(el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; }

function commentHtml(p, c, rootId) {
  const reply = c.id !== rootId;
  const canDelete = state.me && (state.me.id === c.user_id || state.me.isAdmin);
  return `
      <div class="comment ${reply ? 'reply' : ''}">
        <span class="avatar" aria-hidden="true">${initial(c.author.nickname)}</span>
        <div class="c-body"><b>${esc(c.author.nickname)}</b><time datetime="${c.created_at}">${ago(c.created_at)}</time>${
          canDelete ? `<button class="del" type="button" data-act="del-comment" data-id="${c.id}" data-post="${p.id}">삭제</button>` : ''
        }<p>${commentText(c.content)}</p>
        <button class="c-reply" type="button" data-act="reply" data-post="${p.id}" data-root="${rootId}" data-nick="${reply ? esc(c.author.nickname) : ''}">답글</button></div>
      </div>`;
}

function commentsHtml(p) {
  if (!state.openComments.has(p.id)) return '';
  const list = state.comments[p.id];
  let body;
  if (!list) body = '<p class="c-empty">불러오는 중…</p>';
  else if (!list.length) body = '<p class="c-empty">아직 댓글이 없어요. 궁금한 점이나 다른 관점을 남겨보세요.</p>';
  else {
    // 답글은 한 단계까지만: 최상위 댓글 아래에 시간순으로 모은다
    const ids = new Set(list.map((c) => c.id));
    const roots = list.filter((c) => !c.parent_id || !ids.has(c.parent_id));
    const r = state.replyTo;
    body = roots.map((root) => {
      const replies = list.filter((c) => c.parent_id === root.id);
      const open = r && r.postId === p.id && r.rootId === root.id;
      const form = open ? commentFormHtml({
        id: `r-input-${root.id}`, postId: p.id, parentId: root.id, label: '답글',
        placeholder: `${root.author.nickname}님에게 답글 남기기`, initial: r.nick ? `@${r.nick} ` : '',
      }) : '';
      return `<div class="thread">${commentHtml(p, root, root.id)}${replies.length || open ? `<div class="replies">${replies.map((c) => commentHtml(p, c, root.id)).join('')}${form}</div>` : ''}</div>`;
    }).join('');
  }
  const form = commentFormHtml({ id: `c-input-${p.id}`, postId: p.id, label: '댓글', placeholder: '댓글 남기기' });
  return `<div class="comments">${body}${form}</div>`;
}

// 그림 자리: 직접 올린 그림 > AI 가 그린 그림 > 그리는 중 표시
function postFigHtml(p) {
  // 그림 데이터가 있으면 이 설계를 바로 돌려 볼 수 있다
  const sim = simDiagramOf(p) ? `<button class="btn small sim-open" type="button" data-act="sim-post" data-id="${p.id}">▶ 이 설계 시뮬레이션</button>`
    : isDrawing(p) ? '<button class="btn small sim-open" type="button" disabled><span class="spinner" aria-hidden="true"></span>시뮬레이션 준비 중</button>' : '';
  if (p.image_url) return `<div class="post-fig"><button class="post-img" type="button" data-act="zoom" data-src="${esc(p.image_url)}" aria-label="다이어그램 크게 보기"><img src="${esc(p.image_url)}" alt="${esc(p.author.nickname)}님의 설계 다이어그램" loading="lazy"></button>${sim}</div>`;
  const ai = p.ai_diagram && aiDiagramUrl(p.ai_diagram);
  if (ai) {
    return `<div class="post-fig"><button class="post-img" type="button" data-act="zoom" data-src="${esc(ai)}" aria-label="AI가 그린 다이어그램 크게 보기"><img src="${esc(ai)}" alt="AI가 글을 보고 그린 설계 다이어그램"></button>
      <p class="ai-fig-note"><span class="chip ai">AI</span>글을 읽고 AI가 그린 그림이에요. 실제 설계와 다를 수 있어요.</p>${sim}</div>`;
  }
  if (isDrawing(p)) return `<div class="post-fig"><div class="ai-fig-wait" role="status"><span class="spinner" aria-hidden="true"></span>AI가 글을 읽고 아키텍처를 그리고 있어요</div></div>`;
  return '<div class="post-fig"></div>';
}

// AI 점수 배지와 펼친 세부 점수. rerenderPost 가 바꿔 끼울 수 있게 비어 있어도 자리는 남긴다.
function postScoreHtml(p) {
  if (p.ai_score != null) {
    return `<button class="post-score" type="button" data-act="toggle-score" data-id="${p.id}" aria-expanded="${state.openScores.has(p.id)}" aria-label="AI 점수 ${p.ai_score}점, 세부 점수 보기">AI <b class="mono">${p.ai_score}</b>점</button>`;
  }
  if (aiScore.busy(p)) return '<span class="post-score wait" role="status"><span class="spinner" aria-hidden="true"></span>AI 채점 중</span>';
  return '<span class="post-score" hidden></span>';
}
function scoreDetailHtml(p) {
  const x = p.ai_review;
  if (!x || p.ai_score == null || !state.openScores.has(p.id)) return '<div class="score-detail" hidden></div>';
  return `<div class="score-detail">
    <p class="score-sum">${esc(x.summary || '')}</p>
    <div class="ai-criteria">${(x.criteria || []).map((c) => `
      <div class="ai-crit">
        <div class="ai-crit-head"><span>${esc(c.name)}</span><b class="mono">${Number(c.score) || 0}<small>/10</small></b></div>
        <div class="ai-bar" aria-hidden="true"><i style="width:${(Number(c.score) || 0) * 10}%"></i></div>
        <p>${esc(c.comment || '')}</p>
      </div>`).join('')}</div>
    <p class="ai-fig-note"><span class="chip ai">AI</span>AI가 매긴 참고용 점수예요. 정답은 하나가 아니에요.</p>
  </div>`;
}

function postHtml(p, rank) {
  const mine = state.me && state.me.id === p.user_id && !p.is_sample;
  const canDelete = state.me && (mine || state.me.isAdmin);
  const long = p.content.length > 520 && !state.expanded.has(p.id);
  return `
  <article class="post ${mine ? 'is-mine' : ''}" id="post-${p.id}">
    <div class="post-head">
      <span class="avatar" aria-hidden="true">${p.is_sample ? '하' : initial(p.author.nickname)}</span>
      <div class="meta"><b>${p.is_sample ? '하루설계 운영진 <span class="chip sample">예시 답안</span>' : esc(p.author.nickname) + (mine ? ' (나)' : '')}</b><span>${ago(p.created_at)}</span></div>
      <div class="tools">
        ${state.sort === 'top' && rank <= 3 && p.like_count > 0 ? `<span class="rank">#${rank}</span>` : ''}
        ${postScoreHtml(p)}
        ${canDelete ? `<button class="btn ghost small danger" type="button" data-act="del-post" data-id="${p.id}">삭제</button>` : ''}
      </div>
    </div>
    ${scoreDetailHtml(p)}
    ${postFigHtml(p)}
    <div class="post-body ${long ? 'clamped' : ''}">${contentHtml(p.content)}</div>
    ${long ? `<button class="more" type="button" data-act="expand" data-id="${p.id}">더 보기</button>` : ''}
    <div class="post-foot">
      ${likeBtn(p)}
      <button class="react" type="button" data-act="toggle-comments" data-id="${p.id}" aria-expanded="${state.openComments.has(p.id)}">${BUBBLE}<span>댓글</span><span class="n">${p.comment_count}</span></button>
    </div>
    ${commentsHtml(p)}
  </article>`;
}

function answersHtml() {
  const list = sortedPosts();
  return `
  <section aria-labelledby="answers-title" style="display:grid;gap:14px">
    <div class="answers-head">
      <h2 id="answers-title">다른 사람들의 설계 <span class="mono" style="color:var(--faint);font-weight:400">${list.length}</span></h2>
      <div class="seg" role="group" aria-label="정렬">
        <button type="button" data-sort="top" aria-pressed="${state.sort === 'top'}">인기순</button>
        <button type="button" data-sort="new" aria-pressed="${state.sort === 'new'}">최신순</button>
      </div>
    </div>
    ${list.length
      ? `<div class="posts">${list.map((p, i) => postHtml(p, i + 1)).join('')}</div>`
      : `<div class="panel empty"><h2>아직 올라온 설계가 없어요</h2><p>첫 번째로 올리면 다른 사람들이 가장 먼저 보게 돼요.</p></div>`}
  </section>`;
}

/* ---------- views ---------- */
function viewTopic(isToday) {
  const topic = currentTopic();
  if (!topic) {
    return `<section class="panel empty"><h2>오늘 공개된 문제가 아직 없어요</h2><p>${state.me?.isAdmin ? '관리자 페이지에서 오늘 날짜로 문제를 등록해 주세요.' : '지난 문제를 먼저 풀어보세요.'}</p>
      <button class="btn primary" type="button" data-nav="${state.me?.isAdmin ? 'admin' : 'archive'}">${state.me?.isAdmin ? '문제 등록하기' : '지난 문제 보기'}</button></section>`;
  }
  return sheetHtml(topic, { isToday }) + answersHtml() + composerHtml(topic);
}

function viewArchive() {
  const list = publishedTopics();
  return `
  <div><h1 class="page-title">지난 문제</h1><p class="page-sub">예전 문제도 지금 풀어볼 수 있어요. 다른 사람들의 답을 비교해 보세요.</p></div>
  ${list.length ? `<div class="list">${list.map((t) => `
    <button class="row" type="button" data-topic="${t.id}">
      <span class="date">${fmtDate(t.publish_date)} (${weekday(t.publish_date)})</span>
      <span class="title">${isBookmarked(t.id) ? '<span class="star" aria-label="즐겨찾기">★</span> ' : ''}${esc(t.title)}</span>
      <span class="n">설계 ${t.post_count}개</span>
    </button>`).join('')}</div>` : `<div class="panel empty"><h2>아직 문제가 없어요</h2></div>`}`;
}

function nextFreeDate() {
  const taken = new Set(state.topics.map((t) => t.publish_date));
  let d = kstDate();
  while (taken.has(d)) d = addDays(d, 1);
  return d;
}

/* ---------- 관리자 지표 ---------- */
const ENDPOINTS = {
  'view /today': ['GET', '오늘의 문제'],
  'view /archive': ['GET', '지난 문제'],
  'view /topic': ['GET', '문제 상세'],
  'view /admin': ['GET', '관리자 로그인'],
  'view /learn': ['GET', '학습 목록'],
  'view /lesson': ['GET', '학습 단원'],
  'post_create ': ['POST', '설계 올리기'],
  'comment_create comment': ['POST', '댓글'],
  'comment_create reply': ['POST', '답글'],
  'like on': ['POST', '좋아요'],
  'like off': ['DELETE', '좋아요 취소'],
  'ai_review ': ['POST', '/api/review · AI 평가'],
  'ai_interview turn': ['POST', '/api/interview · AI 대화'],
  'ai_interview finish': ['POST', '/api/interview · 글로 정리'],
  'subscribe ': ['POST', '이메일 구독'],
  'feedback suggest': ['POST', '의견 · 건의'],
  'feedback question': ['POST', '의견 · 문의'],
  'feedback improve': ['POST', '의견 · 개선'],
  'simulate canvas': ['GET', '시뮬레이션 · 내 설계'],
  'simulate post': ['GET', '시뮬레이션 · 올라온 설계'],
  'simulate explain': ['POST', '/api/simulate · AI 해설'],
};
const fmtNum = (n) => Number(n || 0).toLocaleString('ko-KR');
const fmtSec = (ms) => (ms == null ? '-' : `${(ms / 1000).toFixed(1)}초`);
// 축 눈금이 깔끔하게 떨어지도록 최댓값을 1·2·5 단위로 올린다
function niceMax(v) {
  const p = 10 ** Math.floor(Math.log10(Math.max(1, v)));
  return [1, 2, 5, 10].map((m) => m * p).find((x) => x >= v);
}

// 지표 영역만 다시 그린다 (아래 문제 등록 폼에 입력 중인 내용이 지워지지 않게)
function renderMetrics() {
  const el = $('.metrics');
  if (el) el.outerHTML = metricsHtml();
}

async function loadMetrics(days = state.metrics?.days || 14) {
  state.metrics = { ...(state.metrics || {}), days, loading: true, error: null };
  renderMetrics();
  try { state.metrics = { days, data: await api.adminMetrics(days) }; }
  catch (e) {
    const m = (e && e.message) || '';
    state.metrics = { days, error: /admin_metrics|function|schema cache/i.test(m)
      ? '지표용 DB 설정이 아직 없어요. supabase/2026-10-25-admin-metrics.sql 을 SQL Editor 에서 실행해 주세요.'
      : friendlyError(e) };
  }
  renderMetrics();
}

function statTile(label, value, sub) {
  return `<div class="tile"><span class="tile-label">${label}</span><b class="tile-value mono">${value}</b>${sub ? `<span class="tile-sub">${sub}</span>` : ''}</div>`;
}

function dailyChartHtml(daily) {
  const max = niceMax(Math.max(...daily.map((x) => x.visitors)));
  const step = Math.ceil(daily.length / 7);
  const label = (d) => `${d.slice(5).replace('-', '.')} (${weekday(d)})`;
  return `
  <div class="chart" role="img" aria-label="최근 ${daily.length}일 일별 방문자 수">
    <div class="chart-y mono" aria-hidden="true"><span>${fmtNum(max)}</span><span>${fmtNum(max / 2)}</span><span>0</span></div>
    <div class="chart-plot">
      <i class="grid" style="top:0"></i><i class="grid" style="top:50%"></i><i class="grid base" style="top:100%"></i>
      ${daily.map((d) => `
        <div class="col" tabindex="0" data-tip="${label(d.day)}|방문자 ${fmtNum(d.visitors)}명|페이지뷰 ${fmtNum(d.views)}회">
          <i style="height:${(d.visitors / max) * 100}%"></i>
        </div>`).join('')}
      <div class="chart-tip" hidden></div>
    </div>
    <div class="chart-x mono" aria-hidden="true">${daily.map((d, i) => `<span>${(daily.length - 1 - i) % step === 0 ? d.day.slice(5).replace('-', '.') : ''}</span>`).join('')}</div>
  </div>
  <details class="chart-table"><summary>표로 보기</summary>
    <table><thead><tr><th>날짜</th><th>방문자</th><th>페이지뷰</th></tr></thead>
    <tbody>${[...daily].reverse().map((d) => `<tr><td>${label(d.day)}</td><td class="mono">${fmtNum(d.visitors)}</td><td class="mono">${fmtNum(d.views)}</td></tr>`).join('')}</tbody></table>
  </details>`;
}

function endpointsHtml(endpoints, days) {
  if (!endpoints.length) return '<p class="hint">아직 기록된 요청이 없어요.</p>';
  const max = Math.max(...endpoints.map((e) => e.count));
  return `
  <table class="ep-table">
    <thead><tr><th>요청</th><th>오늘</th><th>${days}일</th><th>실패</th><th>평균 응답</th></tr></thead>
    <tbody>${endpoints.map((e) => {
      // 스폰서 클릭은 path 에 스폰서 id 가 들어 있어서 제목으로 바꿔 보여준다
      const [method, name] = endpointLabel(e.type, e.path);
      return `<tr>
        <td><span class="method">${method}</span>${esc(name)}</td>
        <td class="mono">${fmtNum(e.today)}</td>
        <td><div class="ep-count"><span class="ep-bar" aria-hidden="true"><i style="width:${(e.count / max) * 100}%"></i></span><span class="mono">${fmtNum(e.count)}</span></div></td>
        <td class="mono">${e.errors ? `<span class="ep-err">⚠ ${fmtNum(e.errors)}</span>` : '0'}</td>
        <td class="mono">${fmtSec(e.avg_ms)}</td>
      </tr>`;
    }).join('')}</tbody>
  </table>`;
}

function metricsHtml() {
  const m = state.metrics || { days: 14, loading: true };
  const seg = `<div class="seg" role="group" aria-label="기간">${[7, 14, 30].map((d) => `<button type="button" data-act="metrics-days" data-days="${d}" aria-pressed="${m.days === d}">${d}일</button>`).join('')}</div>`;
  const head = `<div class="metrics-head"><h2>운영 지표</h2>${seg}<button class="btn ghost small" type="button" data-act="metrics-refresh" ${m.loading ? 'disabled' : ''}>${m.loading ? '불러오는 중…' : '새로고침'}</button></div>`;
  if (m.error) return `<section class="panel metrics">${head}<p class="err" role="alert">${esc(m.error)}</p></section>`;
  if (!m.data) return `<section class="panel metrics">${head}<p class="loading">불러오는 중…</p></section>`;
  const d = m.data;
  const today = d.daily[d.daily.length - 1] || { visitors: 0, views: 0 };
  const yesterday = d.daily[d.daily.length - 2];
  const ai = d.endpoints.find((e) => e.type === 'ai_review') || { count: 0, today: 0, errors: 0, avg_ms: null };
  return `
  <section class="panel metrics ${m.loading ? 'is-loading' : ''}">
    ${head}
    <div class="tiles">
      ${statTile('오늘 방문자', fmtNum(today.visitors), yesterday ? `어제 ${fmtNum(yesterday.visitors)}명` : '')}
      ${statTile('오늘 페이지뷰', fmtNum(today.views), yesterday ? `어제 ${fmtNum(yesterday.views)}회` : '')}
      ${statTile(`${d.days}일 방문자`, fmtNum(d.range.visitors), `페이지뷰 ${fmtNum(d.range.views)}회`)}
      ${statTile(`${d.days}일 AI 평가`, fmtNum(ai.count), `실패 ${fmtNum(ai.errors)}건 · 평균 ${fmtSec(ai.avg_ms)}`)}
    </div>
    <h3>일별 방문자</h3>
    ${dailyChartHtml(d.daily)}
    <h3>요청별 횟수</h3>
    ${endpointsHtml(d.endpoints, d.days)}
    <p class="metrics-note">방문자는 브라우저 기준이에요. 관리자 본인의 사용은 빠져 있고, 날짜는 한국 시간 기준이에요.</p>
  </section>`;
}

/* ---------- 스폰서 칸 ---------- */
// 넓은 화면에서는 본문 오른쪽에 붙어 따라오고, 좁은 화면에서는 본문 아래에 놓인다.
// 켜진 광고를 관리자가 정한 순서대로 모두 보여주고, 하나도 없으면 광고 문의 안내를 띄운다.
const CONTACT_EMAIL = 'hazardous10@naver.com';
const CONTACT_HREF = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('하루설계 스폰서 문의')}`;
const safeLink = (url) => (/^https?:\/\//i.test(url || '') ? url : '#');
// 이미지 비율: 원본 비율이 기본이라 잘리지 않는다. 비율을 고르면 꽉 채우기(보일 위치 선택) 또는 전체 보이기.
const SP_RATIOS = [['auto', '원본 비율'], ['1.91', '가로형'], ['4/3', '4:3'], ['1', '정사각']];
const SP_FITS = [['cover', '꽉 채우기'], ['contain', '전체 보이기']];
function spStyle(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const pct = (v) => Math.max(0, Math.min(100, Math.round(Number(v ?? 50)))) || 0;
  return {
    ratio: SP_RATIOS.some(([k]) => k === r.ratio) ? r.ratio : 'auto',
    fit: r.fit === 'contain' ? 'contain' : 'cover',
    x: pct(r.x), y: pct(r.y),
  };
}
function spImgStyle(raw) {
  const st = spStyle(raw);
  if (st.ratio === 'auto') return '';
  return `aspect-ratio:${st.ratio};object-fit:${st.fit};object-position:${st.x}% ${st.y}%`;
}
const bySponsorOrder = (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || b.created_at.localeCompare(a.created_at);
async function refreshSponsors() {
  try { state.sponsors = (await api.listSponsors()).sort(bySponsorOrder); } catch { state.sponsors = []; }
}
function sponsorCardHtml(s, { preview = false } = {}) {
  if (!s) {
    return `<div class="sponsor house"><span class="sponsor-label">스폰서</span>
      <strong>이 자리에 광고를 걸어보세요</strong><p>매일 설계 문제를 푸는 개발자들에게 보여요.</p>
      <a class="btn small" href="${CONTACT_HREF}">광고 문의</a></div>`;
  }
  const st = spStyle(s.image_style);
  return `<a class="sponsor" href="${esc(safeLink(s.link_url))}" target="_blank" rel="sponsored noopener" ${preview ? 'tabindex="-1"' : `data-act="sponsor-click" data-id="${s.id}"`}>
    <span class="sponsor-label">스폰서</span>
    ${s.image_url ? `<img class="${st.ratio === 'auto' ? 'natural' : st.fit}" src="${esc(s.image_url)}" alt="" loading="lazy" style="${spImgStyle(st)}">` : ''}
    <strong>${esc(s.title)}</strong>${s.body ? `<p>${esc(s.body)}</p>` : ''}
    <span class="sponsor-link">${esc((s.link_url || '').replace(/^https?:\/\/(www\.)?/i, '').split('/')[0])} ↗</span></a>`;
}
// 사용자가 끈 광고는 그날(한국 시간) 동안만 이 브라우저에서 숨긴다. 'house' 는 광고 문의 안내 카드.
const SPONSOR_OFF_KEY = 'harusolgye-sponsor-off';
let sponsorOff = { date: '', ids: [] };
try { sponsorOff = JSON.parse(localStorage.getItem(SPONSOR_OFF_KEY)) || sponsorOff; } catch { /* 이번 방문 동안만 기억 */ }
const sponsorIsOff = (id) => sponsorOff.date === kstDate() && sponsorOff.ids.includes(String(id));
function closeSponsor(id) {
  const today = kstDate();
  sponsorOff = { date: today, ids: [...(sponsorOff.date === today ? sponsorOff.ids : []), String(id)] };
  try { localStorage.setItem(SPONSOR_OFF_KEY, JSON.stringify(sponsorOff)); } catch { /* 이번 방문 동안만 기억 */ }
}
const sponsorCloseBtn = (id) => `<button class="sp-close" type="button" data-act="sponsor-close" data-id="${id}" aria-label="오늘은 이 광고 그만 보기" title="오늘은 그만 보기">✕</button>`;
function renderRail() {
  const rail = $('#rail');
  if (!rail) return;
  const show = state.view !== 'admin' && !state.composing;
  rail.hidden = !show;
  const all = state.sponsors.filter((s) => s.active);
  const live = all.filter((s) => !sponsorIsOff(s.id));
  rail.innerHTML = !show ? ''
    : bookmarksHtml() + (live.length ? `${live.map((s) => `<div class="sp-wrap">${sponsorCardHtml(s)}${sponsorCloseBtn(s.id)}</div>`).join('')}<a class="sponsor-ask" href="${CONTACT_HREF}">광고 문의</a>`
    : all.length || sponsorIsOff('house') ? '' : `<div class="sp-wrap">${sponsorCardHtml(null)}${sponsorCloseBtn('house')}</div>`);
}
// 스폰서 위 즐겨찾기한 문제 목록. 아직 공개 전이거나 지워진 문제는 뺀다.
function bookmarksHtml() {
  const byId = new Map(publishedTopics().map((t) => [String(t.id), t]));
  const list = bookmarks.map((id) => byId.get(id)).filter(Boolean);
  return `<div class="feed bookmarks"><h2>즐겨찾기</h2>${list.length
    ? list.map((t) => `<div class="bm-item"><button class="feed-item" type="button" data-topic="${t.id}" ${String(t.id) === String(state.topicId) && state.view !== 'archive' ? 'aria-current="true"' : ''}>
        <span class="what">${esc(t.title)}</span><span class="when">${fmtDate(t.publish_date)} (${weekday(t.publish_date)})</span></button>
        <button class="bm-del" type="button" data-act="bookmark" data-id="${t.id}" aria-label="${esc(t.title)} 즐겨찾기에서 빼기" title="즐겨찾기에서 빼기">✕</button></div>`).join('')
    : '<p class="hint">문제 오른쪽 위의 별을 누르면 여기에 모여요.</p>'}</div>`;
}

/* ---------- 최근 활동 칸 ---------- */
// 넓은 화면에서 본문 왼쪽에 최근 글과 댓글을 보여준다. 답 내용은 빼고 누가 무엇을 했는지만.
// 활동이 없으면 칸을 숨긴다.
const FEED_DAYS = 7, FEED_MAX = 8, FEED_POLL_MS = 90 * 1000;
async function refreshFeed() {
  try {
    const since = new Date(Date.now() - FEED_DAYS * 86400000).toISOString();
    state.feed = (await api.recentActivity({ since, limit: 20 })).sort((a, b) => b.at.localeCompare(a.at));
  } catch { /* 못 불러오면 보던 목록을 그대로 둔다 */ }
}
function feedItemHtml(it, title) {
  const who = `<b>${esc(it.who)}</b>님`;
  const owner = it.owner && it.owner !== it.who ? `<b>${esc(it.owner)}</b>님 글` : '자기 글';
  const what = it.kind === 'post' ? `${who}이 답을 올렸어요` : `${who}이 ${owner}에 댓글을 달았어요`;
  return `<button class="feed-item is-${it.kind}" type="button" data-act="feed-open" data-t="${it.topic_id}" data-p="${it.post_id}" data-c="${it.kind === 'comment' ? 1 : ''}">
    <span class="what">${what}</span>
    ${it.kind === 'comment' ? `<span class="quote">${esc(it.text.slice(0, 80))}</span>` : ''}
    <span class="when">${esc(title)} · ${ago(it.at)}</span></button>`;
}
function renderFeed() {
  const box = $('#feed');
  if (!box) return;
  const titles = new Map(publishedTopics().map((t) => [t.id, t.title]));
  const items = state.feed.filter((it) => titles.has(it.topic_id)).slice(0, FEED_MAX);
  const show = state.view !== 'admin' && !state.composing && items.length > 0;
  box.hidden = !show;
  box.innerHTML = show ? `<div class="feed"><h2>최근 활동</h2>${items.map((it) => feedItemHtml(it, titles.get(it.topic_id))).join('')}</div>` : '';
}
const updateFeed = () => refreshFeed().then(renderFeed);
// 그 문제로 가서 해당 글을 보여준다. 댓글이면 댓글도 펼친다.
async function openFeedItem(topicId, postId, withComments) {
  await openTopic(topicId);
  if (withComments && state.posts.some((p) => p.id === postId) && !state.openComments.has(postId)) {
    state.openComments.add(postId);
    state.comments[postId] = await api.listComments(postId);
    render();
  }
  const el = $(`#post-${postId}`);
  if (!el) return toast('지워진 글이에요.');
  ((withComments && el.querySelector('.comments')) || el).scrollIntoView({ behavior: 'smooth', block: 'start' });
  el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 1600);
}

/* ---------- 관리자: 스폰서 ---------- */
// 수정 중인 광고는 state.editingSponsor 에 두고, 글자 입력은 미리 보기만 다시 그린다
const spBlank = () => ({ id: null, title: '', body: '', link_url: 'https://', active: true, image_url: null, image_style: spStyle(null) });
const spEditing = () => state.editingSponsor || (state.editingSponsor = spBlank());
const spImage = (e) => (state.sponsorFile ? state.sponsorFile.url : e.removeImage ? null : e.image_url);
function spReadForm() {
  const e = spEditing();
  if ($('#sp-title')) Object.assign(e, { title: $('#sp-title').value, body: $('#sp-body').value, link_url: $('#sp-link').value, active: $('#sp-active').checked });
  return e;
}
function spImageCtrlHtml() {
  const e = spEditing(), img = spImage(e), st = spStyle(e.image_style);
  const seg = (name, items, cur) => `<div class="seg" role="group">${items.map(([k, label]) => `<button type="button" data-act="sp-style" data-k="${name}" data-v="${k}" aria-pressed="${cur === k}">${label}</button>`).join('')}</div>`;
  return `<div class="sp-image-ctrl">
    <div class="sp-image-row">
      <label class="btn small" for="sp-image">${img ? '이미지 바꾸기' : '이미지 고르기'}</label>
      <input type="file" id="sp-image" accept="image/*" hidden>
      ${img ? '<button class="btn ghost small danger" type="button" data-act="sponsor-remove-image">이미지 빼기</button>' : ''}
    </div>
    ${img ? `
      <div class="sp-opt"><span>비율</span>${seg('ratio', SP_RATIOS, st.ratio)}</div>
      <div class="sp-opt ${st.ratio === 'auto' ? 'is-idle' : ''}"><span>맞춤</span>${seg('fit', SP_FITS, st.ratio === 'auto' ? '' : st.fit)}</div>
      <div class="sp-opt sp-focus-opt ${st.ratio === 'auto' || st.fit === 'contain' ? 'is-idle' : ''}"><span>보일 위치</span>
        <div class="sp-focus" id="sp-focus" title="보이게 할 부분을 누르거나 끌어 주세요"><img src="${esc(img)}" alt="" draggable="false"><i style="left:${st.x}%;top:${st.y}%"></i></div>
        <small>${st.ratio === 'auto' ? '지금은 원본 비율이라 잘리지 않아요. 위치를 누르면 가로형으로 바꾸고 그 부분이 보이게 잘라요.'
          : st.fit === 'contain' ? '지금은 전체 보이기라 잘리지 않고 남는 곳은 여백이에요. 위치를 누르면 꽉 채우기로 바꿔요.'
          : '사진에서 꼭 보여야 할 부분을 누르거나 끌어 주세요.'}</small></div>` : ''}
  </div>`;
}
function sponsorsAdminHtml() {
  const e = spEditing();
  return `
  <section class="panel sponsors-admin">
    <h2>스폰서 광고</h2>
    <p class="hint">켜 둔 광고가 아래 순서대로 모두 보여요. 켜진 광고가 없으면 광고 문의 안내가 떠요.</p>
    <div class="sponsor-edit">
      <form class="form-grid" id="sponsor-form">
        <div class="field"><label for="sp-title">제목</label><input type="text" id="sp-title" required maxlength="60" placeholder="예: 시스템 설계 면접 스터디 모집" value="${esc(e.title)}"></div>
        <div class="field"><label for="sp-body">설명 <span class="sub">선택, 200자까지</span></label><textarea id="sp-body" maxlength="200" placeholder="한두 줄로 짧게">${esc(e.body || '')}</textarea></div>
        <div class="field"><label for="sp-link">링크</label><input type="text" id="sp-link" required maxlength="500" inputmode="url" placeholder="https://" value="${esc(e.link_url)}"></div>
        <div class="field"><label>이미지 <span class="sub">선택</span></label>${spImageCtrlHtml()}</div>
        <label class="sp-active"><input type="checkbox" id="sp-active" ${e.active ? 'checked' : ''}> 바로 보이기</label>
        <div class="actions">
          ${e.id ? '<button class="btn ghost" type="button" data-act="sponsor-cancel">취소</button>' : ''}
          <button class="btn primary" type="submit">${e.id ? '수정 저장' : '광고 등록'}</button>
        </div>
      </form>
      <div class="sponsor-preview">${sponsorPreviewHtml()}</div>
    </div>
    ${sponsorRowsHtml()}
  </section>`;
}
function sponsorPreviewHtml() {
  const e = spEditing();
  return `<span class="sub">미리 보기 · 실제 칸 너비(240px)</span>${sponsorCardHtml({ ...e, title: e.title || '제목', image_url: spImage(e) }, { preview: true })}`;
}
function sponsorRowsHtml() {
  const rows = state.sponsors;
  return `<div class="sponsor-rows-wrap">${rows.length ? `<div class="list sponsor-rows">${rows.map((s, i) => `
      <div class="row admin-row sponsor-row">
        <span class="sp-order">
          <button class="btn ghost small" type="button" data-act="sponsor-move" data-id="${s.id}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="위로">↑</button>
          <button class="btn ghost small" type="button" data-act="sponsor-move" data-id="${s.id}" data-dir="1" ${i === rows.length - 1 ? 'disabled' : ''} aria-label="아래로">↓</button>
        </span>
        <span class="title">${s.active ? '<span class="chip">보이는 중</span>' : '<span class="chip past">꺼짐</span>'} ${esc(s.title)}<small>${esc(s.link_url)}</small></span>
        <span class="ops">
          <button class="btn small" type="button" data-act="sponsor-toggle" data-id="${s.id}">${s.active ? '끄기' : '켜기'}</button>
          <button class="btn small" type="button" data-act="sponsor-edit" data-id="${s.id}">수정</button>
          <button class="btn small danger" type="button" data-act="sponsor-del" data-id="${s.id}">삭제</button>
        </span>
      </div>`).join('')}</div>` : ''}</div>`;
}
// 입력 중인 글자를 지키려고 이미지 조절 칸과 미리 보기만 다시 그린다
function renderSponsorPreview() {
  spReadForm();
  const box = $('.sponsor-preview');
  if (box) box.innerHTML = sponsorPreviewHtml();
}
function renderSponsorImageCtrl() {
  const c = $('.sp-image-ctrl');
  if (c) c.outerHTML = spImageCtrlHtml();
  renderSponsorPreview();
}
function resetSponsorForm() {
  if (state.sponsorFile) URL.revokeObjectURL(state.sponsorFile.url);
  state.sponsorFile = null; state.editingSponsor = null;
}
// 보일 위치: 원본 썸네일에서 누른 곳을 object-position 으로 쓴다
const spFocus = { dragging: false };
function spSetFocus(ev) {
  const box = $('#sp-focus img');
  if (!box) return;
  const r = box.getBoundingClientRect();
  const e = spEditing();
  e.image_style = { ...spStyle(e.image_style), x: ((ev.clientX - r.left) / r.width) * 100, y: ((ev.clientY - r.top) / r.height) * 100 };
  const st = spStyle(e.image_style);
  e.image_style = st;
  const dot = $('#sp-focus i');
  if (dot) { dot.style.left = `${st.x}%`; dot.style.top = `${st.y}%`; }
  const img = $('.sponsor-preview .sponsor img');
  if (img) img.style.objectPosition = `${st.x}% ${st.y}%`;
}
document.addEventListener('pointerdown', (ev) => {
  if (!ev.target.closest('#sp-focus')) return;
  ev.preventDefault();
  spFocus.dragging = true;
  // 잘리지 않는 상태에서 위치를 고르면 자르는 모드(가로형 · 꽉 채우기)로 바꾼 뒤 위치를 정한다
  const e = spEditing(), st = spStyle(e.image_style);
  if (st.ratio === 'auto' || st.fit === 'contain') {
    e.image_style = { ...st, ratio: st.ratio === 'auto' ? '1.91' : st.ratio, fit: 'cover' };
    renderSponsorImageCtrl();
  }
  spSetFocus(ev);
});
document.addEventListener('pointermove', (ev) => { if (spFocus.dragging) spSetFocus(ev); });
document.addEventListener('pointerup', () => { spFocus.dragging = false; });

/* ---------- 관리자: 이메일 구독자 ---------- */
// 구독 카드에 돌아가며 보일 회사 이름 넣고 빼기
function subCoAdminHtml() {
  const list = [...state.subCompanies].sort((a, b) => a.created_at.localeCompare(b.created_at));
  return `<div class="sub-co-admin"><h3>구독 카드에 보일 회사</h3>
    <p class="hint">"OO에 다니는 분들도 받아보고 있어요"에 ${(SUB_CO_MS / 1000).toFixed(1)}초마다 하나씩 돌아가며 보여요.</p>
    <form class="sub-co-form" id="sub-co-form"><input type="text" id="sub-co-name" required maxlength="30" placeholder="회사 이름 (예: 카카오VX)" aria-label="회사 이름"><button class="btn small primary" type="submit">넣기</button></form>
    ${list.length ? `<ul class="sub-co-list">${list.map((c) => `<li>${esc(c.name)}<button type="button" data-act="del-sub-co" data-id="${c.id}" aria-label="${esc(c.name)} 빼기">✕</button></li>`).join('')}</ul>` : ''}</div>`;
}
function renderSubscribers() {
  const el = $('.subscribers');
  if (el) el.outerHTML = subscribersHtml();
}
async function loadSubscribers() {
  state.subscribers = { ...(state.subscribers || {}), loading: true, error: null };
  renderSubscribers();
  try { const [list, last] = await Promise.all([api.listSubscribers(), api.lastNewsletter()]); state.subscribers = { list, last }; }
  catch (e) {
    const m = (e && e.message) || '';
    state.subscribers = { error: /subscribers|schema cache|does not exist/i.test(m)
      ? '구독용 DB 설정이 아직 없어요. supabase/2026-10-25-subscribers.sql 을 SQL Editor 에서 실행해 주세요.'
      : friendlyError(e) };
  }
  renderSubscribers();
}
// 매일 오전 9시 문제 메일의 마지막 발송 결과
function newsletterHtml(last) {
  const base = '매일 오전 9시에 그날 문제를 구독자에게 메일로 보내요.';
  if (!last) return `<p class="hint">${base}</p>`;
  const when = `${fmtDate(kstDate(new Date(last.started_at)))} ${new Date(last.started_at).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour: 'numeric', minute: '2-digit' })}`;
  const result = !last.finished_at ? '보내는 중이에요' : `${fmtNum(last.sent)}명에게 보냈어요${last.failed ? ` · 실패 ${fmtNum(last.failed)}명` : ''}`;
  return `<p class="hint">${base} 마지막 발송: ${esc(when)}, ${result}</p>${last.error ? `<p class="err">${esc(last.error)}</p>` : ''}`;
}
function subscribersHtml() {
  const s = state.subscribers || { loading: true };
  const list = s.list || [];
  const head = `<div class="metrics-head"><h2>이메일 구독자 ${s.list ? `<span class="mono sub-count">${fmtNum(list.length)}명</span>` : ''}</h2>
    <button class="btn ghost small" type="button" data-act="test-mail" ${state.busy ? 'disabled' : ''}>테스트 메일 받기</button>
    ${list.length ? '<button class="btn ghost small" type="button" data-act="copy-subscribers">주소 모두 복사</button>' : ''}
    <button class="btn ghost small" type="button" data-act="subscribers-refresh" ${s.loading ? 'disabled' : ''}>${s.loading ? '불러오는 중…' : '새로고침'}</button></div>`;
  let body;
  if (s.error) body = `<p class="err" role="alert">${esc(s.error)}</p>`;
  else if (!s.list) body = '<p class="loading">불러오는 중…</p>';
  else if (!list.length) body = '<p class="hint">아직 남긴 이메일이 없어요. 상단 공지에서 이메일을 남기면 여기에 보여요.</p>';
  else body = `<ul class="sub-list">${list.map((x) => `
      <li><span class="sub-email">${esc(x.email)}</span><time datetime="${esc(x.created_at)}">${fmtDate(kstDate(new Date(x.created_at)))}</time>
        <button class="btn ghost small danger" type="button" data-act="del-subscriber" data-id="${x.id}">삭제</button></li>`).join('')}</ul>`;
  return `<section class="panel subscribers">${head}${newsletterHtml(s.last)}${subCoAdminHtml()}${body}</section>`;
}

/* ---------- 관리자: 받은 의견 ---------- */
const FEEDBACK_KINDS = [['suggest', '건의'], ['question', '문의'], ['improve', '개선']];
const feedbackKind = (k) => (FEEDBACK_KINDS.find(([v]) => v === k) || [k, k])[1];
function renderFeedbackAdmin() {
  const el = $('.feedback-admin');
  if (el) el.outerHTML = feedbackAdminHtml();
}
async function loadFeedback() {
  state.feedback = { ...(state.feedback || {}), loading: true, error: null };
  renderFeedbackAdmin();
  try { state.feedback = { list: await api.listFeedback() }; }
  catch (e) {
    const m = (e && e.message) || '';
    state.feedback = { error: /feedback|schema cache|does not exist/i.test(m)
      ? '의견용 DB 설정이 아직 없어요. supabase/2026-10-29-feedback.sql 을 SQL Editor 에서 실행해 주세요.'
      : friendlyError(e) };
  }
  renderFeedbackAdmin();
}
function feedbackAdminHtml() {
  const s = state.feedback || { loading: true };
  const list = s.list || [];
  const head = `<div class="metrics-head"><h2>받은 의견 ${s.list ? `<span class="mono sub-count">${fmtNum(list.length)}개</span>` : ''}</h2>
    <button class="btn ghost small" type="button" data-act="feedback-refresh" ${s.loading ? 'disabled' : ''}>${s.loading ? '불러오는 중…' : '새로고침'}</button></div>`;
  let body;
  if (s.error) body = `<p class="err" role="alert">${esc(s.error)}</p>`;
  else if (!s.list) body = '<p class="loading">불러오는 중…</p>';
  else if (!list.length) body = '<p class="hint">아직 받은 의견이 없어요. 상단 \'개발자 혼내러가기\'에서 남기면 여기에 보여요.</p>';
  else body = `<ul class="fb-list">${list.map((x) => `
      <li><div class="fb-meta"><span class="chip">${esc(feedbackKind(x.kind))}</span><span class="name">${esc(x.nickname || '익명')}</span>${x.contact ? `<span class="fb-contact">${esc(x.contact)}</span>` : ''}
        <time datetime="${esc(x.created_at)}">${fmtDate(kstDate(new Date(x.created_at)))}</time>
        <button class="btn ghost small danger" type="button" data-act="del-feedback" data-id="${x.id}">삭제</button></div>
        <p class="fb-body">${esc(x.body)}</p></li>`).join('')}</ul>`;
  return `<section class="panel feedback-admin">${head}${body}</section>`;
}

/* ---------- 관리자: 요청 모니터링 (시간대별) ---------- */
// 요청 종류마다 색이 하나씩 고정이다 (걸러도 다시 칠하지 않는다). 색만으로 구분하지 않도록 범례·툴팁·표에 이름을 함께 쓴다.
const TL_SERIES = [
  ['view', '페이지 보기', '#2a78d6'],
  ['post_create', '설계 올리기', '#eb6834'],
  ['comment_create', '댓글·답글', '#1baf7a'],
  ['like', '좋아요', '#eda100'],
  ['ai_review', 'AI 평가', '#e87ba4'],
  ['ai_interview', 'AI 대화', '#00a3bf'],
  ['mail_click', '메일 유입', '#c2410c'],
  ['subscribe', '이메일 구독', '#008300'],
  ['sponsor_click', '스폰서 클릭', '#6250d6'],
  ['feedback', '의견 남기기', '#7a5c3d'],
  ['simulate', '시뮬레이션', '#b5179e'],
];
const TL_RANGES = [[24, '24시간'], [168, '7일'], [720, '30일']];
const kstParts = (ms) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
function tlBucketLabel(ms, bucketMs, { long = false } = {}) {
  const p = kstParts(ms);
  if (bucketMs >= 86400000) return `${p.month}.${p.day}`;
  if (bucketMs > 3600000) return long ? `${p.month}.${p.day} ${p.hour}~${String((Number(p.hour) + bucketMs / 3600000) % 24).padStart(2, '0')}시` : `${p.month}.${p.day} ${p.hour}시`;
  return long ? `${p.month}.${p.day} ${p.hour}:00~${p.hour}:59` : `${p.hour}시`;
}
function endpointLabel(type, path) {
  if (type === 'sponsor_click') {
    const s = state.sponsors.find((x) => String(x.id) === String(path));
    return ['CLICK', `스폰서 · ${s ? s.title : `삭제된 광고 #${path}`}`];
  }
  // 메일 유입은 path 가 '날짜' 또는 '날짜 archive'
  if (type === 'mail_click') {
    const [d, link] = String(path || '').split(' ');
    return ['MAIL', `메일 유입 · ${/^\d{4}-/.test(d) ? `${fmtDate(d).slice(5)} 메일` : '날짜 모름'}${link === 'archive' ? ' (지난 문제 링크)' : ''}`];
  }
  return ENDPOINTS[`${type} ${path || ''}`] || ['', `${type} ${path || ''}`.trim()];
}
// 서버는 요청이 있던 칸만 주므로 빈 시간대를 0 으로 채운다
function tlBuckets(d) {
  const n = Math.round((d.hours * 3600000) / d.bucket_ms);
  const rows = Array.from({ length: n }, (_, i) => ({ ts: d.since + i * d.bucket_ms, counts: {}, errs: {} }));
  for (const r of d.series) {
    const row = rows[Math.round((r.ts - d.since) / d.bucket_ms)];
    if (!row) continue;
    row.counts[r.type] = (row.counts[r.type] || 0) + r.count;
    row.errs[r.type] = (row.errs[r.type] || 0) + r.errors;
  }
  return rows;
}
function renderTimeline() {
  const el = $('.timeline');
  if (el) el.outerHTML = timelineHtml();
}
async function loadTimeline(hours = state.timeline?.hours || 24) {
  state.timeline = { only: null, failOnly: false, ...(state.timeline || {}), hours, loading: true, error: null };
  renderTimeline();
  try { state.timeline = { ...state.timeline, data: await api.adminTimeline(hours), loading: false }; }
  catch (e) {
    const m = (e && e.message) || '';
    state.timeline = { ...state.timeline, loading: false, error: /admin_timeline|function|schema cache/i.test(m)
      ? '요청 모니터링용 DB 설정이 아직 없어요. supabase/2026-10-25-admin-timeline.sql 을 SQL Editor 에서 실행해 주세요.'
      : friendlyError(e) };
  }
  renderTimeline();
}
function timelineHtml() {
  const t = state.timeline || { hours: 24, loading: true };
  const seg = `<div class="seg" role="group" aria-label="기간">${TL_RANGES.map(([h, label]) => `<button type="button" data-act="tl-hours" data-hours="${h}" aria-pressed="${t.hours === h}">${label}</button>`).join('')}</div>`;
  const head = `<div class="metrics-head"><h2>요청 모니터링</h2>${seg}<button class="btn ghost small" type="button" data-act="tl-refresh" ${t.loading ? 'disabled' : ''}>${t.loading ? '불러오는 중…' : '새로고침'}</button></div>`;
  if (t.error) return `<section class="panel timeline">${head}<p class="err" role="alert">${esc(t.error)}</p></section>`;
  if (!t.data) return `<section class="panel timeline">${head}<p class="loading">불러오는 중…</p></section>`;
  const d = t.data, rows = tlBuckets(d);
  const shown = TL_SERIES.filter(([k]) => !t.only || t.only === k);
  const value = (r) => shown.reduce((sum, [k]) => sum + (r.counts[k] || 0), 0);
  const fails = (r) => shown.reduce((sum, [k]) => sum + (r.errs[k] || 0), 0);
  const totals = Object.fromEntries(TL_SERIES.map(([k]) => [k, rows.reduce((sum, r) => sum + (r.counts[k] || 0), 0)]));
  const total = shown.reduce((sum, [k]) => sum + totals[k], 0);
  const errors = rows.reduce((sum, r) => sum + fails(r), 0);
  const peak = rows.reduce((a, r) => (value(r) > value(a) ? r : a), rows[0]);
  const max = niceMax(Math.max(1, ...rows.map(value)));
  const H = 180;
  const step = Math.ceil(rows.length / 8);
  const legend = `<div class="tl-legend" role="group" aria-label="요청 종류 거르기">${TL_SERIES.map(([k, label, color]) => `
      <button type="button" class="tl-chip" data-act="tl-only" data-type="${k}" aria-pressed="${t.only === k}" ${t.only && t.only !== k ? 'data-dim' : ''}>
        <i style="background:${color}"></i>${label}<b class="mono">${fmtNum(totals[k])}</b></button>`).join('')}
      ${t.only ? '<button type="button" class="btn ghost small" data-act="tl-only" data-type="">전체 보기</button>' : ''}</div>`;
  const cols = rows.map((r, i) => {
    let segs = '';
    for (const [k, , color] of shown) {
      const n = r.counts[k] || 0;
      if (n) segs += `<i style="height:${Math.max(3, (n / max) * H)}px;background:${color}"></i>`;
    }
    return `<div class="tl-col" tabindex="0" data-i="${i}"><div class="tl-stack">${segs}</div></div>`;
  }).join('');
  const logs = d.recent.filter((r) => (!t.only || r.type === t.only) && (!t.failOnly || r.status >= 400)).slice(0, 100);
  return `
  <section class="panel timeline ${t.loading ? 'is-loading' : ''}">
    ${head}
    <div class="tiles">
      ${statTile(`${TL_RANGES.find(([h]) => h === d.hours)[1]} 요청`, fmtNum(total), t.only ? TL_SERIES.find(([k]) => k === t.only)[1] : '전체 종류')}
      ${statTile('실패', fmtNum(errors), total ? `실패율 ${((errors / total) * 100).toFixed(1)}%` : '')}
      ${statTile('가장 많은 시간대', value(peak) ? tlBucketLabel(peak.ts, d.bucket_ms) : '-', value(peak) ? `${fmtNum(value(peak))}건` : '')}
    </div>
    ${legend}
    <div class="chart tl-chart" role="img" aria-label="${esc(TL_RANGES.find(([h]) => h === d.hours)[1])} 동안 시간대별 요청 수">
      <div class="chart-y mono" aria-hidden="true"><span>${fmtNum(max)}</span><span>${fmtNum(max / 2)}</span><span>0</span></div>
      <div class="chart-plot tl-plot" style="height:${H}px">
        <i class="grid" style="top:0"></i><i class="grid" style="top:50%"></i><i class="grid base" style="top:100%"></i>
        ${cols}
        <div class="chart-tip tl-tip" hidden></div>
      </div>
      <div class="chart-x mono" aria-hidden="true">${rows.map((r, i) => `<span>${(rows.length - 1 - i) % step === 0 ? tlBucketLabel(r.ts, d.bucket_ms) : ''}</span>`).join('')}</div>
    </div>
    <details class="chart-table"><summary>표로 보기</summary>
      <div class="tl-table-wrap"><table><thead><tr><th>시간대</th>${shown.map(([, label]) => `<th>${label}</th>`).join('')}<th>실패</th></tr></thead>
      <tbody>${[...rows].reverse().filter((r) => value(r)).map((r) => `<tr><td>${tlBucketLabel(r.ts, d.bucket_ms, { long: true })}</td>${shown.map(([k]) => `<td class="mono">${fmtNum(r.counts[k] || 0)}</td>`).join('')}<td class="mono">${fmtNum(fails(r))}</td></tr>`).join('') || `<tr><td colspan="${shown.length + 2}">이 기간에는 요청이 없어요.</td></tr>`}</tbody></table></div>
    </details>
    <div class="tl-log-head"><h3>최근 요청</h3>
      <label class="tl-fail"><input type="checkbox" data-act="tl-fail" ${t.failOnly ? 'checked' : ''}> 실패만</label></div>
    ${logs.length ? `<div class="tl-log"><table>
      <thead><tr><th>시간</th><th>요청</th><th>상태</th><th>응답</th><th>방문자</th></tr></thead>
      <tbody>${logs.map((r) => {
        const [method, name] = endpointLabel(r.type, r.path);
        const p = kstParts(new Date(r.created_at).getTime());
        const color = (TL_SERIES.find(([k]) => k === r.type) || [])[2] || 'var(--faint)';
        return `<tr>
          <td class="mono">${p.month}.${p.day} ${p.hour}:${p.minute}:${p.second}</td>
          <td><i class="tl-dot" style="background:${color}"></i><span class="method">${method}</span>${esc(name)}</td>
          <td class="mono">${r.status == null ? '<span class="tl-ok">OK</span>' : r.status >= 400 ? `<span class="ep-err">⚠ ${r.status}</span>` : `<span class="tl-ok">${r.status}</span>`}</td>
          <td class="mono">${r.duration_ms == null ? '-' : fmtSec(r.duration_ms)}</td>
          <td class="mono tl-visitor">${esc(r.visitor || '')}${r.signed_in ? ' · 로그인' : ''}</td></tr>`;
      }).join('')}</tbody></table></div>` : '<p class="hint">조건에 맞는 요청이 없어요.</p>'}
    <p class="metrics-note">시간은 한국 시간이에요. 최근 요청은 최대 200건 중 조건에 맞는 100건까지 보여요. 상태 OK 는 응답 코드를 따로 남기지 않는 요청이에요.</p>
  </section>`;
}
function showTlTip(col) {
  const t = state.timeline, d = t?.data;
  if (!d) return;
  const r = tlBuckets(d)[Number(col.dataset.i)];
  const plot = col.parentElement, tip = plot.querySelector('.tl-tip');
  const shown = TL_SERIES.filter(([k]) => !t.only || t.only === k);
  const lines = shown.filter(([k]) => r.counts[k]).map(([k, label, color]) => `<span class="tl-tip-row"><i style="background:${color}"></i>${label}<b class="mono">${fmtNum(r.counts[k])}</b></span>`).join('');
  const sum = shown.reduce((s, [k]) => s + (r.counts[k] || 0), 0);
  const err = shown.reduce((s, [k]) => s + (r.errs[k] || 0), 0);
  tip.innerHTML = `<b>${tlBucketLabel(r.ts, d.bucket_ms, { long: true })}</b><span>요청 ${fmtNum(sum)}건${err ? ` · 실패 ${fmtNum(err)}건` : ''}</span>${lines}`;
  tip.hidden = false;
  const pr = plot.getBoundingClientRect(), cr = col.getBoundingClientRect(), stack = col.querySelector('.tl-stack').getBoundingClientRect();
  const x = cr.left - pr.left + cr.width / 2;
  tip.style.left = `${Math.min(Math.max(x, tip.offsetWidth / 2), pr.width - tip.offsetWidth / 2)}px`;
  tip.style.top = `${Math.max(tip.offsetHeight, stack.top - pr.top - 8)}px`;
  plot.querySelectorAll('.tl-col.on').forEach((o) => o.classList.remove('on'));
  col.classList.add('on');
}
function hideTlTip(plot) {
  plot.querySelector('.tl-tip').hidden = true;
  plot.querySelectorAll('.tl-col.on').forEach((o) => o.classList.remove('on'));
}

function viewAdmin() {
  if (!state.me?.isAdmin) {
    return `
    <section class="panel" style="max-width:420px;width:100%;justify-self:center">
      <h2>관리자 로그인</h2>
      <p class="hint">${DEMO ? `데모 관리자 코드는 <b class="mono">${esc(CONFIG.DEMO_ADMIN_CODE)}</b>예요.` : '관리자로 등록된 계정만 들어올 수 있어요.'}</p>
      <form class="form-grid" id="admin-login">
        ${DEMO
          ? '<div class="field"><label for="ad-code">관리자 코드</label><input type="password" id="ad-code" required autocomplete="off"></div>'
          : `<div class="field"><label for="ad-email">이메일</label><input type="email" id="ad-email" required autocomplete="username"></div>
             <div class="field"><label for="ad-pw">비밀번호</label><input type="password" id="ad-pw" required autocomplete="current-password"></div>`}
        <p class="err" id="ad-err" role="alert" hidden></p>
        <div class="actions"><button class="btn primary" type="submit">관리자로 들어가기</button></div>
      </form>
    </section>`;
  }
  const e = state.editingTopic || { id: null, title: '', description: '', publish_date: nextFreeDate() };
  const today = kstDate();
  const rows = [...state.topics].sort((a, b) => b.publish_date.localeCompare(a.publish_date));
  return `
  ${metricsHtml()}
  ${timelineHtml()}
  ${subscribersHtml()}
  ${feedbackAdminHtml()}
  ${sponsorsAdminHtml()}
  <div><h1 class="page-title">문제 관리</h1><p class="page-sub">날짜마다 문제 하나가 그날 0시(한국 시간)에 공개돼요. 미래 날짜로 미리 예약해 둘 수 있어요.<br>비어 있는 날은 전날 밤 9시에 AI가 '학습' 단원을 돌아가며 골라 문제를 자동으로 넣어요. 그 전에 직접 넣으면 직접 넣은 문제가 쓰여요.</p></div>
  <section class="panel">
    <h2>${e.id ? '문제 수정' : '새 문제 등록'}</h2>
    <p class="hint">${e.id ? '수정한 내용은 바로 반영돼요.' : `비어 있는 가장 가까운 날짜(${fmtDate(e.publish_date)})로 채워 두었어요.`}</p>
    <form class="form-grid" id="topic-form">
      <div class="two">
        <div class="field"><label for="t-date">공개 날짜</label><input type="date" id="t-date" required value="${e.publish_date}"></div>
        <div class="field"><label for="t-title">제목</label><input type="text" id="t-title" required maxlength="120" placeholder="예: 좋아요 수, 정확하게 세야 할까?" value="${esc(e.title)}"></div>
      </div>
      <div class="field"><label for="t-desc">상황과 조건 <span class="sub">트래픽, 제약, 무엇을 답해야 하는지</span></label>
        <textarea id="t-desc" placeholder="예: 피크 때 초당 5,000번 좋아요가 눌립니다. DB는 MySQL 한 대예요.">${esc(e.description)}</textarea></div>
      <div class="actions">
        ${e.id ? '<button class="btn ghost" type="button" data-act="cancel-edit">취소</button>' : ''}
        <button class="btn" type="button" data-act="ai-topic" title="공개 날짜에 맞는 학습 단원으로 초안을 채워요. 저장은 직접 눌러야 해요.">AI로 만들기</button>
        <button class="btn primary" type="submit">${e.id ? '수정 저장' : '문제 등록'}</button>
      </div>
    </form>
  </section>
  <div class="list">${rows.length ? rows.map((t) => {
    const status = t.publish_date === today ? '<span class="chip">오늘</span>' : t.publish_date > today ? '<span class="chip future">예약</span>' : '<span class="chip past">공개됨</span>';
    return `
    <div class="row admin-row">
      <span class="date">${fmtDate(t.publish_date)} (${weekday(t.publish_date)}) ${status}</span>
      <span class="title">${esc(t.title)}<small>설계 ${t.post_count}개</small></span>
      <span class="ops">
        <button class="btn small" type="button" data-act="edit-topic" data-id="${t.id}">수정</button>
        <button class="btn small danger" type="button" data-act="del-topic" data-id="${t.id}">삭제</button>
      </span>
    </div>`;
  }).join('') : '<div class="row"><span class="title">등록된 문제가 없어요.</span></div>'}</div>`;
}

/* ---------- 학습 (시스템 디자인 기초 단원) ---------- */
// 단원 내용은 사이트에 고정된 글이라 HTML 을 그대로 넣는다. 사용자 입력은 계산기 값뿐이고 그건 esc() 를 거친다.
// 진행 상황(다 한 단원, 고른 퀴즈 답)은 이 브라우저에만 저장한다.
const LEARN_KEY = 'harusolgye-learn';
const LEARN_UNITS = [
  { id: 'u1', title: '1부 · 설계하는 순서', sub: '모호한 요청을 받았을 때 무엇부터 정할지 익혀요' },
  { id: 'u2', title: '2부 · 데이터를 지키는 블록', sub: '여러 사람이 같은 값을 바꿀 때 틀리지 않게 해요' },
  { id: 'u3', title: '3부 · 응답 뒤에 일하는 블록', sub: '메시지 큐, Pub/Sub, 스케줄러로 일을 잃지 않게 넘겨요' },
  { id: 'u4', title: '4부 · 지켜보는 블록', sub: '메트릭과 로그로 문제를 먼저 알아채요' },
  { id: 'u5', title: '마무리', sub: '수업에 없던 문제로 배운 것을 스스로 써 봐요' },
];
const LESSONS = [
  {
    id: 'order', unit: 'u1', min: 8, title: '설계는 순서부터',
    goal: '설계 문제를 받으면 어떤 순서로 생각을 쌓는지 알아요.',
    body: [
      { h: '왜 순서가 필요할까요', b: [
        '“유튜브를 설계해 보세요” 같은 문제는 일부러 흐릿하게 주어져요. 실무에서 받는 요청도 대개 그렇거든요. 그래서 흐릿한 요청을 좁혀 가는 과정 자체가 실력이에요.',
        '문제를 받자마자 상자부터 그리면 익숙한 정답을 끼워 맞추게 돼요. 부하가 두 배라는 말에 바로 서버를 늘리자고 하기 전에, 정말 어디가 느린지부터 물어야 해요.',
      ] },
      { h: '다섯 단계', b: [
        { table: [['단계', '하는 일', '남는 것'],
          ['1. 요구사항', '핵심 기능을 좁히고, 일부러 뺄 것과 지켜야 할 숫자를 적어요', '기능 목록 · 범위 밖 · 숫자 목표'],
          ['2. Core Entities', '주고받고 저장할 핵심 객체의 이름과 뜻을 적어요', '객체 목록 (컬럼은 아직)'],
          ['3. API', '기능마다 필요한 호출과 입출력을 정해요', '요청 · 응답 · 응답의 뜻'],
          ['4. HLD', 'API 하나의 요청이 저장소까지 가는 길을 그리고, 다른 API에 필요한 것을 더해요', '끊기지 않는 그림 한 장'],
          ['5. Deep Dive', '숫자 목표 가운데 중요한 두 곳을 골라 깊게 파요', '개선안 · 잃는 것 · 다시 계산한 숫자']] },
        { tip: '원칙은 하나예요. <b>기능을 먼저 돌아가게 하고, 품질 목표는 그다음에 채워요.</b>' },
        '서버 대수나 저장 용량 계산은 그 결과에 따라 선택이 달라질 때만 HLD나 Deep Dive 중간에 해요. 모든 것을 미리 계산할 필요는 없어요.',
      ] },
      { h: '데이터를 파악하는 일곱 질문', b: [
        '저장소와 처리 구성요소는 감으로 고르지 않아요. 이 질문에 하나씩 답하다 보면 고를 것이 좁혀져요.',
        { ul: ['지금 데이터는 얼마나 큰가요?', '시간이 지나면 어떤 속도로 늘어나나요?', '다른 시스템이나 사용자는 이 데이터를 어떻게 쓰나요?', '읽기가 많나요, 쓰기가 많나요?',
          '강한 일관성이 필요한가요, 최종 일관성으로 충분한가요?', '데이터를 잃지 않아야 하는 정도(신뢰성)는 얼마인가요?', '지켜야 할 개인정보나 규제가 있나요?'] },
      ] },
      { h: '흔한 실패 열 가지', b: [
        { table: [['실패', '이렇게 보여요'],
          ['분산 시스템 기초가 얕아요', '일관성·복제·샤딩을 용어로만 말해요'],
          ['블록을 검은 상자로 다뤄요', '이름은 아는데 부하와 장애에서 어떻게 움직이는지 몰라요'],
          ['요구사항 없이 설계부터 해요', '범위 밖이 비어 있어요'],
          ['트레이드오프를 말하지 못해요', '장점만 있고 포기한 것이 없어요'],
          ['규모 감각이 없어요', '트래픽, 데이터 크기, 성장 속도에 숫자가 없어요'],
          ['장애와 성능 저하를 무시해요', '무엇이 깨지면 사용자가 무엇을 보는지 말하지 못해요'],
          ['정답 구조에 매달려요', '이유 없이 외운 구조를 그대로 그려요'],
          ['API와 데이터 모델 감각이 약해요', '상자는 있는데 인터페이스와 스키마가 없어요'],
          ['발표처럼 진행해요', '함께 검토할 자리가 일방적인 브리핑이 돼요'],
          ['조건이 바뀌어도 그대로예요', '새 조건이 들어와도 처음 그림을 고집해요']] },
        { ul: ['코드는 쓰지 않아요. 지금은 설계를 이야기하는 시간이에요.', '생각을 소리 내어 말해요. 말하지 않으면 함께 보는 사람이 판단할 수 없어요.',
          '숫자를 말할 땐 어떤 가정에서 나왔는지 함께 말해요.', '모르는 것은 모른다고 해요. 설명을 듣거나 조건이 바뀌기도 해요.'] },
        '이 목록을 기계적으로 따르는 것도 함정이에요. 준비한 질문만 하거나 처음 낸 아이디어를 억지로 방어하면 금방 티가 나요. 순서는 생각을 정리하는 도구예요.',
      ] },
    ],
    quiz: [
      { q: '설계 문제를 일부러 모호하게 내는 이유로 가장 알맞은 것은?', c: ['출제 시간을 아끼려고', '모호한 요청을 좁혀 가는 능력을 보려고', '정답이 하나라서 힌트를 줄이려고', '모든 기능을 설계하는지 보려고'], a: 1, why: '실무의 요청도 처음엔 흐릿해요. 무엇을 만들지 묻고 가정을 세워 범위를 좁히는 것이 설계 실력의 큰 부분이에요.' },
      { q: '“부하가 두 배로 늘었어요”라는 말을 들었어요. 가장 먼저 할 일은?', c: ['서버를 두 배로 늘린다', '데이터베이스를 샤딩한다', '사용자가 늘었는지, 어느 구간이 느려졌는지 숫자로 확인한다', '캐시를 하나 더 둔다'], a: 2, why: '병목이 어디인지 모르고 장치를 더하면 엉뚱한 곳을 고치게 돼요. 먼저 숫자로 확인해요.' },
    ],
    practice: '오늘 문제를 열고, 이번 답안에서 다룰 범위를 한 문장으로 적어 보세요. 예: “핵심 기능 두 개만 깊게 다루고, 나머지는 범위 밖으로 둘게요.” 이어서 요청 하나가 사용자에서 저장소까지 어디를 거치는지, 그중 한 곳이 멈추면 화면에 무엇이 보일지 한 줄로 써 봐요.',
  },
  {
    id: 'functional', unit: 'u1', min: 6, title: '기능 요구사항과 범위 밖',
    goal: '핵심 기능(P0)을 고르고, 뺀 것에 이유를 붙일 수 있어요.',
    body: [
      { h: '기능은 한 문장으로', b: [
        '기능 요구사항은 “사용자가 무엇을 하면, 시스템이 무엇을 돌려주는가”를 적은 문장이에요.',
        { tip: '예: 사용자가 재생을 누르면, 서버는 기기와 네트워크에 맞는 화질의 스트림 주소를 돌려줘요.' },
        '이 문장에 ‘빠르게’, ‘안정적으로’ 같은 말은 넣지 않아요. 그런 말은 다음 단원에서 숫자로 바꿔요. 재생이 8초 걸린다는 신고는 기능이 고장 난 게 아니라, 아직 적지 않은 지연 목표를 어긴 거예요.',
      ] },
      { h: 'P0 고르기', b: [
        'P0은 빠지면 그 서비스라고 부를 수 없는 기능이에요. 두세 개면 충분해요. 핵심 몇 개를 깊게 설계해도 판단력은 충분히 보여요.',
      ] },
      { h: '범위 밖에도 이유를', b: [
        '범위 밖은 일부러 뺀 기능 목록이에요. 적어 두지 않으면 “이건 왜 없나요?”에 답하기 어렵고, 모르는 사이에 범위를 넘어가요.',
        '항목마다 지금 하지 않는 이유를 한 줄 붙여요. “나중에 할게요”는 이유가 아니에요.',
        { ul: ['<b>좋은 이유</b>: 핵심 흐름을 보여 주는 데 필요 없어요 / 지연 목표와 전송 방식이 완전히 달라 따로 설계할 문제예요 / 이미 다룬 저장 방식의 반복이에요',
          '<b>약한 이유</b>: 나중에 할게요 / 시간이 없어요 / 어려워 보여요'] },
      ] },
    ],
    quiz: [
      { q: '“영상 재생까지 8초나 걸려요”라는 신고는 어디서 다룰까요?', c: ['기능 요구사항 (재생 기능 결함)', '비기능 요구사항 (지연 목표)', '범위 밖', 'API 설계'], a: 1, why: '재생 기능은 동작했어요. 어긴 것은 아무도 적지 않은 지연 목표라서 비기능 요구사항에서 숫자로 다뤄요.' },
      { q: '범위 밖 항목의 이유로 가장 알맞은 것은?', c: ['라이브 방송: 나중에 할게요', '라이브 방송: 지연 목표와 전송 방식이 달라 따로 설계해야 해요', '라이브 방송: 어려워요', '라이브 방송: 사용자가 적을 것 같아요'], a: 1, why: '왜 지금 설계에서 빼도 되는지를 근거로 설명해야 해요.' },
    ],
    practice: '오늘 문제의 P0 기능 두세 개와, 범위 밖 기능 세 개를 이유와 함께 적어 보세요.',
  },
  {
    id: 'nonfunctional', unit: 'u1', min: 10, title: '비기능 요구사항을 숫자로', tool: 'downtime',
    goal: '가용성, 확장성, 성능, 신뢰성에 숫자와 단위를 붙여요.',
    body: [
      { h: '네 가지 축', b: [
        { table: [['항목', '묻는 것', '적는 법'],
          ['가용성', '지금 쓸 수 있나요?', '퍼센트 → 1년 다운타임으로 바꿔 보기'],
          ['확장성', '사용자가 10배가 돼도 버티나요?', 'DAU, 피크 QPS, 하루에 쌓이는 데이터'],
          ['성능', '얼마나 기다리나요?', 'p99 시간 (평균 말고)'],
          ['신뢰성', '맡긴 것이 끝까지 무사한가요?', '잃어도 되는 양 (예: 0건)']] },
        '‘빠르게’는 지켜졌는지 확인할 방법이 없어요. 숫자가 있어야 서버 대수와 복제 수를 정할 수 있어요.',
      ] },
      { h: '가용성은 다운타임으로', b: [
        '99%와 99.9%는 비슷해 보이지만 1년으로 바꾸면 3.65일과 8.76시간이에요. 9가 하나 늘 때마다 멈춰도 되는 시간이 10분의 1로 줄어요. 99.99%면 한 달에 약 4분이라, 사람이 알림을 받고 고치기 전에 지나가요. 이 정도부터는 자동 복구가 필요해요.',
        '목표는 기능마다 달라도 돼요. 시청이 멈추면 모두가 알아채지만, 업로드는 잠깐 실패해도 다시 하면 돼요.',
      ] },
      { h: '평균 대신 p99', b: [
        '요청 1,000건 가운데 980건이 0.5초, 20건이 8초 걸렸다면 평균은 0.65초예요. 빨라 보이지만 p99는 8초예요. 100명 중 2명은 8초를 기다렸다는 뜻이에요. 평균은 느린 사람을 가려요.',
      ] },
      { h: '일관성은 어디까지 양보할까', b: [
        '데이터를 여러 서버에 복제하면 값을 맞추는 데 시간이 걸려요. <b>강한 일관성</b>은 누가 언제 읽어도 방금 쓴 값이 보이는 것이고, <b>최종 일관성</b>은 잠깐 예전 값이 보여도 곧 같아지는 것이에요.',
        '<b>CAP</b>은 네트워크가 끊긴 순간의 선택이에요. 끊긴 쪽에서 오류를 낼지(C), 예전 값이라도 답할지(A) 골라요. <b>PACELC</b>는 평소의 선택까지 더해요. 평소에는 복제를 기다려 정확하게 답할지(C), 가까운 복제본에서 빠르게 답할지(L) 골라요.',
        { table: [['데이터', '끊겼을 때', '평소', '분류'], ['좋아요 수', '예전 숫자라도 보여요', '가까운 곳에서 바로', 'PA/EL'], ['계정·비밀번호', '틀린 값 대신 오류', '최신 값을 확인한 뒤', 'PC/EC']] },
        '한 서비스 안에서도 데이터마다 다르게 골라요.',
      ] },
    ],
    quiz: [
      { q: '가용성 99.9%는 1년에 대략 얼마나 멈춰도 된다는 뜻일까요?', c: ['약 52분', '약 8.8시간', '약 3.65일', '약 5분'], a: 1, why: '(1 − 0.999) × 8,760시간 ≈ 8.76시간이에요.' },
      { q: '성능 목표를 평균 대신 p99로 적는 이유는?', c: ['계산이 쉬워서', '평균은 소수의 매우 느린 요청을 가리기 때문', 'p99가 항상 더 작아서', '관례라서'], a: 1, why: '평균이 빨라 보여도 일부 사용자는 오래 기다릴 수 있어요. p99는 그 사람들을 보여 줘요.' },
      { q: '홈 피드(추천 영상 목록)에 가장 어울리는 선택은?', c: ['PC/EC: 늘 최신, 끊기면 오류', 'PA/EL: 끊겨도 예전 목록, 평소엔 빠르게', '강한 일관성만 쓴다', '피드는 복제하지 않는다'], a: 1, why: '새 영상이 몇 초 늦게 보여도 불편하지 않아요. 대신 피드가 늘 빠르게 열리는 쪽을 얻어요.' },
    ],
    practice: '오늘 문제의 비기능 요구사항 네 줄을 숫자와 단위로 적어 보세요. 가용성은 아래 계산기로 다운타임을 확인해 보세요.',
  },
  {
    id: 'entities-api', unit: 'u1', min: 7, title: 'Core Entities와 API',
    goal: '주고받을 객체를 꼽고, 응답이 “무엇이 끝났다는 뜻인지” 정해요.',
    body: [
      { h: 'Core Entities: 이름과 한 줄 뜻만', b: [
        '객체 이름은 기능 요구사항의 명사에서 나와요. 범위 밖 기능 때문에만 필요한 객체는 적지 않아요.',
        '끝나는 시점이 다르면 나눠요. 영상 서비스라면 업로드된 <b>Video</b>와 화질별로 변환된 <b>VideoFile</b>을 나눠요. 업로드가 끝난 때와 볼 수 있게 된 때가 다르기 때문이에요.',
        '컬럼과 인덱스는 HLD에서 정말 필요해질 때 채워요. 여기서 오래 머물면 그림을 그리기도 전에 시간이 다 가요.',
      ] },
      { h: 'API: 응답의 뜻까지', b: [
        { table: [['응답', '뜻'], ['201 + id', '저장이 끝났어요'], ['202 + id', '받아 두었어요. 처리는 아직이에요 (예: 인코딩 전)'], ['409', '지금 상태와 충돌해요 (예: 재고 없음)']] },
        '요청한 사람은 요청 본문의 user_id가 아니라 <b>인증 토큰</b>에서 확인해요. 본문으로 받으면 남의 이름으로 글을 쓸 수 있어요.',
      ] },
      { h: '멱등성: 두 번 보내도 한 번처럼', b: [
        '모바일에서는 요청은 서버에 닿았는데 응답만 사라지는 일이 흔해요. 그러면 앱은 같은 요청을 다시 보내요.',
        '“좋아요 +1”은 다시 보낼 때마다 숫자가 올라요. “내 반응을 좋아요로 바꿔요(PUT)”는 몇 번 보내도 결과가 같아요. 새로 만드는 요청(POST)에는 <b>요청 키</b>를 붙여, 같은 키는 처음 결과를 돌려줘요.',
      ] },
    ],
    quiz: [
      { q: '영상 업로드 API가 202를 돌려줬어요. 무엇이 끝났을까요?', c: ['인코딩까지 끝나 바로 볼 수 있다', '파일을 받아 저장했지만 변환은 아직이다', '아무것도 끝나지 않았다', '업로드가 실패했다'], a: 1, why: '202는 접수했다는 뜻이에요. 볼 수 있게 됐는지는 영상의 처리 상태로 확인해요.' },
      { q: '재전송돼도 안전한 좋아요 API는?', c: ['POST /videos/{id}/likes (+1)', 'PUT /videos/{id}/reaction {like}', 'GET /videos/{id}/like', 'POST /likes?count=1'], a: 1, why: '상태를 “좋아요”로 지정하는 요청은 몇 번 보내도 결과가 같아요(멱등).' },
    ],
    practice: '오늘 문제의 Core Entities를 이름과 한 줄 뜻으로 적고, P0 기능의 API마다 응답이 무엇이 끝났다는 뜻인지 써 보세요.',
  },
  {
    id: 'hld', unit: 'u1', min: 12, title: 'HLD와 가용성 계산', tool: 'avail',
    goal: '요청 경로를 끊김 없이 그리고, 직렬 가용성과 2중화를 계산해요.',
    body: [
      { h: 'API 하나부터 그려요', b: [
        'API 하나를 골라 요청이 들어와 처리되고 저장된 뒤 응답으로 돌아가는 길을 그려요. 그다음 다른 API에 필요한 구성요소를 하나씩 더해요. P0 요청이 사용자에서 저장소까지 끊기지 않으면 HLD는 끝이에요.',
        '응답이 기다리지 않아도 되는 무거운 일(예: 영상 변환)은 <b>비동기</b>로 떼어 내요. 사용자는 바로 응답을 받고, 무거운 일은 뒤에서 돌아요.',
      ] },
      { h: '직렬 가용성은 곱해요', b: [
        '요청이 여러 구성요소를 차례로 거쳐야 하면 전체 가용성은 각 가용성의 곱이에요. 99.9% 두 개면 99.8%, 일곱 개면 약 99.3%예요. 구성요소가 늘면 고장 날 곳도 늘어요.',
        '응답을 기다리지 않는 비동기 구성요소는 곱에서 빼요. 잠시 멈춰도 사용자는 응답을 받으니까요.',
        { tip: '다운타임 = (1 − 곱) × 8,760시간. 예: 99.79%면 약 18.4시간이에요.' },
      ] },
      { h: '2중화와 그 조건', b: [
        '같은 구성요소를 두 대 두면 둘이 함께 죽을 때만 멈춰요. 한 대의 가용성이 a라면 2중화한 가용성은 <b>1 − (1 − a)²</b>예요. 99.9%가 99.9999%가 돼요.',
        '전부 두 배로 두면 비용도 두 배예요. 곱을 가장 많이 깎는 <b>가장 약한 것부터</b> 2중화하고, 목표에 닿으면 멈춰요.',
        '이 계산은 두 대가 <b>서로 상관없이</b> 죽어야 맞아요. 같은 가용 영역(정전 한 번에 같이 꺼짐)이나 같은 배포 파이프라인(나쁜 배포 한 번에 같이 죽음)을 쓰면 한 대일 때로 돌아가요.',
        '지연은 더해요. 모바일 첫 구간이 수십 ms라, 서버 안쪽을 아무리 줄여도 그 아래로는 못 내려가요.',
      ] },
    ],
    quiz: [
      { q: '99.9% 구성요소 두 개를 직렬로 이었어요. 전체 가용성은?', c: ['99.9%', '약 99.8%', '약 99.99%', '약 99.0%'], a: 1, why: '0.999 × 0.999 ≈ 0.998이에요.' },
      { q: '99.9% 구성요소를 서로 상관없이 죽게 2중화하면?', c: ['99.95%', '99.99%', '99.9999%', '그대로 99.9%'], a: 2, why: '1 − (0.001)² = 0.999999예요.' },
      { q: '2중화한 두 대가 같은 가용 영역과 같은 배포 파이프라인을 써요. 실제 가용성은?', c: ['계산대로 99.9999%', '한 대일 때(99.9%) 쪽으로 돌아간다', '오히려 더 높다', '0%'], a: 1, why: '정전이나 나쁜 배포 한 번에 두 대가 함께 죽어서, 서로 상관없다는 가정이 깨져요.' },
    ],
    practice: '오늘 문제의 HLD를 캔버스로 그리고, 동기 구성요소만 골라 아래 계산기로 직렬 가용성과 다운타임을 계산해 보세요. 목표에 못 미치면 무엇부터 2중화할지 정해 보세요.',
  },
  {
    id: 'bottleneck', unit: 'u1', min: 10, title: 'Deep Dive: 병목을 숫자로', tool: 'queue',
    goal: '이용률과 대기 배수로 병목을 증명하고, 몇 대가 필요한지 구해요.',
    body: [
      { h: 'Deep Dive는 두 곳만', b: [
        '비기능 목표 가운데 중요한 두 곳을 골라요. 곳마다 <b>단순한 안 → 한계 → 개선안 → 개선하면 잃는 것 → 목표 다시 확인</b> 순서로 이야기해요.',
      ] },
      { h: '이용률과 대기 배수', b: [
        '<b>이용률</b> = 피크 QPS ÷ (한 대 처리 용량 × 대수). 이용률이 높아질수록 잠깐 몰린 요청이 줄을 서요.',
        '<b>대기 배수</b> ≈ 1 ÷ (1 − 이용률). 50%면 2배, 75%면 4배, 90%면 10배예요. 비례해서 늘지 않고 끝에서 급격히 커져요. 그래서 보통 이용률 70% 아래로 대수를 정해요.',
        { tip: '필요한 대수 = 피크 QPS ÷ (처리 용량 × 0.7), 올림.' },
      ] },
      { h: '저장소는 접근 패턴으로 나눠요', b: [
        { table: [['데이터', '패턴', '어울리는 곳'], ['계정', '적고, 정확해야 해요', '관계형 (강한 일관성)'], ['메타데이터', '읽기가 압도적', '관계형 또는 NoSQL + 캐시'], ['썸네일 참조', '키로 여러 장을 빠르게', '키-값 / wide column'], ['큰 파일', '크고 바뀌지 않아요', 'Blob 저장소 + CDN']] },
        '한곳에 몰면 큰 파일 쓰기가 몰릴 때 작은 로그인 조회까지 느려지고, 각자 따로 키우지도 못해요.',
        '같은 데이터를 여러 대에 나누는 <b>샤딩</b>은 쓰기를 흩어 주지만, 샤드 키가 아닌 조건의 조회는 모든 샤드를 뒤져야 해요. 그래서 샤드 키는 가장 잦은 조회가 한 샤드에서 끝나게 골라요.',
        '조회는 고르게 퍼지지 않아요. 인기 콘텐츠는 사용자 가까운 CDN에, 가끔 보는 것은 원본에서 내보내는 식으로 층을 나눠요.',
      ] },
    ],
    quiz: [
      { q: '이용률이 90%라면 대기 배수는 대략?', c: ['1.1배', '2배', '10배', '90배'], a: 2, why: '1 ÷ (1 − 0.9) = 10배예요.' },
      { q: '피크 6,000 QPS, 한 대 4,000 QPS. 이용률 70% 아래로 두려면 몇 대?', c: ['2대', '3대', '4대', '6대'], a: 1, why: '6,000 ÷ (4,000 × 0.7) ≈ 2.1 → 올려서 3대예요.' },
      { q: '샤드 키를 고르는 기준으로 가장 알맞은 것은?', c: ['값이 가장 긴 컬럼', '가장 자주 쓰는 조회가 한 샤드에서 끝나는 키', '만든 시각', '아무 키나 같다'], a: 1, why: '자주 쓰는 조회가 여러 샤드를 뒤지면 샤딩의 이득이 사라져요.' },
    ],
    practice: '오늘 문제에서 병목이라고 생각하는 곳 하나를 골라, 피크 QPS 가정을 밝히고 이용률·대기 배수·필요한 대수를 계산해 보세요.',
  },
  {
    id: 'evaluate', unit: 'u1', min: 10, title: '설계 평가와 단일 장애점', tool: 'avail',
    goal: '처음 정한 요구사항과 설계를 숫자로 맞춰 보고, 모자란 곳은 고치거나 한계로 적어요.',
    body: [
      { h: '두 번 맞춰 봐요', b: [
        'Deep Dive까지 마쳤다고 끝이 아니에요. 처음 적은 요구사항을 다시 꺼내 설계와 하나씩 맞춰 봐요. 기능 요구사항은 HLD의 어느 경로가 채우는지, 비기능 요구사항은 Deep Dive의 어느 장치가 맡고 숫자로 채웠는지 적어요.',
        { table: [['비기능 요구', '맡은 장치', '숫자로 확인하는 법'],
          ['성능: 첫 화면 p99 2초', 'CDN, 분산 캐시', '시청 경로의 누적 지연을 목표와 비교'],
          ['확장성: 피크 6,000 QPS', 'API 서버 수평 확장', '병목 카드의 이용률이 70% 아래인지'],
          ['가용성: 시청 99.99%', '2중화', '직렬 곱을 1년 다운타임으로 바꿔 비교'],
          ['신뢰성: 올린 영상은 잃지 않음', '원본 저장소와 복제', '몇 벌로 복제하는지']] },
        '장치 이름만 있고 숫자가 없으면 대조가 끝나지 않은 거예요. API만 정하고 저장 구조를 그리지 않은 기능도 남은 한계에 적어요.',
      ] },
      { h: '단일 장애점부터 없애요', b: [
        '하나만 멈춰도 서비스 전체가 멈추는 곳을 <b>단일 장애점(SPOF)</b>이라고 해요. 카드가 모두 한 대씩이면 전부가 단일 장애점이에요.',
        '카드 열한 장이 직렬로 이어지면 곱이 99.35% 근처까지 떨어져요(1년 약 57시간). 이때 99.9% 카드 여섯 장만 2중화해도 다운타임이 13분의 1로 줄어요. <b>가장 약한 카드부터</b> 2중화하고, 목표에 닿으면 멈춰요.',
        '로드 밸런서도 예외가 아니에요. 로드 밸런서 하나가 99.99%면, 뒤를 아무리 2중화해도 전체는 99.99%를 넘지 못해요. 두 대를 두고 한 대가 죽으면 다른 한 대가 같은 주소를 넘겨받게 해요.',
        '리전 하나가 통째로 멈추는 경우는 여러 리전 앞의 <b>글로벌 로드 밸런서</b>가 맡아요. 보통 DNS로 동작해서 살아 있는 리전의 주소만 알려 줘요.',
        { tip: '목표를 기능마다 다르게 정했다면 경로를 나눠 계산해요. 시청 경로가 CDN과 파일 저장소 두 장뿐이라면, 그 둘만 2중화해도 시청은 99.99%를 넘어요.' },
      ] },
      { h: '포기한 것과 남은 한계', b: [
        '결정마다 고른 것과 잃는 것을 한 줄씩 적어요. 피드를 최종 일관성으로 두면 새 업로드가 사람마다 조금씩 늦게 보여요. 캐시를 여러 곳에 나누면 무효화와 운영이 복잡해져요. 2중화하면 비용이 늘고 두 벌을 같은 값으로 맞춰야 해요.',
        '채우지 못한 요구는 숨기지 말고 <b>남은 한계</b>로 적어요. 한계가 하나도 없다면 다시 살펴봐야 해요. 고르지 않은 대안 하나와 <b>그 대안을 다시 검토할 조건</b>도 적어요. 예: 퍼블릭 CDN 비용이 직접 운영하는 비용보다 커지는 지역이 생기면 프라이빗 CDN을 검토해요.',
      ] },
      { h: '처음 보는 문제로 확인해요', b: [
        '같은 순서를 다른 문제에도 쓸 수 있어야 해요. 인스타그램 피드나 알림 발송 시스템에 유튜브 답안을 옮겨 적으면 미달이에요. 기능 요구사항과 범위 밖부터 새 문제에 맞게 다시 써요.',
        { table: [['단계', '인스타그램 피드', '알림 발송'],
          ['기능', '사진 올리기, 팔로우, 피드 보기', '알림 접수, 채널별 발송, 결과 조회'],
          ['비기능', '피드 p99 500ms, 새 글은 몇 초 늦어도 돼요', '하루 2,000만 건 중 40%가 저녁 한 시간에 몰려 초당 약 2,200건'],
          ['Deep Dive', '쓸 때 팔로워 피드에 넣을지, 읽을 때 모을지', '큐로 고르게 보내기, 외부 발송사 속도 제한, 요청 키로 중복 막기']] },
      ] },
    ],
    quiz: [
      { q: '99.99% 로드 밸런서 한 대 뒤에 99.9% 카드 여러 장이 직렬로 있어요. 99.9% 카드를 모두 2중화하면 전체는?', c: ['99.9999%를 넘는다', '로드 밸런서 때문에 99.99%를 넘지 못한다', '그대로 99.9%다', '100%가 된다'], a: 1, why: '곱은 가장 낮은 항보다 클 수 없어요. 로드 밸런서까지 2중화해야 99.99%를 넘겨요.' },
      { q: '설계 평가에서 남은 한계를 적는 이유로 알맞은 것은?', c: ['점수를 깎이지 않으려고', '목표에 못 미친 것을 숨기지 않고, 다음에 무엇을 고칠지 남기려고', '형식상 필요해서', '한계가 많을수록 좋은 설계라서'], a: 1, why: '숫자로 확인했는데 모자라면 고치거나 한계로 적어요. 그래야 다음 결정의 근거가 돼요.' },
      { q: '하루 2,000만 건 중 40%가 저녁 6시부터 한 시간에 몰려요. 그 시간의 초당 건수는 대략?', c: ['약 230건', '약 2,200건', '약 8,000건', '약 2만 건'], a: 1, why: '800만 ÷ 3,600초 ≈ 2,222건이에요.' },
    ],
    practice: '오늘 문제의 답안에 대조표를 붙여 보세요. 비기능 요구마다 맡은 장치와 숫자를 적고, 아래 계산기로 2중화 전후의 가용성을 비교한 뒤 남은 한계 세 줄을 적어요.',
  },
  {
    id: 'botec', unit: 'u1', min: 12, title: '자원 추정과 봉투 뒷면 계산', tool: 'botec',
    goal: '가정을 밝히고, 서버 대수·저장 용량·대역폭의 자릿수를 빠르게 맞춰요.',
    body: [
      { h: '자릿수를 맞추는 계산', b: [
        '정확한 값보다 자릿수가 중요해요. 서버가 8대인지 8,000대인지에 따라 설계가 통째로 달라지니까요. 그리고 <b>가정을 밝히지 않은 숫자는 믿을 수 없어요.</b>',
        '계산은 결과에 따라 선택이 달라질 때만 HLD나 Deep Dive 중간에 해요. 모든 자원을 미리 계산하라는 뜻은 아니에요. 결과가 서비스 규모에 비해 터무니없으면(DAU 수백만에 서버 두 대) 다시 계산해요.',
      ] },
      { h: '외워 두면 좋은 자릿수', b: [
        { table: [['동작', '대략'], ['L1 / L2 / L3 캐시 참조', '1 / 3 / 13 ns'], ['메모리 참조', '100 ns'], ['1KB 압축', '3 µs'], ['메모리에서 1MB 순차 읽기', '9 µs'], ['SSD에서 1MB 순차 읽기', '200 µs'], ['같은 데이터센터 왕복', '500 µs'], ['디스크에서 1MB 순차 읽기 / 탐색', '2 ms / 4 ms'], ['미국 서부 ⇄ 동부 왕복', '약 70 ms']] },
        '단위가 하나 올라갈 때마다 1,000배예요(ns → µs → ms). 계산할 땐 CPU 작업이 X면, 메모리 작업은 10X, IO 작업은 100X처럼 자릿수로 잡아요.',
        { table: [['대상', '한 대가 처리하는 쿼리 (QPS)'], ['MySQL', '약 1,000'], ['키-값 저장소', '약 10,000'], ['캐시 서버', '10만 ~ 100만']] },
        '“MySQL이 초당 2,000 쿼리를 처리한다”는 말을 들으면 어떤 쿼리인지, 어떤 사양인지부터 되물어요.',
      ] },
      { h: '서버 한 대는 몇 RPS일까', b: [
        '요청 하나에 명령어 350만 개, 명령어 하나에 1클럭, 3.5GHz라면 요청 하나에 CPU 1ms가 들어요. 코어 하나가 초당 1,000건, 64코어 서버는 약 <b>64,000 RPS</b>예요. 명령어가 두 배면 RPS는 절반이에요.',
      ] },
      { h: 'DAU에서 서버 대수로', b: [
        '평균 QPS = DAU × 사람당 하루 요청 ÷ 86,400초. 하루 요청이 1억 건이면 평균 약 1,160 QPS예요.',
        '서버 대수를 정하는 건 평균이 아니라 <b>피크</b>예요. DAU 5억, 한 사람 하루 20번이면 하루 100억 건이에요. 모두 같은 1초에 온다고 보면 157,000대가, 80%가 하루의 20%(4.8시간)에 몰린다고 보면(파레토) 약 8대가 나와요. 방법은 같고 가정 하나로 2만 배가 갈려요.',
        '피크 가정으로 설계했다면 그 가정이 깨지는지 모니터링으로 지켜보고, 넘치는 부하는 로드 셰딩·서킷 브레이커·스로틀링으로 버텨요.',
        '대수가 정해지면 한 달 비용 = 대수 × 시간당 가격 × 730시간으로 바로 구해요.',
      ] },
      { h: '저장 용량과 대역폭', b: [
        '1분에 500시간 분량이 올라오고 압축 영상 1분이 6MB라면, 1분에 180GB, 하루 약 259TB, 1년 약 95PB예요. 이건 압축본 하나만 센 값이에요. 원본도 보관하고 여러 화질로 따로 저장하니 실제로는 훨씬 커요.',
        '대역폭은 업로드와 시청 비율로 구해요. 업로드에 480Gbps가 들고 업로드 : 시청 = 1 : 300이면 시청은 144Tbps예요.',
        { tip: '저장 용량 = 하루에 생기는 양 × 크기 × 보관 일수 × 복제 수' },
      ] },
    ],
    quiz: [
      { q: 'DAU 1,000만, 한 사람이 하루 10번 요청해요. 평균 QPS는 대략?', c: ['약 116', '약 1,160', '약 11,600', '약 1억'], a: 1, why: '1억 ÷ 86,400 ≈ 1,157이에요.' },
      { q: '같은 서비스인데 서버가 15만 대, 8대로 두 답이 나왔어요. 무엇 때문일까요?', c: ['둘 중 하나는 계산 실수', '피크 부하를 어떻게 가정했는지가 달라서', '서버 사양이 달라서', '반올림 때문에'], a: 1, why: '총량보다 동시에 몰리는 양을 어떻게 가정하느냐가 대수를 정해요.' },
      { q: '요청 하나에 명령어 700만 개, CPI 1, 3.5GHz, 64코어라면 서버 한 대의 RPS는?', c: ['약 8,000', '약 16,000', '약 32,000', '약 64,000'], a: 2, why: '요청 하나에 2ms, 코어당 초당 500건, 64코어면 32,000이에요.' },
      { q: '압축본만 셌을 때 실제 필요한 저장 용량보다 작게 나오는 이유를 고르면?', c: ['썸네일과 메타데이터가 영상보다 커서', '원본도 보관하고 여러 화질로 따로 저장해서', '1분당 6MB 환산이 틀려서', '복제를 하지 않아서'], a: 1, why: '썸네일과 메타데이터는 영상에 비하면 아주 작아요. 원본과 화질별 파일이 용량을 키워요.' },
    ],
    practice: '오늘 문제의 DAU와 사람당 요청 수를 가정하고, 아래 계산기로 피크 QPS와 서버 대수, 한 달 비용을 구해 보세요. 어떤 가정을 썼는지 답안에 함께 적어요.',
  },
  {
    id: 'blocks', unit: 'u2', min: 8, title: '빌딩 블록 고르기',
    goal: '어느 시스템에나 나오는 블록을 알고, 요구사항에서 출발해 고르고 빼요.',
    body: [
      { h: '되풀이해 나오는 부품', b: [
        '배달 앱을 설계해도, 쇼핑몰을 설계해도 로드 밸런서와 데이터베이스, 캐시가 또 나와요. 이렇게 어느 시스템에나 나오는 구성요소를 <b>빌딩 블록</b>이라고 해요. 블록을 따로 익혀 두면, 문제를 풀 때는 그 문제만의 로직에 집중할 수 있어요.',
        { table: [['블록', '하는 일'],
          ['DNS', '이름을 지금 접속할 서버 주소로 바꿔요'],
          ['로드 밸런서', '요청을 여러 서버에 나누고, 죽은 서버는 빼요'],
          ['데이터베이스', '저장·조회·수정해요. 복제와 파티셔닝을 다뤄요'],
          ['키-값 저장소', '키 하나로 값을 빠르게 찾아요 (세션 등)'],
          ['CDN', '이미지·영상을 사용자 가까운 엣지에 미리 둬요'],
          ['시퀀서', '겹치지 않고 대략 시간순인 ID를 발급해요'],
          ['분산 캐시', '자주 읽는 데이터를 앞에 둬 원본을 보호해요'],
          ['메시지 큐', '할 일을 줄 세우고, 받는 쪽이 제 속도로 꺼내요'],
          ['Pub/Sub', '사실 하나를 구독한 여러 곳에 한꺼번에 알려요'],
          ['Rate Limiter', '한도를 넘는 요청을 빨리 거절해 뒤쪽을 지켜요'],
          ['Blob 저장소', '크고 바뀌지 않는 파일을 통째로 담아요'],
          ['분산 검색', '수집·색인·검색으로 단어로 문서를 찾아요'],
          ['서비스 모니터링', '지표를 모아 문제가 커지기 전에 알아채요'],
          ['분산 로깅', '흩어진 로그를 요청 id 하나로 이어 봐요'],
          ['태스크 스케줄러', '정해진 시각의 작업을 서버가 여러 대여도 한 번만 실행해요'],
          ['샤디드 카운터', '한 값에 몰리는 쓰기를 여러 조각으로 나눠요']] },
      ] },
      { h: '요청 하나가 지나는 순서', b: [
        '사용자는 DNS로 주소를 찾고, Rate Limiter와 로드 밸런서를 지나 API 서버에 닿아요. API 서버는 응답에 필요한 캐시와 저장소를 바로 부르고(<b>응답 전</b>), 기다리지 않아도 되는 일은 큐나 Pub/Sub에 넘겨요(<b>응답 후</b>). 모니터링과 로깅은 모든 구성요소 곁에서 숫자와 기록을 모아요(<b>곁에서</b>).',
        '블록만으로 설계가 끝나지는 않아요. 서비스만의 로직(API 서버)과 그 서비스라서 필요한 부품(유튜브의 인코더)을 더해 완성해요.',
      ] },
      { h: '고르는 순서', b: [
        { ul: ['기능 요구사항 하나를 골라요. 예: 영상 스트리밍', '그 기능에 걸린 비기능 요구를 확인해요. 예: 지연이 작아야 해요', '그 요구를 채우는 블록을 골라요. 예: CDN', '<b>그 블록이 보장하지 않는 것</b>을 적어요. 예: 원본이 죽으면 캐시에 없는 영상은 내보내지 못해요'] },
        '4번을 건너뛰면 블록 이름만 늘어놓은 설계가 돼요. 맥락도 대안도 없이 기술 이름만 나열하는 것을 <b>이름 대기(name-dropping)</b>라고 해요.',
        '쓰지 않기로 한 블록에도 이유를 붙여요. 예: 좋아요처럼 한 값에 쓰기가 몰리는 기능이 P0에 없으니 샤디드 카운터는 쓰지 않아요. 고르지 않은 이유를 말할 수 있어야 고른 이유에도 설득력이 생겨요.',
      ] },
    ],
    quiz: [
      { q: '블록을 고를 때 마지막으로 꼭 적어야 하는 것은?', c: ['블록의 제품 이름', '그 블록이 보장하지 않는 것', '블록의 가격', '그 블록을 쓰는 회사 목록'], a: 1, why: '보장하지 않는 것을 알아야 그 빈틈을 다른 블록이나 장치로 메울 수 있어요.' },
      { q: '응답이 나간 뒤에 일하는 블록끼리 묶은 것은?', c: ['데이터베이스, 분산 캐시', '메시지 큐, Pub/Sub, 태스크 스케줄러', 'DNS, 로드 밸런서', 'CDN, Blob 저장소'], a: 1, why: '큐·Pub/Sub·스케줄러는 사용자가 기다리는 길 밖에서 일을 이어받아요.' },
    ],
    practice: '오늘 문제의 P0 기능마다 필요한 블록을 고르고, 블록마다 푸는 요구와 보장하지 않는 것을 한 줄씩 적어요. 쓰지 않을 블록 세 개와 그 이유도 적어 보세요.',
  },
  {
    id: 'consistency', unit: 'u2', min: 10, title: '일관성 모델과 실패 모델',
    goal: '데이터마다 필요한 일관성을 고르고, 노드가 죽는 방식을 구분해요.',
    body: [
      { h: '원격 호출은 함수 호출이 아니에요', b: [
        '응답이 오지 않을 때 세 경우가 똑같이 보여요. 요청이 가다가 사라졌거나, 서버가 처리하다 죽었거나, 처리는 끝났는데 응답만 사라졌거나요.',
        '그래서 다시 보내야 하는데, 처리가 끝난 경우엔 두 번 처리될 수 있어요. 재시도를 하려면 받는 쪽이 <b>멱등</b>해야 해요.',
      ] },
      { h: '일관성의 사다리', b: [
        { table: [['모델', '보장', '어울리는 곳'],
          ['최종 일관성', '언젠가 같아져요', '좋아요 수, 조회수'],
          ['인과 일관성', '원인과 결과의 순서만 지켜요', '댓글과 답글'],
          ['순차 일관성', '모두가 같은 하나의 순서로 봐요', '단체 채팅방'],
          ['선형화(강한)', '쓰기가 확인되면 이후 모든 읽기가 그 값을 봐요', '재고, 잔액']] },
        '아래로 갈수록 강하지만 느리고, 복제본 하나가 답하지 않으면 쓰기가 멈출 수 있어요. 필요한 만큼만 고르면 돼요.',
        'ACID의 C(제약 조건을 지키는 것)와 CAP의 C(최신 값을 읽는 것)는 이름만 같고 뜻이 달라요.',
      ] },
      { h: '노드가 죽는 다섯 방식', b: [
        { table: [['방식', '모습', '어려운 점'],
          ['Fail-stop', '멈추고 다들 바로 알아요', '가장 쉬워요'],
          ['Crash', '말없이 멈춰요', '타임아웃까지 기다려야 알아요'],
          ['Omission', '메시지를 못 보내거나 못 받아요', '살아 있는데 대답이 없어요'],
          ['Temporal', '맞는 답이 너무 늦게 와요 (GC 멈춤 등)', '답이 맞아서 더 알아채기 어려워요'],
          ['Byzantine', '앞뒤 안 맞는 엉뚱한 값을 줘요', '가장 어려워요']] },
        '2중화 계산은 “죽으면 바로 안다”는 가정 위에 있어요. Crash나 Temporal에서는 멀쩡한 쪽으로 넘어가지 못하고 기다리니, <b>타임아웃</b>과 실패가 이어지는 상대를 잠시 끊는 <b>서킷 브레이커</b>를 둬요.',
      ] },
    ],
    quiz: [
      { q: '답글이 원래 댓글보다 먼저 보이면 안 돼요. 필요한 모델은?', c: ['최종 일관성', '인과 일관성', '순차 일관성', '선형화'], a: 1, why: '원인(댓글)과 결과(답글)의 순서만 지키면 돼요. 더 강한 모델은 필요 이상이에요.' },
      { q: 'GC로 3초 멈췄다가 맞는 답을 늦게 돌려줬어요. 어떤 실패일까요?', c: ['Fail-stop', 'Crash', 'Temporal', 'Byzantine'], a: 2, why: '결과는 맞는데 너무 늦게 온 경우예요.' },
    ],
    practice: '오늘 문제의 저장소마다 필요한 일관성 모델을 이유와 함께 한 줄씩 적어 보세요. 그중 하나가 Crash로 죽으면 사용자가 얼마나 기다리다 무엇을 보는지도 써 보세요.',
  },
  {
    id: 'concurrency', unit: 'u2', min: 12, title: '마지막 한 개를 지키는 법',
    goal: '동시에 몰리는 쓰기에서 초과 판매를 막는 네 가지 방법을 비교해요.',
    body: [
      { h: '읽고 나서 쓰면 생기는 일', b: [
        '남은 수량을 읽고, 0보다 크면 1을 빼서 저장한다고 해 봐요. 두 요청이 동시에 1을 읽으면 둘 다 성공해요. 한쪽 변경이 덮여 사라지는 <b>갱신 손실</b>이에요.',
        '판단을 데이터베이스 안으로 옮겨요. 조건과 증감을 한 문장에 담으면 같은 행은 차례로 처리돼 한 요청만 성공해요.',
        { code: "UPDATE inventory SET stock = stock - 1\n WHERE sku = 'A' AND stock >= 1;  -- 바뀐 행이 0이면 품절" },
        '서버 메모리의 잠금은 서버가 두 대만 돼도 소용없어요. 여러 행을 잡을 땐 늘 같은 순서로 잠가 교착 상태를 피해요.',
      ] },
      { h: '네 가지 방법', b: [
        { table: [['방법', '얻는 것', '잃는 것'],
          ['조건부 UPDATE', '정확해요', '인기 상품 한 행에 잠금이 몰려요'],
          ['캐시 원자 연산', '앞단에서 빠르게 걸러요', 'DB와 한 트랜잭션이 아니라 값이 어긋날 수 있어요'],
          ['샤디드 카운터', '경합을 흩어 처리량이 올라요', '바닥 근처에선 남았는데 매진으로 보일 수 있어요'],
          ['예약 단위 행 풀', '예약과 기록을 한 트랜잭션으로 묶어요', '행이 떨어지면 보충 전까지 실패해요']] },
        '캐시는 앞단에서 걸러내는 데만 쓰고, <b>판매 확정은 데이터베이스</b>에서 해요. 캐시가 죽으면 DB로 바로 보내되, DB가 버티는 만큼만 받게 속도를 제한해요.',
      ] },
      { h: '예약이라는 모델', b: [
        '가진 수량(on_hand)과 예약된 수량(reserved)을 나눠요. 팔 수 있는 수량은 on_hand − reserved예요. 결제 중인 주문이 잡은 수량을 셀 곳이 생겨요.',
        '결제를 끝내지 않은 예약은 만료 시각을 두고 정리해요. 결제 확정과 만료가 겹치면 둘 다 예약 행을 잠그고 상태를 다시 확인해, 먼저 바꾼 쪽만 이기게 해요.',
        '“있어 보여요”(조회)와 “확보했어요”(예약 성공)는 다른 약속이에요.',
      ] },
    ],
    quiz: [
      { q: '두 요청이 수량 1을 동시에 읽고 각자 0을 저장했어요. 이 현상은?', c: ['교착 상태', '갱신 손실', '팬텀 읽기', '캐시 스탬피드'], a: 1, why: '한쪽 변경이 다른 쪽에 덮여 사라졌어요.' },
      { q: '캐시로 재고를 빼더라도 판매 확정을 DB에서 하는 이유는?', c: ['캐시는 원자 연산이 없어서', '캐시와 DB는 한 트랜잭션으로 묶이지 않아 중간 실패 시 어긋나서', 'DB가 늘 더 빨라서', '캐시는 값을 하나만 저장해서'], a: 1, why: '캐시에서 뺀 직후 서버가 죽으면 두 값이 어긋나요.' },
    ],
    practice: '오늘 문제에서 여러 사람이 같은 값을 동시에 바꾸는 곳이 있는지 찾아보세요. 있다면 네 방법 중 무엇을 쓰고 무엇을 잃는지 적어 보세요.',
  },
  {
    id: 'case-inventory', unit: 'u2', min: 15, title: '사례: 재고 관리 시스템',
    goal: '“없는 물건을 팔지 않는다”는 약속 하나를 끝까지 지키는 설계를 따라가요.',
    body: [
      { h: '먼저 물어볼 것', b: [
        '“쇼핑몰의 재고 관리 시스템을 설계하세요.” 상품은 SKU(색·사이즈까지 나눈 가장 작은 재고 단위)로, 창고마다 따로 세요. 문제에 빠진 정보는 묻고, 답을 못 들으면 가정을 세우고 진행해요.',
        { table: [['질문', '답이 없을 때의 가정'],
          ['SKU 전체로 셀까, 창고별로 셀까?', 'SKU와 창고별로 세요'],
          ['초과 판매는 절대 안 되나요?', '원칙적으로 안 돼요'],
          ['재고는 언제 잡나요?', '결제를 시작할 때 잡고, 결제가 끝나면 확정해요'],
          ['목록 화면에도 실시간 수량이 필요한가요?', '품절 여부만 거의 실시간, 수량은 대략'],
          ['얼마나 빠르고, 얼마나 몰리나요?', '예약 응답 p99 50ms, 인기 상품 하나에 초당 수천 건']] },
      ] },
      { h: '요구사항과 숫자 하나', b: [
        '기능은 셋이에요. 살 수 있는지 조회하기, 수량을 예약하고 결제 결과에 따라 확정·해제하기, 입고·반품·조정 반영하기. 결제 승인, 배송, 상품 검색은 다른 시스템의 일이라 범위 밖이에요.',
        '설계를 바꿀 숫자도 하나 어림해요. 같은 행을 바꾸는 요청은 차례로 처리되니, 한 건이 잠금을 2ms 쥐면 그 행은 <b>초당 500건</b> 정도가 한계예요. 인기 상품의 초당 수천 건은 행 하나로 받을 수 없으니 따로 대비해야 해요.',
      ] },
      { h: '가진 수량과 예약된 수량', b: [
        { table: [['Entity', '뜻'], ['InventoryItem', 'SKU·창고별 가진 수량(on_hand)과 예약된 수량(reserved)'], ['Reservation', '주문 하나를 위해 유효기간 동안 잡아 둔 수량'], ['StockMovement', '입고·출고·반품·조정 같은 변동의 근거(원장)']] },
        '팔 수 있는 수량은 on_hand − reserved예요. 조회 API는 “지금 있어 보여요”라는 힌트일 뿐이고, 수량을 <b>확보했다는 약속</b>은 예약 API가 201을 돌려줄 때 생겨요. 모자라면 409예요. 예약 요청에는 요청 키를 받아요.',
        '화면에는 살 수 있다고 나왔는데 예약이 409라면, “방금 품절됐어요”와 함께 다른 창고나 입고 알림을 보여 줘요.',
      ] },
      { h: '불변식을 흔드는 세 장면', b: [
        '요청이 어떤 순서로 몰려도 늘 참이어야 하는 조건을 <b>불변식</b>이라고 해요. 여기서는 <code>0 ≤ reserved ≤ on_hand</code>, 그리고 예약은 확정이나 해제 하나로만 끝나요.',
        { table: [['장면', '지키는 장치'],
          ['마지막 한 개에 예약 두 건이 동시에', '조건부 UPDATE (on_hand − reserved ≥ 1일 때만 reserved를 늘려요). 바뀐 행이 0이면 409'],
          ['결제 성공과 예약 만료가 같은 순간에', '둘 다 예약 행을 잠그고 상태와 만료 시각을 다시 확인해요. 늦게 온 쪽은 바뀐 상태를 보고 물러나요'],
          ['응답이 사라져 같은 요청이 다시', '요청 키에 유일 제약. 이미 처리했으면 처음 결과를 돌려줘요']] },
        '이미 해제된 예약에 결제 성공이 늦게 오면 재고를 임의로 다시 빼지 않아요. 그사이 다른 사람이 가져갔을 수 있으니, 새로 잡거나 결제를 취소하는 흐름으로 보내요.',
      ] },
      { h: '인기 상품과 최종 설계', b: [
        'SKU를 샤딩해도 쓰기는 그 행 하나에 몰리니 소용없어요. 정말 잠금 대기가 병목인지 먼저 재고, 맞다면 요청 수 제한·캐시 앞단·샤디드 카운터·행 풀 중에서 골라요. 일반 상품은 조건부 UPDATE 하나면 충분해요. 가게마다 하루 30개 파는 한정 메뉴처럼 규모가 작으면 장치를 빼는 것도 규모 감각이에요.',
        '최종 설계에는 Rate Limiter(DB가 버티는 만큼만 들여보내요), 인기 상품 캐시(매진 뒤 요청을 앞에서 409로 돌려보내요), 만료 워커, 원장 대사 작업(원장으로 현재 수량을 다시 맞춰요), API 서버와 DB 2중화가 들어가요. 판매 확정은 여전히 DB에서 해요.',
        '캐시가 초당 5,000건 가운데 95%를 걸러 주면 DB에는 250건만 닿아요. 그런데 캐시가 죽으면 5,000건이 그대로 몰리니, DB가 1,000건까지 버틴다면 Rate Limiter는 800건 정도로 잡아요. 막힌 사용자에게는 “매진”이 아니라 <b>429와 잠시 뒤 다시 시도하라는 안내</b>를 보여 줘요.',
        { tip: '캐시를 넣으면 DB는 20배 가벼워지지만, 직렬 곱에는 카드가 하나 늘어 가용성이 내려가요. 그래서 캐시가 죽으면 DB로 우회하게 해 <b>캐시를 필수 경로에서 빼는 것</b>까지 생각해요.' },
        '예약 유효기간은 결제를 마치는 시간의 p99에 여유를 더해(예: 10분) 시작하고, 운영하며 조정해요. 너무 짧으면 결제 중인 정상 주문이 취소되고, 너무 길면 재고가 묶여요.',
      ] },
    ],
    quiz: [
      { q: '한 건이 잠금을 2ms 쥔다면, 인기 상품 행 하나가 처리할 수 있는 예약은 초당 대략?', c: ['50건', '500건', '5,000건', '50,000건'], a: 1, why: '1초 ÷ 2ms = 500건이에요. 초당 수천 건은 행 하나로 받을 수 없어요.' },
      { q: '결제 성공이 도착했는데 그 예약은 방금 만료 워커가 해제했어요. 알맞은 처리는?', c: ['해제된 재고를 다시 빼서 확정한다', '재고를 임의로 빼지 않고, 새로 잡거나 결제 취소 흐름으로 보낸다', '만료를 취소하고 예약을 되살린다', '성공 응답만 돌려준다'], a: 1, why: '해제된 수량은 그사이 다른 사람이 가져갔을 수 있어요. 다시 빼면 초과 판매가 생겨요.' },
      { q: '캐시가 죽어 Rate Limiter에 막힌 사용자에게 보여 줄 것은?', c: ['매진됐어요', '요청이 많아요, 잠시 뒤 다시 시도해 주세요 (429)', '결제가 완료됐어요', '아무것도 보여 주지 않아요'], a: 1, why: '재고는 남아 있어요. 매진이라고 하면 살 수 있는 사람을 돌려보내게 돼요.' },
    ],
    practice: '오늘 문제에 “늘 참이어야 하는 조건(불변식)”이 있는지 찾아보세요. 있다면 그 조건을 흔드는 장면 세 가지와, 장면마다 지키는 장치를 적어요.',
  },
  {
    id: 'deploy', unit: 'u2', min: 7, title: '배포 전에 정할 세 가지',
    goal: '배포 직후 무엇을 보고 언제 되돌릴지 미리 정해요.',
    body: [
      { h: '세 가지를 미리', b: [
        { table: [['정할 것', '예'],
          ['되돌리는 방법과 시간', '재배포 10분 / 기능 플래그 끄기 1분'],
          ['볼 숫자와 배포 전 값', '5xx 0.05%, p99 120ms, 초당 요청 8만 (지난주 같은 시간대)'],
          ['되돌릴 조건', '5xx가 배포 전 두 배를 넘은 채 5분, p99가 목표를 넘은 채 5분']] },
        '배포한 뒤에 기준을 정하면 눈앞의 숫자에 맞춰 느슨해지기 쉬워요. 사용자가 피해를 보는 시간은 <b>알아채는 시간 + 되돌리는 시간</b>이에요.',
      ] },
      { h: '무엇을 볼까', b: [
        '오류율, p99, 요청 수, 성공 건수처럼 <b>사용자가 겪는 일</b>을 먼저 봐요. CPU는 원인을 좁힐 때 써요.',
        '조용한 이상도 봐요. 새 앱이 잘못된 주소로 요청하면 서버 오류율은 오히려 깨끗해 보여요. <b>요청 수가 갑자기 줄었는지</b>, 200인데 빈 결과가 늘었는지도 봐요.',
        '값이 한 번 튄 것으론 되돌리지 않게 지속 시간을 붙여요. 다만 초과 판매처럼 한 건도 안 되는 조건은 바로 되돌려요.',
        '프런트엔드는 브라우저 오류와 화면 그리는 시간을, 모바일은 되돌릴 수 없으니 단계적 출시와 원격 설정을 미리 준비해요.',
      ] },
    ],
    quiz: [
      { q: '배포 직후 CPU는 평소와 같고 5xx는 0건인데 요청 수가 절반이 됐어요. 판단은?', c: ['오류가 없으니 정상', '요청이 서버까지 못 오고 있을 수 있으니 어디서 끊겼는지 확인하고 되돌릴지 정한다', '서버를 늘린다', '내일 다시 본다'], a: 1, why: '서버에 닿지 않은 요청은 오류율에도 CPU에도 잡히지 않아요.' },
      { q: '되돌릴 조건에 “5분 이어지면”처럼 지속 시간을 붙이는 이유는?', c: ['계산이 쉬워서', '잠깐 튄 값에 멀쩡한 배포를 되돌리지 않으려고', '알림 비용을 줄이려고', '관례라서'], a: 1, why: '한 번 튄 값만으로 되돌리면 정상 배포를 자꾸 되돌리게 돼요.' },
    ],
    practice: '오늘 문제의 핵심 API에 새 버전을 배포한다고 가정하고, 되돌리는 방법과 시간, 볼 숫자와 배포 전 값, 되돌릴 조건을 한 줄씩 적어 보세요.',
  },
  {
    id: 'queue', unit: 'u3', min: 12, title: '메시지 큐: 잃지 않고 한 번만',
    goal: 'outbox와 inbox로 저장과 전달 사이의 틈을 메워요.',
    body: [
      { h: '큐가 하는 일', b: [
        '보내는 쪽과 받는 쪽 사이에서 메시지를 맡아 둬요. 받는 쪽이 잠시 멈추거나 요청이 몰려도 큐에 쌓였다가 제 속도로 처리돼요.',
        '대신 쌓인 만큼 늦어져요. 초당 300건이 들어오고 200건만 처리하면 10분에 6만 건이 쌓이고, 다 빠지는 데 5분이 더 걸려요. 지연 목표가 짧다면 피크 전에 소비자를 늘려요.',
        '처리하면 지우는 <b>큐</b>(RabbitMQ, SQS)와, 순서대로 쌓아 두고 읽은 위치(오프셋)만 기록하는 <b>로그</b>(Kafka)가 있어요. 로그는 여러 소비자 그룹이 같은 메시지를 따로 읽고, 버그를 고친 뒤 다시 읽기도 쉬워요.',
      ] },
      { h: '넣을 때: outbox', b: [
        'DB 저장과 큐 발행은 한 트랜잭션으로 묶이지 않아요. 저장 후 발행 전에 죽으면 이벤트가 사라져요.',
        '<b>outbox</b>: 보낼 이벤트를 같은 트랜잭션으로 DB 테이블에 함께 써요. 따로 도는 <b>릴레이</b>가 그 행을 읽어 큐로 보내고 표시해요. 서버가 죽어도 행이 남아 있으니 이벤트는 결국 나가요.',
      ] },
      { h: '꺼낼 때: 확인 시점과 inbox', b: [
        '받자마자 확인(ack)하면 처리 중 죽을 때 메시지를 잃어요(최대 한 번). 처리 후 확인하면 잃지 않지만 중복될 수 있어요(<b>최소 한 번</b>). 실무는 최소 한 번 + 중복 거르기예요.',
        '<b>inbox</b>: 처리한 이벤트 id를 기본 키로 저장해요. 같은 id가 다시 오면 넣지 못하니 건너뛰어요. inbox 기록과 업무 처리는 같은 트랜잭션에, 큐 확인은 그 커밋 다음에 해요.',
        '메일·푸시처럼 밖으로 나가는 일은 inbox로 못 막으니, 바깥 서비스에 요청 키를 넘겨요.',
      ] },
      { h: '순서와 실패', b: [
        { ul: ['순서는 파티션 안에서만 지켜져요. 같은 가게 이벤트를 순서대로 처리하려면 가게 id를 파티션 키로 써요.',
          '실패하면 1, 2, 4초처럼 늘려 가며 다시 시도해요(지수 백오프). 끝내 실패하면 DLQ로 옮겨 뒤 메시지를 막지 않게 해요.',
          '밀린 정도는 쌓인 개수보다 <b>가장 오래 기다린 메시지의 나이</b>로 봐요. 소비자는 파티션 수까지만 늘릴 수 있어요.'] },
      ] },
    ],
    quiz: [
      { q: 'outbox를 쓰는데, 주문 저장 직후 발행 전에 서버가 죽었어요. 어떻게 될까요?', c: ['주문 저장도 취소된다', 'outbox 행이 주문과 함께 저장돼 있어 릴레이가 발행한다', '이벤트는 영영 안 나간다', '소비자가 주문 테이블을 직접 읽는다'], a: 1, why: '주문과 outbox 행은 한 트랜잭션이라 함께 남아요.' },
      { q: 'inbox에 대해 틀린 것은?', c: ['이벤트 id를 기본 키로 둔다', 'inbox 기록과 업무 처리는 같은 트랜잭션이다', '큐의 읽은 위치는 DB 커밋보다 먼저 확정한다', '같은 이벤트가 다시 와도 한 번만 반영된다'], a: 2, why: '커밋 전에 위치를 확정했다가 죽으면 그 메시지는 다시 오지 않아 잃게 돼요. 커밋 다음에 확정해요.' },
    ],
    practice: '오늘 문제에서 응답을 기다리지 않아도 되는 일을 찾아 큐로 떼어 보세요. outbox와 inbox가 각각 어디에 필요한지 적어 보세요.',
  },
  {
    id: 'pubsub', unit: 'u3', min: 10, title: 'Pub/Sub과 실시간 전달',
    goal: '사실 하나를 여러 곳에 알리고, 클라이언트에 먼저 알리는 방법을 골라요.',
    body: [
      { h: '나눠 맡기기 vs 모두에게 알리기', b: [
        '큐는 메시지 하나를 소비자 한 곳이 처리해요. <b>Pub/Sub</b>은 “주문이 생겼다”는 사실을 구독한 곳 <b>모두</b>가 받아요. 발행하는 쪽은 누가 받는지 몰라도 돼요.',
        '직접 부르면 받는 쪽 하나가 8초 멈출 때 호출 스레드가 모두 묶여 주문 접수까지 멈춰요. 발행만 하면 멈춘 구독만 밀려요.',
        'Kafka라면 같은 그룹 안에서는 나눠 맡고, 그룹이 다르면 각자 모두 받아요. 정산과 쿠폰이 둘 다 받으려면 그룹 이름을 다르게 둬요.',
      ] },
      { h: '이벤트에 무엇을 담을까', b: [
        'id만 담으면(알림형) 구독자마다 다시 조회해 원본에 읽기가 몰려요. 필요한 최소 필드를 담으면(상태 전달형) 다시 묻지 않아도 돼요.',
        '<b>event_id</b>(중복 거르기), <b>version</b>(늦게 온 이벤트 버리기)을 넣고, 개인정보는 넣지 않아요. 필드는 더하기만 하고 뜻을 바꾸지 않아요.',
      ] },
      { h: '남겨 둘까, 흘려보낼까', b: [
        '가벼운 Pub/Sub(예: Redis)은 그 순간 구독 중인 곳에만 보내요. 끊긴 사이에 온 메시지는 사라져요. 그래서 중요한 것은 DB에 먼저 저장하고, 다시 이어지면 <b>마지막으로 받은 것 이후의 변경분</b>을 조회해 메워요.',
        '몇 초마다 새 값으로 덮이는 값(위치, 대시보드 숫자)은 잃어도 되니 가볍게, 정산처럼 잃으면 안 되는 것은 보존하는 브로커에 둬요.',
      ] },
      { h: '서버가 먼저 알리는 방법', b: [
        { table: [['방법', '특징'], ['폴링', '간단하지만 빈 응답이 많고, 간격만큼 늦어요'], ['롱폴링', '새 소식이 생길 때까지 답을 미뤄요'], ['웹소켓', '연결을 유지해 즉시 밀어 줘요. 연결만 맡는 서버가 필요해요'], ['모바일 푸시', '꺼진 앱도 깨우지만 늦거나 버려질 수 있어요']] },
        '웹소켓은 하트비트로 끊긴 연결을 알아채고, 재접속은 시간을 흩어 한꺼번에 몰리지 않게 해요. 푸시는 깨우는 데만 쓰고 내용은 깨어난 뒤 서버에서 읽어요.',
      ] },
    ],
    quiz: [
      { q: '정산과 쿠폰 서비스가 같은 소비자 그룹 이름으로 같은 토픽을 읽으면?', c: ['둘 다 모든 이벤트를 받는다', '이벤트 하나가 한쪽에만 가서 처리가 빠지는 주문이 생긴다', '브로커가 두 벌로 복사해 준다', '같은 이벤트가 두 번씩 간다'], a: 1, why: '같은 그룹 안에서는 나눠 맡아요. 둘 다 받으려면 그룹을 나눠요.' },
      { q: '라이더 위치(5초마다 갱신)를 고객 화면에 보내는 Pub/Sub은 메시지를 보존해야 할까요?', c: ['꼭 보존해야 한다', '보존하지 않아도 된다. 다음 값이 곧 덮어쓴다', '7일 보존해야 한다', 'DB에 모두 저장해야 한다'], a: 1, why: '하나를 잃어도 5초 뒤 새 값이 와요. 다시 이어지면 마지막 위치만 한 번 조회하면 돼요.' },
    ],
    practice: '오늘 문제에서 하나의 사건을 여러 곳이 알아야 하는 곳이 있는지 찾아보세요. 큐와 Pub/Sub 중 무엇을 쓸지, 메시지를 남겨 둘지 정해 보세요.',
  },
  {
    id: 'scheduler', unit: 'u3', min: 10, title: '정해진 시각의 작업',
    goal: '서버가 여러 대여도 타이머를 한 번만, 잃지 않고 실행해요.',
    body: [
      { h: '서버마다 타이머를 두면', b: [
        '서버 8대가 모두 4시에 정산을 돌리면 8번 돌아요. 한 대에만 두면 그 서버가 재시작할 때 건너뛰어요. 메모리 타이머는 재시작하면 사라져요.',
        '그래서 타이머는 <b>서버 밖 저장소</b>에 두고, 워커 여러 대가 때가 된 것을 나눠 가져가요. DB 테이블에 두고 <code>FOR UPDATE SKIP LOCKED</code>로 겹치지 않게 집는 게 가장 단순해요.',
        '대기 중인 타이머 수 = 초당 생성 수 × 대기 시간. 초당 300건 × 15분(900초)이면 27만 개라 인덱스 하나로 충분해요.',
      ] },
      { h: '한 번만 실행하는 세 겹', b: [
        { ul: ['<b>리스</b>: 집은 워커가 “30초 동안 내가 맡아요”라고 적어요. 길어지면 하트비트로 연장하고, 죽으면 리스가 끝나 다른 워커가 이어받아요.',
          '<b>펜싱 토큰</b>: 리스를 줄 때마다 1씩 커지는 번호를 줘요. GC로 멈췄다 깨어난 워커가 옛 번호로 쓰려 하면 저장소가 거절해요.',
          '<b>실행 전 상태 다시 읽기</b>: 그사이 이미 처리됐으면 아무것도 안 해요. 바꿀 땐 조건부 UPDATE로, 밖으로 나가는 요청엔 요청 키를 붙여요.'] },
      ] },
      { h: '늦게 울리고 몰리는 타이머', b: [
        '타이머는 스캔 주기만큼 늦어요. “5초 안에 울린다”처럼 허용 폭을 정하고 p99로 재요.',
        '30분짜리 배치가 워커를 다 차지하면 짧은 작업이 밀려요. 큐와 워커를 나누고, 배치 시작 시각은 몇 분씩 흩어 둬요.',
      ] },
    ],
    quiz: [
      { q: '“1분 미접수 재알림” 타이머가 울렸어요. 실행 전에 꼭 할 일은?', c: ['타이머를 하나 더 건다', '주문 상태를 다시 읽고 이미 접수됐으면 아무것도 안 한다', '모든 타이머를 한꺼번에 실행한다', '태블릿 연결을 끊는다'], a: 1, why: '타이머는 늦거나 두 번 울릴 수 있어요. 지금 상태를 확인하고 실행해요.' },
      { q: '펜싱 토큰이 막는 것은?', c: ['워커가 타이머를 못 집는 것', '멈췄다 늦게 깨어난 워커가 옛 담당으로 한 번 더 실행하는 것', '타이머가 늦게 울리는 것', 'DB 장애'], a: 1, why: '더 작은 번호의 쓰기를 저장소가 거절해요.' },
    ],
    practice: '오늘 문제에 “정해진 시간이 지나면 해야 하는 일”이 있는지 찾아보세요. 있다면 대기 타이머 수를 어림하고, 한 번만 실행하는 방법을 적어 보세요.',
  },
  {
    id: 'case-order', unit: 'u3', min: 15, title: '사례: 배달 주문 접수 시스템',
    goal: '들어온 주문을 하나도 빠뜨리지 않고 사장님 화면에 띄우는 설계를 따라가요.',
    body: [
      { h: '요구사항과 숫자 하나', b: [
        '범위는 주문 생성 API가 주문을 받는 데서 시작해, 사장님 화면에 뜨고 사장님이 접수·거절·조리 완료한 결과가 확정되기까지예요. 결제 승인, 배차, 메뉴 검색, POS 연동은 범위 밖이에요.',
        { table: [['비기능 요구', '목표'],
          ['전달 지연', '주문 저장부터 사장님 화면까지 p99 2초'],
          ['유실', '0건. 사장님에게 안 보인 주문은 고객에겐 사라진 주문이에요'],
          ['중복', '화면에 두 번 뜨는 건 괜찮지만, 접수는 정확히 한 번'],
          ['가용성', '접수 경로 99.99% (한 달 약 4.3분)']] },
        '태블릿 20만 대가 30초마다 주문 목록을 조회하면 그것만으로 초당 약 6,700건이에요. 그래도 새 주문이 뜨기까지 길게는 30초라 2초를 못 지켜요. 2초마다 조회하면 초당 10만 건이고요. 그래서 <b>서버가 밀어 주고, 앱은 놓친 것만 다시 가져오기</b>로 해요.',
      ] },
      { h: '보낸 것, 받은 것, 본 것, 접수한 것', b: [
        '주문 하나에는 사건이 넷 있어요. 서버가 보내고, 태블릿이 받고, 사장님이 보고, 사장님이 접수해요. 넷은 따로 일어나고 따로 실패하니 섞지 않고 따로 기록해요. 주문 상태를 바꾸는 건 접수 하나뿐이라, 화면에 떴다는 확인(<b>displayed</b>)은 접수와 따로 받아요.',
        { table: [['API', '응답의 뜻'],
          ['POST /orders (요청 키)', '201: 주문이 저장됐어요. 접수됐다는 뜻은 아니에요'],
          ['POST /merchant-orders/{id}/accept (기대 버전, 요청 키)', '200: 접수가 커밋됐어요. 이미 취소됐거나 버전이 다르면 409'],
          ['GET /merchants/me/orders/changes (마지막 순번)', '그 뒤로 바뀐 주문과 다음 순번'],
          ['POST /merchant-orders/{id}/displayed', '204: 화면에 떴다는 확인만 저장해요']] },
        '가게 id는 본문으로 받지 않고 로그인한 사장님의 권한에서 확인해요. 남의 가게 주문이면 404로 존재조차 알리지 않아요.',
      ] },
      { h: '주문이 태블릿까지 가는 길', b: [
        '주문 API 서버는 주문과 outbox 행을 한 트랜잭션에 저장해요. 릴레이가 outbox를 읽어 메시지 큐로 보내고, 가게 주문 서비스가 꺼내(inbox로 중복을 걸러요) 가게별 데이터를 만든 뒤 그 가게의 채널에 발행해요. 웹소켓 연결을 쥔 게이트웨이가 구독하고 있다가 태블릿에 밀어 줘요.',
        '큐와 게이트웨이는 전하기만 하고 상태는 바꾸지 않아요. 접수·거절·취소는 모두 주문 API 서버가 판정해요. 고객 취소와 접수가 동시에 오면 둘 다 “접수 대기일 때만” 바꾸는 조건부 UPDATE라 먼저 커밋된 쪽이 이겨요. 고객 취소를 늘 우선하려면 접수 뒤 30초 같은 <b>유예 시간</b> 정책을 더해요.',
      ] },
      { h: '통로를 세 개 둬요', b: [
        '웹소켓은 빠르지만 끊긴 동안 놓쳐요. 푸시는 꺼진 앱도 깨우지만 늦거나 버려져요. 그래서 <b>웹소켓 + 푸시 + 변경분 조회</b>를 함께 두고, 앱은 주문 id로 중복을 걸러 한 번만 띄워요.',
        '주문이 바뀔 때마다 가게별 <b>순번</b>을 올리고, 웹소켓 메시지와 하트비트에 최신 순번을 실어요. 42 다음에 44가 오면 앱은 43을 놓친 걸 알고 42 이후 변경분을 가져와요. 30초 폴링의 초당 6,700건이 사라져요.',
        '미접수 타이머는 화면에 뜬 때가 아니라 <b>서버가 보낸 때</b>부터 돌아요. 태블릿이 꺼져 있으면 displayed가 영영 오지 않는데, 바로 그 주문이 가장 먼저 다시 알려야 할 주문이니까요. 1분 뒤 재알림, 몇 분 뒤 상담원, 그래도 안 되면 자동 취소로 강해지고, 단계마다 상태를 먼저 다시 읽어요.',
      ] },
      { h: '가용성과 변형 문제', b: [
        '고객 응답이 기다리는 건 로드 밸런서, 주문 API 서버, DB뿐이에요. 0.9999 × 0.999² = 99.79%(한 달 약 91분). API 서버와 DB를 2중화하면 99.9898%(한 달 약 4.4분)로 목표 4.3분을 살짝 넘어요. 로드 밸런서가 이미 99.99%라 <b>로드 밸런서까지 2중화</b>해야 목표를 지켜요.',
        '본사가 가게 100곳의 주문을 한 화면에서 보고 싶다면, 쓰기 경로는 건드리지 않고 주문 이벤트를 구독해 본사별 조회용 데이터를 따로 만들어요.',
      ] },
    ],
    quiz: [
      { q: '미접수 타이머는 언제부터 도는 게 맞을까요?', c: ['displayed 확인을 받은 때부터', '서버가 주문을 보낸 때부터', '사장님이 앱을 연 때부터', '고객이 결제 버튼을 누르기 전부터'], a: 1, why: '꺼진 태블릿은 확인을 보내지 못해요. 보지 못한 주문도 고객은 기다리고 있어요.' },
      { q: '태블릿이 순번 42 다음에 44를 받았어요. 앱이 할 일은?', c: ['44만 띄운다', '42 이후 변경분을 조회해 43을 가져오고, 44는 id로 중복을 거른다', '앱을 재시작한다', '서버에 오류를 보고하고 기다린다'], a: 1, why: '순번의 빈 구간이 놓친 주문이에요. 변경분 조회로 메워요.' },
      { q: 'API 서버와 DB를 2중화해도 99.99%를 넘지 못한 이유는?', c: ['DB가 느려서', '로드 밸런서 하나가 이미 99.99%라 곱이 그 위로 못 올라가서', '큐가 동기라서', '태블릿이 많아서'], a: 1, why: '곱은 가장 낮은 항보다 클 수 없어요. 로드 밸런서도 2중화해요.' },
    ],
    practice: '오늘 문제에서 한 사건이 여러 단계(보냄·받음·봄·처리함)로 나뉘는 곳을 찾아보세요. 단계마다 무엇을 기록하고, 어디서 멈추면 무엇이 지켜 주는지 적어요.',
  },
  {
    id: 'async-deploy', unit: 'u3', min: 6, title: '비동기 경로를 배포할 때',
    goal: '응답 숫자로는 안 보이는 멈춤을 잡고, 되돌린 뒤 할 일을 정해요.',
    body: [
      { h: '응답은 성공인데', b: [
        '주문 API는 저장하자마자 201을 돌려줘요. 그 뒤 큐·소비자·게이트웨이가 멈춰도 API 오류율과 지연은 그대로예요. 고객은 기다리는데 사장님 화면엔 아무것도 없어요.',
        '그래서 <b>처음부터 끝까지</b> 걸린 시간(저장 → 화면 표시)을 재요. 중간 숫자도 함께 봐요.',
        { ul: ['아직 발행하지 못한 outbox 행 수 → 릴레이·큐가 멈췄는지', '큐에서 가장 오래 기다린 메시지의 나이 → 소비자가 밀리는지', '생성된 주문 대비 도착 확인 비율 → 끝까지 닿는지'] },
        '두 시각은 모두 서버 시계로 재요. 기기 시계는 어긋날 수 있어요.',
      ] },
      { h: '되돌려도 끝이 아니에요', b: [
        '새 버전이 메시지를 잘못 처리하고 확인까지 보냈다면, 되돌려도 그 메시지는 다시 오지 않아요. inbox에도 “처리함”으로 남아 다시 흘려도 건너뛰어요.',
        '그래서 되돌린 뒤 할 일까지 정해요: <b>잘못 처리한 범위 찾기(오프셋·시각) → inbox와 잘못된 결과 정리 → 이전 버전으로 다시 처리 → 개수 대조</b>.',
      ] },
    ],
    quiz: [
      { q: '배포 후 API 오류율·p99는 그대로인데, 1분 안에 화면 표시 확인을 받은 주문이 99%→60%로 떨어졌어요. 판단은?', c: ['API가 정상이니 정상', '와이파이 문제라 서버는 볼 필요 없다', '비동기 경로가 막혔을 수 있으니 outbox와 큐를 확인하고 되돌릴지 정한다', '도착 확인은 참고용이라 무시한다'], a: 2, why: '전체의 40%가 안 닿는다면 서버 쪽 비동기 경로부터 의심해요.' },
    ],
    practice: '오늘 문제 설계에 비동기 경로가 있다면, 그 경로가 멈춘 것을 잡을 숫자 하나와 되돌린 뒤 할 일을 적어 보세요.',
  },
  {
    id: 'monitoring', unit: 'u4', min: 12, title: '메트릭과 알림',
    goal: '무엇을 재고, 언제 사람을 깨울지 정해요.',
    body: [
      { h: '세 가지 신호', b: [
        { table: [['신호', '알려 주는 것'], ['메트릭', '지금 전체가 괜찮은지, 언제부터 나빠졌는지'], ['트레이스', '요청 하나가 어느 서비스에서 시간을 썼는지'], ['로그', '그 요청에 정확히 무슨 일이 있었는지']] },
        '메트릭으로 알아채고, 트레이스로 좁히고, 로그로 확인해요. 셋을 같은 trace_id로 이어 둬요.',
      ] },
      { h: '무엇을 잴까', b: [
        '<b>지연, 트래픽, 오류, 포화</b> 네 가지(골든 시그널)에서 시작해요. 지연·오류는 사용자 쪽에서 재요. 사용자가 겪는 일을 잡은 숫자가 <b>SLI</b>, 그 목표가 <b>SLO</b>예요. 비기능 요구사항의 숫자를 그대로 쓰면 돼요.',
        '포화(커넥션 풀, 큐 사용률)는 사용자 숫자가 나빠지기 전에 알려 주는 신호로 써요.',
        '라벨은 값이 몇 가지로 정해진 것만 붙여요. 주문 id를 라벨로 붙이면 주문마다 시계열이 생겨 저장소가 버티지 못해요. 그런 값은 로그와 트레이스에 남겨요.',
      ] },
      { h: '언제 깨울까', b: [
        '조건이 참이 되면 바로 알리지 않고 <b>대기(pending)</b>로 지켜봐요. 지속 시간 내내 참이면 <b>발생(firing)</b>, 다시 거짓이 되면 <b>해소(resolved)</b>예요. 중간에 한 번이라도 거짓이면 정상으로 돌아가요.',
        '값이 0인 것과 데이터가 안 들어오는 것은 달라요. 수집이 멈추면 오류도 0으로 보여요. 데이터 없음 알림을 따로 둬요.',
        '원인 지표마다 알림을 걸면 하루 수십 건이 울려 아무도 안 보게 돼요(알림 피로). 사람을 깨우는 건 <b>사용자 증상</b> 몇 개로 줄이고, 오류 예산이 빠르게 줄 때만 깨워요. SLO 99.9%면 30일에 약 43분이 예산이에요.',
        '모니터링은 감시 대상과 다른 장애 도메인에 두고, 늘 울리는 하트비트를 밖의 <b>데드맨 스위치</b>가 받게 해요. 모니터링이 멈추면 조용해지고, 조용하면 괜찮아 보이니까요.',
      ] },
    ],
    quiz: [
      { q: '메트릭에 주문 id를 라벨로 붙이면?', c: ['조금 느려질 뿐', '주문마다 시계열이 생겨 저장소가 감당하지 못한다', '숫자라 라벨로 못 쓴다', '로그가 안 남는다'], a: 1, why: '라벨 값의 조합마다 시계열이 생겨요. 하루 100만 주문이면 하루 100만 개씩 늘어요.' },
      { q: '“5% 초과가 3분 이어지면” 규칙을 1분마다 평가해요. 7%가 2분 이어지다 돌아오면?', c: ['바로 발생해 알림이 간다', '대기에 머물다 정상으로 돌아가고 알림은 안 간다', '데이터 없음', '해소 알림만 간다'], a: 1, why: '지속 시간 3분을 채우지 못했어요.' },
    ],
    practice: '오늘 문제 설계에 붙일 알림 규칙 두 개를 정해 보세요. 조건식, 지속 시간, 울리면 먼저 볼 것을 적어요.',
  },
  {
    id: 'logging', unit: 'u4', min: 10, title: '로그와 트레이스',
    goal: '흩어진 기록을 요청 하나로 잇고, 드문 실패를 놓치지 않아요.',
    body: [
      { h: '로그는 필드로', b: [
        '문장 로그는 사람만 읽을 수 있어요. 필드를 나눈 <b>구조화 로그</b>로 남기고, 필드 이름은 모든 서비스에서 같게 맞춰요.',
        { code: '{ "ts": "...", "level": "ERROR", "service": "mail-worker",\n  "trace_id": "7f3a...", "member_id": 4182,\n  "event": "mail_send_failed", "latency_ms": 3000 }' },
        '메일 주소·전화번호·비밀번호·토큰은 남기지 않아요. id만 남기고, 필요하면 권한 있는 사람이 따로 찾아봐요. 저장 전에 한 번 더 걸러요.',
      ] },
      { h: '로그가 가는 길', b: [
        '서비스는 표준 출력에 쓰기만 해요. 에이전트가 읽어 버퍼(큐)로 보내고, 처리기가 개인정보를 지워 저장해요. 최근 며칠만 검색 저장소에, 오래된 것은 압축해 싼 저장소에 둬요.',
        '로그 쓰기 때문에 서비스가 멈추면 안 돼요. 메모리 큐에 넣고 바로 다음 일을 하고, 큐가 차면 로그를 버려요. 잃으면 안 되는 감사 기록은 로그가 아니라 DB에 트랜잭션으로 써요.',
      ] },
      { h: '요청 하나를 잇는 trace_id', b: [
        '요청이 처음 들어올 때 trace_id를 만들고, HTTP 헤더(traceparent)와 메시지 헤더로 넘겨요. 서비스마다 로그에 같이 적으면 id 하나로 모든 기록을 모아 볼 수 있어요.',
        '비동기 경계에서 자주 끊겨요. outbox처럼 저장했다가 나중에 보내는 곳은 <b>저장할 때 trace_id도 함께</b> 남겨야 해요.',
      ] },
      { h: '다 남길 수는 없어요: 샘플링', b: [
        '<b>헤드 샘플링</b>은 시작할 때 1%처럼 골라요. 단순하지만 드문 오류를 대부분 버려요.',
        '<b>테일 샘플링</b>은 끝난 뒤 결과를 보고 골라요. 오류·느린 요청은 모두, 정상은 1%만 남겨요. 비용은 조금 늘지만 봐야 할 것이 남아요.',
      ] },
    ],
    quiz: [
      { q: '하루 몇 번 생기는 결제 실패를 조사하는데 1% 헤드 샘플링이라 트레이스가 거의 없어요. 가장 알맞은 고침은?', c: ['100%로 올린다', '끝난 뒤 오류·느린 요청은 모두, 정상은 1%만 남긴다', '결제 id를 메트릭 라벨로 붙인다', '로그 레벨을 모두 DEBUG로'], a: 1, why: '테일 샘플링이면 실패는 빠짐없이 남고 비용은 크게 늘지 않아요.' },
      { q: 'trace_id가 끊기기 가장 쉬운 곳은?', c: ['같은 함수 안', '비동기 경계 (스레드, 큐, outbox)', 'DB 인덱스', 'CDN 캐시'], a: 1, why: '일을 넘길 때 id를 따로 실어 보내지 않으면 거기서 새 트레이스가 시작돼요.' },
    ],
    practice: '오늘 문제 설계에서 요청 하나가 지나는 서비스를 나열하고, 모두가 로그에 남길 필드를 정해 보세요. trace_id가 끊길 만한 곳도 찾아보세요.',
  },
  {
    id: 'case-metrics', unit: 'u4', min: 15, title: '사례: 메트릭 모니터링 시스템',
    goal: '지켜보는 시스템 자체를 설계하며 카디널리티, 알림 상태, 긴 조회를 다뤄요.',
    body: [
      { h: '요구사항과 숫자', b: [
        '기능은 셋이에요. 메트릭 받기, 시간 범위로 조회하기, 알림 규칙을 평가해 보내기. 로그 검색, 트레이스 저장, 대시보드 화면, 원인 자동 분석은 범위 밖이에요.',
        { table: [['가정', '값'], ['활성 시계열', '100만 개'], ['들어오는 샘플', '초당 10만 개 (10초마다 하나씩)'], ['보관', '원본 15일, 5분 집계 1년'], ['조회', '최근 1시간 p99 1초'], ['알림 평가', '1분마다']] },
        '샘플 하나를 압축해 16바이트로 잡으면 하루 약 138GB, 원본을 1년 두면 약 50TB예요. 그래서 원본은 짧게, 오래된 기간은 집계본으로 둬요. 원본 15일 3벌은 약 6.2TB, 5분 집계 1년 3벌은 약 5.0TB예요.',
      ] },
      { h: '엔티티와 세 갈래 길', b: [
        { table: [['Entity', '뜻'], ['MetricSeries', '이름과 라벨 조합 하나 (id는 그 조합의 해시)'], ['Sample', '시계열 하나의 한 시점 값'], ['AlertRule', '조건식, 지속 시간, 받는 곳'], ['AlertState', '규칙과 시계열마다 정상·대기·발생 중']] },
        '받기 API는 202로 “버퍼에 넣었다”만 약속하고, 팀 한도를 넘으면 429를 돌려줘요. 받는 길(수집기 → 버퍼 → 저장), 조회하는 길(조회 서버 → 저장소), 알림 길(평가기 → 상태 저장소 → 발송)을 따로 그려요. 받는 길이 밀려도 알림 평가가 멈추면 안 되니까요.',
      ] },
      { h: '카디널리티 폭발', b: [
        '시계열 하나가 색인과 최근 버퍼로 메모리 3KB를 쓴다고 보면 100만 개는 3GB예요. 그런데 누가 user_id를 라벨로 붙이면, 다른 라벨 조합 400개 × 사용자 10만 명 = 시계열 4,000만 개가 돼요.',
        '그래서 <b>팀마다 시계열 수 한도</b>를 두고 넘으면 새 시계열만 거절하고 알려요. 시계열 id로 샤딩하고, 시간으로도 나눠 오래된 조각은 통째로 지워요.',
      ] },
      { h: '알림 상태를 잃지 않기', b: [
        '평가기가 상태를 메모리에만 들고 있다가 재시작하면 “대기 2분째”가 사라져 다시 0분부터 세요. 그사이 문제는 계속되는데 알림은 늦어져요. 상태는 <b>평가기 밖 저장소</b>에 두고, 평가기를 둘 이상 띄울 때는 리스와 펜싱 토큰으로 한 대만 쓰게 해요.',
        '“5분 이어지면” 규칙이라도 알림까지는 더 걸려요. 수집 지연, 평가 주기, 지속 시간, 발송을 더하면 최대 6분 남짓이에요. 이 숫자를 사용자에게 미리 말해 둬요.',
      ] },
      { h: '긴 조회 막기', b: [
        '10초 간격 원본으로 1년을 그리면 시계열 하나에 약 315만 점이에요. 화면 너비보다 훨씬 많아요. 기간이 길면 집계본(5분이면 약 10만 점)을 쓰고, 조회 한 번이 읽는 시계열 수와 점 수에 상한을 둬요.',
        { tip: '조회 경로의 직렬 곱이 99.77%라도 괜찮을 수 있어요. 조회는 사람이 다시 누르면 되지만, 알림 경로가 멈추면 아무도 모르니까요. 경로마다 목표를 다르게 잡아요.' },
      ] },
    ],
    quiz: [
      { q: '라벨에 user_id를 붙이자 메모리가 터졌어요. 가장 먼저 둘 장치는?', c: ['서버를 10배로 늘린다', '팀마다 시계열 수 한도를 두고 넘으면 새 시계열을 거절한다', '샘플 간격을 1초로 줄인다', '보관 기간을 늘린다'], a: 1, why: '라벨 조합마다 시계열이 생겨요. 한도가 없으면 한 팀의 실수가 모두를 멈춰요.' },
      { q: '평가기를 재시작했더니 알림이 늦게 왔어요. 이유는?', c: ['규칙이 지워져서', '메모리에 있던 대기 상태가 사라져 지속 시간을 처음부터 다시 세서', '버퍼가 가득 차서', '조회가 느려서'], a: 1, why: '알림 상태를 평가기 밖에 저장해야 재시작해도 이어서 세요.' },
    ],
    practice: '오늘 문제 설계에 넣을 메트릭 세 개를 고르고, 라벨마다 값이 몇 종류인지 곱해 시계열 수를 어림해 보세요. 그중 알림 규칙 하나와 알림까지 걸리는 최대 시간도 적어요.',
  },
  {
    id: 'final', unit: 'u5', min: 20, title: '처음 보는 문제로 전부 써 보기',
    goal: '배운 순서와 블록을 수업에 없던 문제에 혼자 적용해요.',
    body: [
      { h: '이렇게 진행해요', b: [
        '아래 세 문제 가운데 하나를 골라 다섯 단계를 처음부터 끝까지 써요. 정답은 없어요. 숫자에 단위가 있는지, 포기한 것을 말했는지, 그림에 끊긴 곳이 없는지가 기준이에요.',
        { table: [['문제', '먼저 걸리는 곳'],
          ['1:1 메신저 (DAU 1,000만)', '보낸 메시지가 사라지지 않게, 오프라인 상대에게도 순서대로'],
          ['선착순 쿠폰 100장 (1분에 50만 명)', '103명이 받거나 한 사람이 두 장 받지 않게, 알림도 한 번만'],
          ['정산 배치 (가게 10만 곳, 새벽 2시)', '서버가 여러 대여도 한 번만, 중간에 죽으면 이어서']] },
      ] },
      { h: '스스로 점검해요', b: [
        { ul: ['범위 밖에 적은 기능이 두 개 이상인가요?', '비기능 요구마다 숫자와 단위가 있나요? 가용성은 다운타임으로 바꿔 봤나요?', 'API 응답마다 무엇이 끝났다는 뜻인지 말할 수 있나요?', 'HLD 그림에 요청이 끊기는 구간이 없나요?',
          'Deep Dive 두 곳에서 고른 것과 잃는 것을 적었나요?', '배포 뒤 무엇을 보고 언제 되돌릴지 정했나요?', '남은 한계를 하나 이상 적었나요?'] },
      ] },
    ],
    quiz: [
      { q: '선착순 쿠폰 100장에 103명이 받았어요. 가장 의심스러운 곳은?', c: ['CDN 캐시', '남은 수량을 읽고 나서 따로 줄여서 그 사이에 다른 요청이 끼었다', '로그 레벨', '메신저 서버'], a: 1, why: '읽고-판단하고-쓰기 사이에 끼어들 틈이 있어요. 조건부 UPDATE나 원자적 감소로 한 번에 처리해요.' },
    ],
    practice: '위 세 문제 가운데 하나를 골라 캔버스로 그림까지 그려 보세요. 다 쓰면 오늘 문제에 같은 순서로 답해요.',
  },
];

function learnLoad() {
  try { const v = JSON.parse(localStorage.getItem(LEARN_KEY) || '{}'); return { done: v.done || [], picks: v.picks || {} }; }
  catch { return { done: [], picks: {} }; }
}
let learn = learnLoad();
function learnSave() { try { localStorage.setItem(LEARN_KEY, JSON.stringify(learn)); } catch { /* 이번 방문 동안만 남는다 */ } }
const lessonById = (id) => LESSONS.find((l) => l.id === id) || null;
const lessonDone = (id) => learn.done.includes(id);
function setLessonDone(id, on) {
  learn.done = learn.done.filter((x) => x !== id);
  if (on) learn.done.push(id);
  learnSave();
}

function viewLearn() {
  const n = learn.done.length;
  const next = LESSONS.find((l) => !lessonDone(l.id)) || LESSONS[0];
  const pct = Math.round((n / LESSONS.length) * 100);
  return `
  <div><h1 class="page-title">시스템 디자인 학습</h1><p class="page-sub">설계하는 순서부터 지켜보는 블록까지 차근차근 배워요. 단원마다 퀴즈와 계산기, 오늘 문제에 써 볼 과제가 있어요.</p></div>
  <section class="panel ln-progress">
    <div class="ln-progress-top"><strong>${n === LESSONS.length ? '모든 단원을 마쳤어요' : `${LESSONS.length}개 단원 가운데 ${n}개를 마쳤어요`}</strong><span class="mono">${pct}%</span></div>
    <div class="ln-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>
    <button class="btn primary" type="button" data-act="learn-open" data-id="${next.id}">${n ? '이어서 배우기' : '처음부터 배우기'} · ${esc(next.title)}</button>
  </section>
  ${LEARN_UNITS.map((u) => {
    const list = LESSONS.filter((l) => l.unit === u.id);
    return `<section class="ln-unit"><h2>${u.title}</h2><p class="hint">${u.sub}</p><div class="list">${list.map((l) => `
      <button class="row ln-row" type="button" data-act="learn-open" data-id="${l.id}">
        <span class="ln-num${lessonDone(l.id) ? ' done' : ''}" aria-hidden="true">${lessonDone(l.id) ? '✓' : LESSONS.indexOf(l) + 1}</span>
        <span class="title">${l.title}<small>${l.goal}</small></span>
        <span class="n">${lessonDone(l.id) ? '완료' : `${l.min}분`}</span>
      </button>`).join('')}</div></section>`;
  }).join('')}`;
}

function lessonBlockHtml(b) {
  if (typeof b === 'string') return `<p>${b}</p>`;
  if (b.ul) return `<ul>${b.ul.map((x) => `<li>${x}</li>`).join('')}</ul>`;
  if (b.tip) return `<p class="ln-tip">${b.tip}</p>`;
  if (b.code) return `<pre class="ln-code">${esc(b.code)}</pre>`;
  if (b.table) {
    const [head, ...rows] = b.table;
    return `<div class="ln-table"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  return '';
}

function quizHtml(l, qi) {
  const q = l.quiz[qi];
  const pick = learn.picks[l.id]?.[qi];
  const answered = pick != null;
  return `<div class="ln-q" id="lq-${qi}">
    <p class="ln-q-title"><span class="chip">Q${qi + 1}</span> ${q.q}</p>
    <div class="ln-choices">${q.c.map((c, i) => {
      const cls = !answered ? '' : i === q.a ? ' right' : i === pick ? ' wrong' : '';
      return `<button type="button" class="ln-choice${cls}" data-act="learn-pick" data-q="${qi}" data-i="${i}" ${answered && i === pick ? 'aria-pressed="true"' : ''}>${c}</button>`;
    }).join('')}</div>
    ${answered ? `<p class="ln-why ${pick === q.a ? 'ok' : 'no'}"><b>${pick === q.a ? '맞았어요.' : '다시 볼까요?'}</b> ${q.why}</p>` : ''}
  </div>`;
}

function lessonFootHtml(l) {
  const i = LESSONS.indexOf(l);
  const prev = LESSONS[i - 1]; const next = LESSONS[i + 1];
  const done = lessonDone(l.id);
  return `<div class="ln-foot" id="ln-foot">
    ${prev ? `<button class="btn ghost" type="button" data-act="learn-open" data-id="${prev.id}">← 이전</button>` : '<span></span>'}
    <button class="btn ${done ? '' : 'primary'}" type="button" data-act="learn-done">${done ? '✓ 마친 단원이에요' : '다 배웠어요'}</button>
    ${next ? `<button class="btn ghost" type="button" data-act="learn-open" data-id="${next.id}">다음 →</button>` : `<button class="btn ghost" type="button" data-nav="learn">목록으로</button>`}
  </div>`;
}

function viewLesson() {
  const l = lessonById(state.lessonId) || LESSONS[0];
  const unit = LEARN_UNITS.find((u) => u.id === l.unit);
  const inUnit = LESSONS.filter((x) => x.unit === l.unit);
  return `
  <button class="btn ghost small ln-back" type="button" data-nav="learn">← 학습 목록</button>
  <div><p class="ln-kicker">${unit.title} · ${inUnit.indexOf(l) + 1}/${inUnit.length} · ${l.min}분</p><h1 class="page-title">${l.title}</h1><p class="page-sub">${l.goal}</p></div>
  <article class="panel ln-body">${l.body.map((s) => `<h2>${s.h}</h2>${s.b.map(lessonBlockHtml).join('')}`).join('')}</article>
  ${l.tool ? `<section class="panel ln-tool" id="lt-box">${learnToolHtml(l.tool)}</section>` : ''}
  <section class="panel ln-quiz"><h2>확인 문제</h2><p class="hint">골라 보면 바로 해설이 나와요.</p>${l.quiz.map((_, qi) => quizHtml(l, qi)).join('')}</section>
  <section class="panel ln-practice"><h2>오늘 문제에 써 보기</h2><p>${l.practice}</p><button class="btn primary" type="button" data-nav="today">오늘의 문제 열기</button></section>
  ${lessonFootHtml(l)}`;
}

// 단원 속 계산기. 값은 이 화면에서만 쓰고 저장하지 않는다.
const learnTool = {
  downtime: { a: 99.9 },
  avail: { rows: [
    { n: '로드 밸런서', a: 99.99, dup: false, async: false },
    { n: 'API 서버', a: 99.9, dup: false, async: false },
    { n: '데이터베이스', a: 99.9, dup: false, async: false },
    { n: '인코더', a: 99.9, dup: false, async: true },
  ] },
  queue: { qps: 6000, cap: 4000, n: 2 },
  botec: { dau: 5000000, per: 10, share: 0.6, hours: 4, burst: 1.5, rps: 4000 },
};
const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
function fmtDuration(hours) {
  if (!(hours > 0)) return '0초';
  if (hours >= 48) return `약 ${(hours / 24).toFixed(1)}일`;
  if (hours >= 1) return `약 ${hours.toFixed(1)}시간`;
  if (hours * 60 >= 1) return `약 ${(hours * 60).toFixed(1)}분`;
  return `약 ${Math.round(hours * 3600)}초`;
}
const fmtPct = (x) => `${(x * 100).toFixed(4).replace(/\.?0+$/, '')}%`;
const ltNum = (key, val, label, step = 'any') => `<label class="lt-field"><span>${label}</span><input type="number" inputmode="decimal" step="${step}" data-lt="${key}" value="${esc(String(val))}"></label>`;

function learnToolHtml(kind) {
  if (kind === 'downtime') return `<h2>계산기 · 가용성을 다운타임으로</h2><div class="lt-grid">${ltNum('downtime.a', learnTool.downtime.a, '가용성 (%)')}</div><div class="lt-out" id="lt-out">${learnToolOut(kind)}</div>`;
  if (kind === 'queue') {
    const t = learnTool.queue;
    return `<h2>계산기 · 이용률과 대기 배수</h2><div class="lt-grid">${ltNum('queue.qps', t.qps, '피크 QPS')}${ltNum('queue.cap', t.cap, '한 대 처리 용량 (QPS)')}${ltNum('queue.n', t.n, '대수', 1)}</div><div class="lt-out" id="lt-out">${learnToolOut(kind)}</div>`;
  }
  if (kind === 'botec') {
    const t = learnTool.botec;
    return `<h2>계산기 · DAU에서 서버 대수까지</h2><div class="lt-grid">${ltNum('botec.dau', t.dau, 'DAU (명)', 1)}${ltNum('botec.per', t.per, '사람당 하루 요청')}${ltNum('botec.share', t.share, '피크 시간대 비중 (0~1)')}${ltNum('botec.hours', t.hours, '피크 시간대 길이 (시간)')}${ltNum('botec.burst', t.burst, '순간 급증 배수')}${ltNum('botec.rps', t.rps, '서버 한 대 처리량 (RPS)')}</div><div class="lt-out" id="lt-out">${learnToolOut(kind)}</div>`;
  }
  // avail
  return `<h2>계산기 · 직렬 가용성과 2중화</h2><p class="hint">요청이 차례로 거치는 구성요소를 적어요. 응답이 기다리지 않는 것은 ‘비동기’로 표시하면 곱에서 빠져요.</p>
    <div class="lt-rows">${learnTool.avail.rows.map((r, i) => `<div class="lt-row">
      <input type="text" maxlength="30" aria-label="구성요소 이름" data-lt="avail.n" data-i="${i}" value="${esc(r.n)}">
      <label class="lt-a"><input type="number" step="any" aria-label="가용성 (%)" data-lt="avail.a" data-i="${i}" value="${esc(String(r.a))}"><span>%</span></label>
      <label class="lt-check"><input type="checkbox" data-lt="avail.dup" data-i="${i}" ${r.dup ? 'checked' : ''}>2중화</label>
      <label class="lt-check"><input type="checkbox" data-lt="avail.async" data-i="${i}" ${r.async ? 'checked' : ''}>비동기</label>
      <button class="btn ghost small" type="button" data-act="lt-del" data-i="${i}" aria-label="이 줄 지우기">✕</button>
    </div>`).join('')}</div>
    <button class="btn small" type="button" data-act="lt-add">+ 구성요소 더하기</button>
    <div class="lt-out" id="lt-out">${learnToolOut('avail')}</div>`;
}

function learnToolOut(kind) {
  if (kind === 'downtime') {
    const a = Math.min(100, Math.max(0, num(learnTool.downtime.a))) / 100;
    const down = 1 - a;
    return `<div class="lt-stat"><span>1년</span><b>${fmtDuration(down * 8760)}</b></div><div class="lt-stat"><span>한 달</span><b>${fmtDuration(down * 730)}</b></div><div class="lt-stat"><span>일주일</span><b>${fmtDuration(down * 168)}</b></div>`;
  }
  if (kind === 'queue') {
    const { qps, cap, n } = learnTool.queue;
    if (!(num(cap) > 0) || !(num(n) > 0)) return '<p class="hint">처리 용량과 대수를 0보다 크게 넣어 주세요.</p>';
    const rho = num(qps) / (num(cap) * num(n));
    const need = Math.max(1, Math.ceil(num(qps) / (num(cap) * 0.7)));
    return `<div class="lt-stat"><span>이용률</span><b class="${rho >= 0.7 ? 'bad' : ''}">${(rho * 100).toFixed(1)}%</b></div>
      <div class="lt-stat"><span>대기 배수</span><b class="${rho >= 0.7 ? 'bad' : ''}">${rho >= 1 ? '줄이 끝없이 길어져요' : `${(1 / (1 - rho)).toFixed(1)}배`}</b></div>
      <div class="lt-stat"><span>70% 아래로 두려면</span><b>${fmtNum(need)}대</b></div>`;
  }
  if (kind === 'botec') {
    const t = learnTool.botec;
    const daily = num(t.dau) * num(t.per);
    const avg = daily / 86400;
    const peak = num(t.hours) > 0 ? (daily * num(t.share)) / (num(t.hours) * 3600) * num(t.burst, 1) : 0;
    const rps = num(t.rps) > 0 ? num(t.rps) : 1;
    return `<div class="lt-stat"><span>하루 요청</span><b>${fmtNum(Math.round(daily))}건</b></div>
      <div class="lt-stat"><span>평균 QPS</span><b>${fmtNum(Math.round(avg))}</b></div>
      <div class="lt-stat"><span>피크 QPS</span><b>${fmtNum(Math.round(peak))}</b></div>
      <div class="lt-stat"><span>피크 기준 서버 (이용률 70%)</span><b>${fmtNum(Math.max(1, Math.ceil(peak / (rps * 0.7))))}대</b></div>
      <p class="hint lt-note">하루 요청이 모두 같은 1초에 온다고 보면 ${fmtNum(Math.ceil(daily / rps))}대가 나와요. 가정 하나로 이만큼 달라져요.</p>`;
  }
  const rows = learnTool.avail.rows.filter((r) => !r.async);
  const prod = rows.reduce((p, r) => {
    const a = Math.min(100, Math.max(0, num(r.a))) / 100;
    return p * (r.dup ? 1 - (1 - a) ** 2 : a);
  }, 1);
  const weakest = rows.filter((r) => !r.dup).sort((x, y) => num(x.a) - num(y.a))[0];
  return `<div class="lt-stat"><span>곱에 들어간 구성요소</span><b>${rows.length}개</b></div>
    <div class="lt-stat"><span>직렬 가용성</span><b>${fmtPct(prod)}</b></div>
    <div class="lt-stat"><span>1년 다운타임</span><b>${fmtDuration((1 - prod) * 8760)}</b></div>
    <div class="lt-stat"><span>한 달 다운타임</span><b>${fmtDuration((1 - prod) * 730)}</b></div>
    ${weakest ? `<p class="hint lt-note">다음에 2중화할 후보: <b>${esc(weakest.n || '이름 없는 구성요소')}</b> (${esc(String(weakest.a))}%)</p>` : ''}`;
}

function openLesson(id) {
  if (!lessonById(id)) return go('learn');
  state.lessonId = id;
  go('lesson');
}

function render() {
  renderChrome();
  const main = $('#main');
  // 작성 창을 다시 그려도 보던 위치를 유지한다
  const sheetTop = $('.compose-sheet')?.scrollTop;
  if (state.view === 'archive') main.innerHTML = viewArchive();
  else if (state.view === 'learn') main.innerHTML = viewLearn();
  else if (state.view === 'lesson') main.innerHTML = viewLesson();
  else if (state.view === 'admin') main.innerHTML = viewAdmin();
  else main.innerHTML = viewTopic(state.view === 'today');
  document.body.classList.toggle('composing', !!$('.compose-sheet'));
  syncPopupHistory();
  document.body.classList.toggle('has-fab', !!$('.fab'));
  renderRail();
  renderFeed();
  if ($('#dg-svg')) dgRender();
  const chatLog = $('#chat-log'); if (chatLog) chatLog.scrollTop = chatLog.scrollHeight;
  for (const el of main.querySelectorAll('[data-c-input]')) if (el.value.includes('\n') || el.value.length > 40) fitTextarea(el);
  const sheet = $('.compose-sheet');
  if (sheet && sheetTop) sheet.scrollTop = sheetTop;
}

/* ---------- loading per view ---------- */
// 지금 주소(#archive, #topic/아이디, #learn/단원 …)에 맞는 화면을 연다. history 에는 쌓지 않는다.
async function route() {
  const hash = location.hash.replace('#', '');
  navReplace = true;
  try {
    if (hash === 'admin' || hash === 'archive') { await refreshTopics(); go(hash); }
    else if (hash === 'learn' || hash.startsWith('learn/')) {
      await refreshTopics();
      const id = decodeURIComponent(hash.split('/')[1] || '');
      if (lessonById(id)) openLesson(id); else go('learn');
    }
    else if (hash.startsWith('topic/')) {
      await refreshTopics();
      const raw = decodeURIComponent(hash.slice(6));
      const t = state.topics.find((x) => String(x.id) === raw);
      if (t) await openTopic(t.id); else go('archive');
    }
    else await openToday();
  } finally { navReplace = false; }
  return hash;
}
async function openToday() {
  await refreshTopics();
  const today = kstDate();
  const t = state.topics.find((x) => x.publish_date === today);
  if (state.topicId !== (t ? t.id : null)) state.composing = false;
  state.topicId = t ? t.id : null;
  state.openComments.clear(); state.expanded.clear();
  await refreshPosts();
  go('today');
}
async function openTopic(id) {
  if (id === state.topicId && state.view !== 'today') return go('topic');
  state.topicId = id; state.composing = false; state.review = null;
  state.openComments.clear(); state.expanded.clear();
  state.draft = TEMPLATE; state.draftFile = null; state.draftPreview = null;
  $('#main').innerHTML = '<p class="loading">불러오는 중…</p>';
  await refreshPosts();
  go(id === state.topics.find((x) => x.publish_date === kstDate())?.id ? 'today' : 'topic');
}

/* ---------- inline confirm (브라우저 confirm 대신) ---------- */
function confirmed(btn, ask = '한 번 더 눌러 삭제') {
  if (btn.dataset.armed === '1') return true;
  const label = btn.textContent;
  btn.dataset.armed = '1'; btn.textContent = ask;
  setTimeout(() => { if (btn.isConnected) { btn.dataset.armed = ''; btn.textContent = label; } }, 3000);
  return false;
}

/* ---------- modal ---------- */
/* 닉네임 정하기/바꾸기. 처음이면 가입 없이 익명 계정을 만들고, 이어서 하려던 동작(onDone)을 실행 */
function openNickname(onDone) {
  const layer = $('#layer');
  const changing = !!state.me;
  const draw = (err = '') => {
    layer.innerHTML = `
    <div class="overlay" data-act="close-layer">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="nick-title">
        <h2 id="nick-title">${changing ? '닉네임 바꾸기' : '닉네임 정하기'}</h2>
        <p class="info">${changing ? '바꾼 닉네임은 지금까지 쓴 글과 댓글에도 함께 반영돼요.' : '가입은 필요 없어요. 정한 닉네임은 이 브라우저에서 계속 쓰여요.'}</p>
        <form class="form-grid" id="nick-form">
          <div class="field"><label for="a-nick">닉네임</label><input type="text" id="a-nick" maxlength="20" required autocomplete="nickname" placeholder="예: 누누" value="${esc(state.me?.nickname || '')}"></div>
          ${err ? `<p class="err" role="alert">${esc(err)}</p>` : ''}
          <div class="actions"><button class="btn ghost" type="button" data-act="close-layer">닫기</button><button class="btn primary" type="submit">${changing ? '바꾸기' : '시작하기'}</button></div>
        </form>
      </div>
    </div>`;
    $('#a-nick', layer).focus();
    $('#nick-form', layer).addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const nickname = $('#a-nick', layer).value.trim().slice(0, 20);
      if (!nickname) return draw('닉네임을 입력해 주세요.');
      try {
        if (changing) await api.setNickname(nickname); else await api.ensureUser(nickname);
        closeLayer();
        await afterAuthChange();
        if (onDone) await onDone();
        else toast(changing ? '닉네임을 바꿨어요' : `${nickname}님, 반가워요`);
      } catch (e) { draw(friendlyError(e)); }
    });
  };
  draw();
}

/* 학습 탭 신규 오픈 홍보. '다시 보지 않기'를 고르거나 학습을 시작하면 이 브라우저에선 다시 띄우지 않는다. */
const LEARN_PROMO_KEY = 'harusolgye-learn-promo';
const learnPromoOff = () => { try { return localStorage.getItem(LEARN_PROMO_KEY) === '1'; } catch { return false; } };
const setLearnPromoOff = (on) => { try { if (on) localStorage.setItem(LEARN_PROMO_KEY, '1'); else localStorage.removeItem(LEARN_PROMO_KEY); } catch { /* 이번 방문 동안만 */ } };
function openLearnPromo() {
  if (learnPromoOff() || $('#layer').innerHTML) return;
  const units = LEARN_UNITS.length;
  $('#layer').innerHTML = `
    <div class="overlay" data-act="close-layer">
      <div class="modal promo-modal" role="dialog" aria-modal="true" aria-labelledby="promo-title">
        <span class="chip promo-badge">NEW</span>
        <h2 id="promo-title">학습 탭이 새로 열렸어요</h2>
        <p class="info">매일 문제를 풀기 전에, 시스템 디자인을 차근차근 배워 보세요.</p>
        <ul class="promo-list">
          <li><b>${LESSONS.length}개 단원</b> · 설계 순서부터 사례 풀이까지 ${units}부로 나눴어요</li>
          <li><b>퀴즈와 계산기</b> · 가용성, 다운타임, 서버 대수를 직접 계산해요</li>
          <li><b>오늘 문제 과제</b> · 배운 걸 바로 답안에 써 봐요</li>
        </ul>
        <label class="promo-off"><input type="checkbox" id="promo-off"> 다시 보지 않기</label>
        <div class="actions"><button class="btn ghost" type="button" data-act="close-layer">닫기</button><button class="btn primary" type="button" data-act="learn-promo-go">학습 시작하기</button></div>
      </div>
    </div>`;
  $('#promo-off').addEventListener('change', (ev) => setLearnPromoOff(ev.target.checked));
  $('#layer [data-act="learn-promo-go"]').focus();
}

/* 개발자 혼내러가기: 건의·문의·개선 의견을 남긴다. 닉네임 없이도 보낼 수 있다. */
function openFeedback() {
  const layer = $('#layer');
  let kind = 'suggest';
  const draw = (err = '') => {
    const body = $('#fb-body', layer)?.value ?? '', contact = $('#fb-contact', layer)?.value ?? '';
    layer.innerHTML = `
    <div class="overlay" data-act="close-layer">
      <div class="modal fb-modal" role="dialog" aria-modal="true" aria-labelledby="fb-title">
        <h2 id="fb-title">개발자 혼내러가기</h2>
        <p class="info">불편한 점, 궁금한 점, 바라는 점 모두 좋아요. 꼼꼼히 읽고 고칠게요.</p>
        <form class="form-grid" id="fb-form">
          <div class="seg" role="group" aria-label="의견 종류">${FEEDBACK_KINDS.map(([v, label]) => `<button type="button" data-kind="${v}" aria-pressed="${kind === v}">${label}</button>`).join('')}</div>
          <div class="field"><label for="fb-body">내용</label><textarea id="fb-body" maxlength="2000" required placeholder="예: 캔버스에서 노드를 여러 개 한 번에 옮기고 싶어요.">${esc(body)}</textarea></div>
          <div class="field"><label for="fb-contact">답장 받을 연락처 <span class="sub">선택</span></label><input type="text" id="fb-contact" maxlength="254" autocomplete="email" placeholder="이메일 등" value="${esc(contact)}"></div>
          ${err ? `<p class="err" role="alert">${esc(err)}</p>` : ''}
          <div class="actions"><button class="btn ghost" type="button" data-act="close-layer">닫기</button><button class="btn primary" type="submit">보내기</button></div>
        </form>
      </div>
    </div>`;
    $('#fb-body', layer).focus();
    layer.querySelectorAll('[data-kind]').forEach((b) => b.addEventListener('click', () => {
      kind = b.dataset.kind;
      layer.querySelectorAll('[data-kind]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }));
    $('#fb-form', layer).addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const text = $('#fb-body', layer).value.trim();
      if (!text) return draw('내용을 입력해 주세요.');
      const btn = ev.submitter || $('#fb-form [type="submit"]', layer); btn.disabled = true;
      try {
        await api.sendFeedback({ kind, body: text.slice(0, 2000), contact: $('#fb-contact', layer).value.trim().slice(0, 254) || null, nickname: state.me?.nickname || null });
        track('feedback', kind);
        closeLayer();
        toast('보내 주셔서 고마워요. 꼭 읽어볼게요');
      } catch (e) {
        const m = (e && e.message) || '';
        draw(/feedback|schema cache|does not exist/i.test(m) ? '지금은 의견을 받을 수 없어요. 아래 문의 메일로 보내 주세요.' : friendlyError(e));
      }
    });
  };
  draw();
}

/* 닉네임이 있어야 하는 동작 앞에 붙이는 헬퍼 */
function requireUser(action) { return state.me ? action() : openNickname(action); }

async function toggleLike(id) {
  const p = state.posts.find((x) => x.id === id);
  if (!p) return;
  const on = !p.liked;
  p.liked = on; p.like_count += on ? 1 : -1;
  const btn = document.querySelector(`[data-act="like"][data-id="${id}"]`);
  if (btn) btn.outerHTML = likeBtn(p);
  try { await api.setLike(id, on); track('like', on ? 'on' : 'off'); }
  catch (e) { p.liked = !on; p.like_count += on ? -1 : 1; render(); toast(friendlyError(e)); }
}

async function submitComment(postId, text, parentId = null, inputId = null) {
  try {
    await api.addComment(postId, text, parentId);
    if (inputId) delete state.commentDrafts[inputId];
    track('comment_create', parentId ? 'reply' : 'comment');
    updateFeed();
    state.comments[postId] = await api.listComments(postId);
    const p = state.posts.find((x) => x.id === postId); if (p) p.comment_count = state.comments[postId].length;
    if (parentId) state.replyTo = null;
    render();
    if (!parentId) $(`#c-input-${postId}`)?.focus();
  } catch (e) { render(); toast(friendlyError(e)); }
}

function openReply(postId, rootId, nick) {
  if (state.replyTo) delete state.commentDrafts[`r-input-${state.replyTo.rootId}`];
  state.replyTo = { postId, rootId, nick };
  render();
  const input = $(`#r-input-${rootId}`);
  if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
}
function closeLayer() { $('#layer').innerHTML = ''; }

/* ---------- 팝업과 뒤로 가기 ---------- */
// 팝업(#layer)이나 글쓰기 창이 열리면 같은 주소로 history 를 한 칸 쌓아, 뒤로 가기가 페이지 대신 팝업을 닫게 한다.
// 닫기 버튼·Esc 로 닫으면 쌓아 둔 칸을 history.back() 으로 되돌린다 (그때 오는 popstate 는 무시).
let popSkip = false;
const popupOpen = () => !!$('#layer')?.innerHTML || (state.composing && !!$('.compose-sheet'));
function syncPopupHistory() {
  const open = popupOpen(), marked = !!history.state?.popup;
  try {
    if (open && !marked) history.pushState({ popup: true }, '', location.href);
    else if (!open && marked) { popSkip = true; history.back(); }
  } catch { /* frame may refuse */ }
}
function onPopState() {
  if (popSkip) { popSkip = false; return syncPopupHistory(); } // 되돌리는 사이 다른 팝업이 열렸으면 다시 쌓는다
  if (popupOpen()) {
    if ($('#layer').innerHTML) closeLayer();
    else if (!state.busy) { state.composing = false; render(); }
    syncPopupHistory(); // 아직 열린 것(올리는 중인 글쓰기 창, 팝업 아래 글쓰기 창)이 있으면 다시 한 칸 쌓는다
    return;
  }
  if (history.state?.popup) try { history.replaceState(null, '', location.href); } catch { /* frame may refuse */ }
  route();
}
function openLightbox(src) {
  $('#layer').innerHTML = `<div class="overlay lightbox" data-act="close-layer" role="dialog" aria-label="다이어그램 크게 보기"><img src="${esc(src)}" alt="설계 다이어그램 원본"></div>`;
}

async function afterAuthChange() {
  await refreshMe();
  await refreshTopics();
  if (state.view === 'today') {
    const t = state.topics.find((x) => x.publish_date === kstDate());
    state.topicId = t ? t.id : null;
  }
  await refreshPosts();
  render();
}

/* ---------- events ---------- */
document.addEventListener('click', async (ev) => {
  const nav = ev.target.closest('[data-nav]');
  if (nav) {
    const v = nav.dataset.nav;
    if (v === 'today') return openToday();
    if (v === 'learn') return go('learn');
    state.editingTopic = null;
    if (v === 'archive' || v === 'admin') { await refreshTopics(); return go(v); }
  }
  const topicBtn = ev.target.closest('[data-topic]');
  if (topicBtn) return openTopic(Number(topicBtn.dataset.topic) || topicBtn.dataset.topic);

  const sortBtn = ev.target.closest('[data-sort]');
  if (sortBtn) { state.sort = sortBtn.dataset.sort; return render(); }

  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  if (act === 'close-layer') { if (ev.target === el || el.tagName === 'BUTTON' || el.classList.contains('lightbox')) closeLayer(); return; }
  if (act === 'nickname') return openNickname();
  if (act === 'feedback') return openFeedback();
  if (act === 'learn-promo-go') { setLearnPromoOff(true); closeLayer(); return go('learn'); }
  if (act === 'learn-open') return openLesson(el.dataset.id);
  if (act === 'learn-done') {
    const l = lessonById(state.lessonId);
    if (!l) return;
    const on = !lessonDone(l.id);
    setLessonDone(l.id, on);
    $('#ln-foot')?.replaceWith(htmlNode(lessonFootHtml(l)));
    return toast(on ? '마친 단원으로 표시했어요' : '마친 표시를 지웠어요');
  }
  if (act === 'learn-pick') {
    const l = lessonById(state.lessonId);
    if (!l) return;
    const qi = Number(el.dataset.q);
    learn.picks[l.id] = { ...(learn.picks[l.id] || {}), [qi]: Number(el.dataset.i) };
    // 문제를 모두 맞히면 마친 단원으로 표시한다
    if (l.quiz.every((q, i) => learn.picks[l.id][i] === q.a) && !lessonDone(l.id)) { setLessonDone(l.id, true); toast('모두 맞혔어요. 마친 단원으로 표시했어요'); }
    learnSave();
    $(`#lq-${qi}`)?.replaceWith(htmlNode(quizHtml(l, qi)));
    $('#ln-foot')?.replaceWith(htmlNode(lessonFootHtml(l)));
    return;
  }
  if (act === 'lt-add' || act === 'lt-del') {
    const rows = learnTool.avail.rows;
    if (act === 'lt-add') rows.push({ n: '', a: 99.9, dup: false, async: false });
    else if (rows.length > 1) rows.splice(Number(el.dataset.i), 1);
    const box = $('#lt-box');
    if (box) box.innerHTML = learnToolHtml('avail');
    return;
  }
  if (act === 'bookmark') {
    const on = toggleBookmark(el.dataset.id);
    const t = state.topics.find((x) => String(x.id) === el.dataset.id);
    const sheetBtn = $(`.sheet [data-act="bookmark"][data-id="${el.dataset.id}"]`);
    if (t && sheetBtn) sheetBtn.outerHTML = bookmarkBtn(t);
    // 지난 문제 목록의 ★ 도 맞춘다
    if (state.view === 'archive') render(); else renderRail();
    return toast(on ? '즐겨찾기에 넣었어요' : '즐겨찾기에서 뺐어요');
  }
  if (act === 'feedback-refresh') return loadFeedback();
  if (act === 'dismiss-notice') {
    noticeClosed = true; state.subDone = false;
    try { localStorage.setItem(NOTICE_KEY, '1'); } catch { /* 이번 방문 동안만 닫힘 */ }
    return renderChrome();
  }
  if (act === 'logout') { await api.signOut(); state.editingTopic = null; await refreshMe(); await openToday(); return toast('관리자에서 로그아웃했어요'); }
  if (act === 'reset-demo') { api.reset(); state.composing = false; state.composeMode = null; state.chat = null; state.diagram = dgNew(); dgResetHistory(); state.review = null; state.draft = TEMPLATE; state.draftFile = null; state.draftPreview = null; await refreshMe(); return openToday(); }
  if (act === 'compose') { state.composing = true; render(); $('#post-content')?.focus(); $('#chat-input')?.focus(); return; }
  if (act === 'compose-mode') {
    state.draft = $('#post-content')?.value ?? state.draft;
    if (el.dataset.mode === 'write') { state.composeMode = 'write'; render(); $('#post-content')?.focus({ preventScroll: true }); return; }
    // AI 대화는 서버가 토큰을 확인하므로 닉네임부터 정한다
    return requireUser(() => {
      if (!state.chat || state.chat.topicId !== state.topicId) chatStart();
      state.composeMode = 'chat'; dgView.sel = null; dgView.connectFrom = null;
      render(); $('#chat-input')?.focus();
    });
  }
  if (act === 'chat-choice') return chatSend(el.dataset.text);
  if (act === 'chat-retry') return chatTurn();
  if (act === 'chat-see-canvas') return $('#dg')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  if (act === 'chat-finish') return chatFinish();
  if (act === 'chat-reset') { if (!confirmed(el, '한 번 더 누르면 대화를 지워요')) return; chatStart(); render(); $('#chat-input')?.focus(); return; }
  if (act === 'ai-review') return runReview();
  if (act === 'feed-open') return openFeedItem(Number(el.dataset.t) || el.dataset.t, Number(el.dataset.p) || el.dataset.p, !!el.dataset.c);
  if (act === 'reply') return openReply(Number(el.dataset.post) || el.dataset.post, Number(el.dataset.root) || el.dataset.root, el.dataset.nick);
  if (act === 'cancel-reply') { delete state.commentDrafts[`r-input-${state.replyTo?.rootId}`]; state.replyTo = null; return render(); }
  if (act === 'metrics-days') return loadMetrics(Number(el.dataset.days));
  if (act === 'metrics-refresh') return loadMetrics();
  if (act === 'tl-hours') return loadTimeline(Number(el.dataset.hours));
  if (act === 'tl-refresh') return loadTimeline();
  if (act === 'tl-only') { state.timeline.only = el.dataset.type && state.timeline.only !== el.dataset.type ? el.dataset.type : null; return renderTimeline(); }
  if (act === 'tl-fail') { state.timeline.failOnly = el.checked; return renderTimeline(); }
  if (act === 'subscribers-refresh') return loadSubscribers();
  if (act === 'sponsor-close') { closeSponsor(el.dataset.id); renderRail(); return toast('오늘은 이 광고를 그만 보여드릴게요'); }
  if (act === 'sponsor-click') { track('sponsor_click', String(el.dataset.id)); return; }
  if (act === 'sponsor-edit') {
    resetSponsorForm();
    const s = state.sponsors.find((x) => String(x.id) === el.dataset.id);
    state.editingSponsor = { ...s, image_style: spStyle(s.image_style) };
    render(); $('#sp-title')?.focus(); return;
  }
  if (act === 'sponsor-cancel') { resetSponsorForm(); return render(); }
  if (act === 'sponsor-remove-image') {
    if (state.sponsorFile) { URL.revokeObjectURL(state.sponsorFile.url); state.sponsorFile = null; }
    spReadForm().removeImage = true;
    return renderSponsorImageCtrl();
  }
  if (act === 'sp-style') {
    const e = spEditing();
    const next = { ...spStyle(e.image_style), [el.dataset.k]: el.dataset.v };
    // 원본 비율에서 맞춤을 고르면 자를 비율이 필요하니 가로형으로 바꾼다
    if (el.dataset.k === 'fit' && next.ratio === 'auto') next.ratio = '1.91';
    e.image_style = spStyle(next);
    return renderSponsorImageCtrl();
  }
  if (act === 'sponsor-move') {
    const list = [...state.sponsors];
    const i = list.findIndex((x) => String(x.id) === el.dataset.id), j = i + Number(el.dataset.dir);
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    const changes = list.map((x, k) => ({ id: x.id, sort_order: k })).filter((c, k) => (list[k].sort_order ?? 0) !== c.sort_order);
    try {
      await api.reorderSponsors(changes);
      await refreshSponsors();
      const w = $('.sponsor-rows-wrap'); if (w) w.outerHTML = sponsorRowsHtml();
    } catch (e) { toast(/sort_order|schema cache/i.test(e?.message || '') ? '순서용 DB 설정이 아직 없어요. supabase/2026-10-25-sponsors-layout.sql 을 실행해 주세요.' : friendlyError(e)); }
    return;
  }
  if (act === 'sponsor-toggle') {
    const s = state.sponsors.find((x) => String(x.id) === el.dataset.id);
    try { await api.setSponsorActive(s.id, !s.active); await refreshSponsors(); render(); toast(s.active ? '광고를 껐어요' : '광고를 켰어요'); }
    catch (e) { toast(friendlyError(e)); }
    return;
  }
  if (act === 'sponsor-del') {
    if (!confirmed(el)) return;
    const s = state.sponsors.find((x) => String(x.id) === el.dataset.id);
    try { await api.deleteSponsor(s); if (state.editingSponsor?.id === s.id) resetSponsorForm(); await refreshSponsors(); render(); toast('광고를 삭제했어요'); }
    catch (e) { toast(friendlyError(e)); }
    return;
  }
  if (act === 'del-sub-co') {
    try { await api.deleteSubCompany(Number(el.dataset.id)); await loadSubCompanies(); renderSubscribers(); toast('회사를 뺐어요'); }
    catch (e) { toast(friendlyError(e)); }
    return;
  }
  if (act === 'ai-topic') {
    const date = $('#t-date')?.value;
    if (!date) return toast('공개 날짜를 먼저 골라 주세요.');
    if ((meaningful($('#t-title').value) || meaningful($('#t-desc').value)) && !confirmed(el, '한 번 더 누르면 적어 둔 내용을 바꿔요')) return;
    el.disabled = true; el.textContent = 'AI가 만드는 중… (1~2분)';
    try {
      const r = await api.generateTopic(date);
      $('#t-title').value = r.title; $('#t-desc').value = r.description;
      toast(`'${r.lesson?.title || '학습'}' 단원으로 만들었어요. 확인하고 등록해 주세요`);
    } catch (e) { toast(friendlyError(e)); }
    el.disabled = false; el.textContent = 'AI로 만들기';
    return;
  }
  if (act === 'test-mail') {
    state.busy = true; renderSubscribers();
    try { const r = await api.sendTestMail(); toast(`${r.to}(으)로 오늘 문제 메일을 보냈어요`); }
    catch (e) { toast(friendlyError(e)); }
    state.busy = false; renderSubscribers();
    return;
  }
  if (act === 'copy-subscribers') {
    const text = (state.subscribers?.list || []).map((x) => x.email).join(', ');
    try { await navigator.clipboard.writeText(text); toast('이메일 주소를 모두 복사했어요'); }
    catch { toast('복사하지 못했어요. 목록에서 직접 선택해 주세요.'); }
    return;
  }
  if (act === 'del-feedback') {
    if (!confirmed(el)) return;
    try { await api.deleteFeedback(Number(el.dataset.id) || el.dataset.id); await loadFeedback(); toast('의견을 삭제했어요'); }
    catch (e) { toast(friendlyError(e)); }
    return;
  }
  if (act === 'del-subscriber') {
    if (!confirmed(el)) return;
    try { await api.deleteSubscriber(Number(el.dataset.id) || el.dataset.id); await loadSubscribers(); toast('구독자를 삭제했어요'); }
    catch (e) { toast(friendlyError(e)); }
    return;
  }
  if (act === 'cancel-compose' || (act === 'backdrop-compose' && ev.target === el)) { if (state.busy) return; state.composing = false; return render(); }
  if (act === 'backdrop-compose') return;
  if (act === 'zoom') return openLightbox(el.dataset.src);
  if (act === 'sim-post') { const p = state.posts.find((x) => String(x.id) === el.dataset.id); if (p) openSimPost(p); return; }
  if (act === 'toggle-score') {
    const id = Number(el.dataset.id) || el.dataset.id;
    if (!state.openScores.delete(id)) state.openScores.add(id);
    return rerenderPost(id);
  }
  if (act === 'expand') { state.expanded.add(Number(el.dataset.id) || el.dataset.id); return render(); }
  if (act === 'remove-image') {
    state.draft = $('#post-content')?.value ?? state.draft;
    if (state.draftPreview?.startsWith('blob:')) URL.revokeObjectURL(state.draftPreview);
    state.draftFile = null; state.draftPreview = null; return render();
  }

  const id = Number(el.dataset.id) || el.dataset.id;
  try {
    if (act === 'like') return requireUser(() => toggleLike(id));
    if (act === 'toggle-comments') {
      if (state.openComments.has(id)) { state.openComments.delete(id); return render(); }
      state.openComments.add(id); render();
      state.comments[id] = await api.listComments(id);
      render();
      $(`#c-input-${id}`)?.focus();
      return;
    }
    if (act === 'del-comment') {
      if (!confirmed(el)) return;
      const postId = Number(el.dataset.post) || el.dataset.post;
      await api.deleteComment(id);
      updateFeed();
      state.comments[postId] = await api.listComments(postId);
      const p = state.posts.find((x) => x.id === postId); if (p) p.comment_count = state.comments[postId].length;
      return render();
    }
    if (act === 'del-post') {
      if (!confirmed(el)) return;
      await api.deletePost(state.posts.find((x) => x.id === id));
      await refreshPosts(); await refreshTopics(); render(); updateFeed(); return toast('설계를 삭제했어요');
    }
    if (act === 'edit-topic') { state.editingTopic = state.topics.find((t) => t.id === id); render(); $('#t-title')?.focus(); return; }
    if (act === 'cancel-edit') { state.editingTopic = null; return render(); }
    if (act === 'del-topic') {
      if (!confirmed(el)) return;
      await api.deleteTopic(id);
      if (state.editingTopic?.id === id) state.editingTopic = null;
      await refreshTopics(); render(); return toast('문제를 삭제했어요');
    }
  } catch (e) { toast(friendlyError(e)); }
});

document.addEventListener('keydown', (ev) => {
  // AI 대화 칸: Enter 로 보내고 Shift+Enter 는 줄바꿈 (한글 조합 중에는 무시)
  if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing && ev.target.id === 'chat-input') {
    ev.preventDefault();
    return ev.target.form.requestSubmit();
  }
  // 댓글 칸: Ctrl/Cmd+Enter 로 등록 (한글 조합 중에는 무시)
  if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey) && !ev.isComposing && ev.target.matches?.('[data-c-input]')) {
    ev.preventDefault();
    return ev.target.form.requestSubmit();
  }
  if (ev.key !== 'Escape') return;
  if ($('#layer').innerHTML) closeLayer();
  else if (state.composing && !state.busy && $('.compose-sheet')) { state.composing = false; render(); }
});

document.addEventListener('input', (ev) => {
  if (ev.target.id === 'post-content') state.draft = ev.target.value;
  if (ev.target.id === 'post-nick') state.draftNick = ev.target.value;
  if (ev.target.id === 'chat-input' && state.chat) state.chat.input = ev.target.value;
  if (ev.target.id === 'sub-email') state.subEmail = ev.target.value;
  if (ev.target.dataset?.lt) {
    // 학습 계산기: 값만 바꾸고 결과 칸만 다시 그려 입력 위치를 지킨다
    const [kind, key] = ev.target.dataset.lt.split('.');
    const v = ev.target.type === 'checkbox' ? ev.target.checked : ev.target.type === 'number' ? ev.target.value : ev.target.value.slice(0, 30);
    if (kind === 'avail') { const r = learnTool.avail.rows[Number(ev.target.dataset.i)]; if (r) r[key] = v; }
    else if (learnTool[kind]) learnTool[kind][key] = v;
    const out = $('#lt-out');
    if (out) out.innerHTML = learnToolOut(kind);
  }
  if (['sp-title', 'sp-body', 'sp-link'].includes(ev.target.id)) renderSponsorPreview();
  if (ev.target.matches?.('[data-c-input]')) {
    const el = ev.target;
    state.commentDrafts[el.id] = el.value;
    fitTextarea(el);
    const count = el.form.querySelector('.c-count');
    count.textContent = `${el.value.length}/1000`;
    count.hidden = el.value.length < 800;
  }
});

async function attachFile(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) return toast('이미지 파일만 올릴 수 있어요.');
  if (file.size > 10 * 1024 * 1024) return toast('10MB 이하 이미지만 올릴 수 있어요.');
  state.draft = $('#post-content')?.value ?? state.draft;
  state.draftFile = file; state.draftPreview = URL.createObjectURL(file);
  state.dgMode = 'image';
  render();
}
document.addEventListener('change', (ev) => {
  if (ev.target.id === 'post-image') attachFile(ev.target.files[0]);
  if (ev.target.id === 'sp-image') {
    const file = ev.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast('이미지 파일만 올릴 수 있어요.');
    if (state.sponsorFile) URL.revokeObjectURL(state.sponsorFile.url);
    state.sponsorFile = { file, url: URL.createObjectURL(file) };
    spReadForm().removeImage = false;
    renderSponsorImageCtrl();
  }
});
document.addEventListener('dragover', (ev) => { const d = ev.target.closest('#drop'); if (d) { ev.preventDefault(); d.classList.add('over'); } });
document.addEventListener('dragleave', (ev) => { const d = ev.target.closest('#drop'); if (d) d.classList.remove('over'); });
document.addEventListener('drop', (ev) => { const d = ev.target.closest('#drop'); if (d) { ev.preventDefault(); attachFile(ev.dataTransfer.files[0]); } });
document.addEventListener('paste', (ev) => {
  if (!$('#composer')) return;
  const item = [...(ev.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
  if (item) { ev.preventDefault(); attachFile(item.getAsFile()); }
});

document.addEventListener('submit', async (ev) => {
  const form = ev.target;
  if (form.id === 'composer') {
    ev.preventDefault();
    const content = $('#post-content').value.trim();
    const nickname = $('#post-nick')?.value.trim().slice(0, 20);
    if (!state.me && !nickname) { $('#post-nick').focus(); return toast('닉네임을 입력해 주세요.'); }
    if (!meaningful(content)) return toast('설계 내용을 한 줄 이상 적어주세요.');
    state.busy = true; state.draft = content; render();
    try {
      if (!state.me) { await api.ensureUser(nickname); await refreshMe(); }
      await publishDraft(content);
    } catch (e) { toast(friendlyError(e)); }
    state.busy = false; render();
    return;
  }
  if (form.id === 'chat-form') {
    ev.preventDefault();
    return chatSend($('#chat-input').value);
  }
  if (form.id === 'topic-form') {
    ev.preventDefault();
    const payload = {
      id: state.editingTopic?.id || null,
      publish_date: $('#t-date').value,
      title: $('#t-title').value.trim(),
      description: $('#t-desc').value.trim(),
    };
    if (!payload.title || !payload.publish_date) return toast('날짜와 제목을 입력해 주세요.');
    try {
      await api.saveTopic(payload);
      const wasEdit = !!payload.id;
      state.editingTopic = null;
      await refreshTopics(); render();
      toast(wasEdit ? '문제를 수정했어요' : `${fmtDate(payload.publish_date)} 문제를 등록했어요`);
    } catch (e) { toast(friendlyError(e)); }
    return;
  }
  if (form.id === 'sponsor-form') {
    ev.preventDefault();
    const e = spReadForm();
    const payload = {
      id: e.id || null,
      image_style: spStyle(e.image_style),
      // 새 광고는 맨 위에 놓는다
      sort_order: e.id ? null : Math.min(0, ...state.sponsors.map((s) => s.sort_order ?? 0)) - 1,
      title: $('#sp-title').value.trim(),
      body: $('#sp-body').value.trim(),
      link_url: $('#sp-link').value.trim(),
      active: $('#sp-active').checked,
      file: state.sponsorFile?.file || null,
      removeImage: !!e.removeImage,
    };
    if (!payload.title) return toast('제목을 입력해 주세요.');
    if (!/^https?:\/\/[^\s.]+\.\S+$/i.test(payload.link_url)) return toast('링크는 https:// 로 시작하는 주소로 넣어 주세요.');
    const btn = form.querySelector('[type=submit]'); btn.disabled = true;
    try {
      await api.saveSponsor(payload, e.id ? state.sponsors.find((s) => s.id === e.id) : null);
      resetSponsorForm();
      await refreshSponsors(); render();
      toast(payload.id ? '광고를 수정했어요' : '광고를 등록했어요');
    } catch (err) {
      btn.disabled = false;
      const m = (err && err.message) || '';
      toast(/image_style|sort_order/i.test(m) ? '스폰서용 DB 설정이 아직 없어요. supabase/2026-10-25-sponsors-layout.sql 을 실행해 주세요.'
        : /sponsors|schema cache|does not exist/i.test(m) ? '스폰서용 DB 설정이 아직 없어요. supabase/2026-10-25-sponsors.sql 을 실행해 주세요.' : friendlyError(err));
    }
    return;
  }
  if (form.id === 'sub-co-form') {
    ev.preventDefault();
    const name = $('#sub-co-name').value.trim();
    if (!name) return;
    const btn = form.querySelector('button'); btn.disabled = true;
    try { await api.addSubCompany(name); await loadSubCompanies(); renderSubscribers(); toast(`${name}을(를) 넣었어요`); $('#sub-co-name')?.focus(); }
    catch (e) {
      btn.disabled = false;
      toast(/sub_companies|schema cache|does not exist/i.test((e && e.message) || '') ? '회사용 DB 설정이 아직 없어요. supabase/2026-11-22-sub-companies.sql 을 실행해 주세요.' : friendlyError(e));
    }
    return;
  }
  if (form.id === 'sub-form') {
    ev.preventDefault();
    const email = $('#sub-email').value.trim();
    if (!EMAIL_RE.test(email)) return toast('이메일 주소를 확인해 주세요.');
    const btn = form.querySelector('button'); btn.disabled = true;
    try {
      const { already } = await api.subscribe(email);
      if (!already) track('subscribe');
      noticeClosed = true; state.subDone = email; state.subEmail = '';
      try { localStorage.setItem(NOTICE_KEY, '1'); } catch { /* 이번 방문 동안만 닫힘 */ }
      renderChrome();
      if (already) toast('이미 남겨 주신 이메일이에요');
    } catch (e) { btn.disabled = false; toast(friendlyError(e)); }
    return;
  }
  if (form.classList.contains('c-form')) {
    ev.preventDefault();
    const postId = Number(form.dataset.post) || form.dataset.post;
    const parentId = form.dataset.parent ? Number(form.dataset.parent) || form.dataset.parent : null;
    const input = form.querySelector('textarea');
    // 앞뒤 공백과 세 줄 이상 연달아 빈 줄은 정리한다
    const text = input.value.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
    if (!text || (parentId && /^@\S+$/.test(text))) return;
    input.disabled = true;
    requireUser(() => submitComment(postId, text, parentId, input.id));
    if (!state.me) input.disabled = false;
    return;
  }
  if (form.id === 'admin-login') {
    ev.preventDefault();
    const err = $('#ad-err');
    try {
      await api.adminSignIn({ code: $('#ad-code')?.value, email: $('#ad-email')?.value.trim(), password: $('#ad-pw')?.value });
      await refreshMe(); await refreshTopics();
      go('admin');
      toast('관리자로 들어왔어요');
    } catch (e) { err.textContent = friendlyError(e); err.hidden = false; }
  }
});

/* ---------- 지표 차트 툴팁 ---------- */
function showChartTip(col) {
  const tip = col.parentElement.querySelector('.chart-tip');
  const [title, ...rows] = col.dataset.tip.split('|');
  tip.innerHTML = `<b>${esc(title)}</b>${rows.map((r) => `<span>${esc(r)}</span>`).join('')}`;
  tip.hidden = false;
  const plot = col.parentElement.getBoundingClientRect(), bar = col.querySelector('i').getBoundingClientRect();
  const x = bar.left - plot.left + bar.width / 2;
  tip.style.left = `${Math.min(Math.max(x, tip.offsetWidth / 2), plot.width - tip.offsetWidth / 2)}px`;
  tip.style.top = `${bar.top - plot.top - 8}px`;
  col.parentElement.querySelectorAll('.col.on').forEach((o) => o.classList.remove('on'));
  col.classList.add('on');
}
function hideChartTip(plot) {
  plot.querySelector('.chart-tip').hidden = true;
  plot.querySelectorAll('.col.on').forEach((o) => o.classList.remove('on'));
}
document.addEventListener('pointerover', (ev) => { const col = ev.target.closest('.chart .col'); if (col) showChartTip(col); const tc = ev.target.closest('.tl-col'); if (tc) showTlTip(tc); });
document.addEventListener('pointerout', (ev) => {
  const plot = ev.target.closest('.chart-plot');
  if (plot && !plot.contains(ev.relatedTarget)) (plot.classList.contains('tl-plot') ? hideTlTip : hideChartTip)(plot);
});
document.addEventListener('focusin', (ev) => { if (ev.target.matches?.('.chart .col')) showChartTip(ev.target); if (ev.target.matches?.('.tl-col')) showTlTip(ev.target); });
document.addEventListener('focusout', (ev) => { if (ev.target.matches?.('.chart .col')) hideChartTip(ev.target.parentElement); if (ev.target.matches?.('.tl-col')) hideTlTip(ev.target.parentElement); });

// 상단바가 두 줄로 늘어나도 양옆 칸이 가려지지 않게 높이를 CSS 에 알려준다
const topbar = $('.topbar');
if (topbar) new ResizeObserver(() => document.documentElement.style.setProperty('--topbar-h', `${topbar.offsetHeight}px`)).observe(topbar);

/* ---------- boot ---------- */
(async function boot() {
  if (MAINTENANCE) {
    document.body.classList.add('maint');
    const [, m, d] = MAINTENANCE_UNTIL.split('-').map(Number);
    $('#main').innerHTML = `<section class="panel maint-card">
      <div class="maint-icon" aria-hidden="true">🛠️</div>
      <h2>하루설계가 새단장을 하고 있어요</h2>
      <p class="hint">더 좋은 모습으로 ${m}월 ${d}일쯤 다시 열게요.<br>그동안은 문제 메일도 쉬어 가요.</p>
    </section>`;
    return;
  }
  try {
    api = DEMO ? createDemoApi() : await createSupabaseApi(() => afterAuthChange());
    await refreshMe();
    if (MAIL_REF) track('mail_click', MAIL_REF);
    refreshSponsors().then(renderRail);
    updateFeed();
    setInterval(() => { if (document.visibilityState === 'visible') updateFeed(); }, FEED_POLL_MS);
    if (!noticeClosed) {
      api.subscriberCount().then((n) => { state.subCount = n; renderChrome(); }).catch(() => {});
      loadSubCompanies();
    }
    const hash = await route();
    window.addEventListener('popstate', onPopState);
    new MutationObserver(syncPopupHistory).observe($('#layer'), { childList: true });
    if (hash !== 'admin' && !hash.startsWith('learn')) setTimeout(openLearnPromo, 600);
  } catch (e) {
    $('#main').innerHTML = `<section class="panel"><h2>앱을 시작하지 못했어요</h2><p class="hint">${esc(friendlyError(e))}</p><p class="hint">app.js 의 CONFIG(Supabase URL, anon key)와 schema.sql 실행 여부를 확인해 주세요.</p></section>`;
  }
})();
