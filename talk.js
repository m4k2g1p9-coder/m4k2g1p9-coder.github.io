/* 방명록·소감·오류 제보 (Firebase Firestore)
   글 위치: threads/{스레드}/posts/{글}.
   스레드: 'guestbook'(방명록), 'bugs'(오류 제보 통합 게시판, 글마다 game 필드), 패치 id(소감).
   글쓰기는 익명 로그인 + limits/{uid} 문서로 30초에 한 번만 허용됩니다(보안 규칙). */
const V = "13.5.1";
const SDK = `https://www.gstatic.com/firebasejs/${V}/`;
const PAGE = 20;
const WAIT_SEC = 30;
const KIND = { guest: "방명록", review: "소감", bug: "오류 제보" };
const ETC = { id: "etc", label: "기타 / 사이트" };
function gameInfo(id) {
  if (!id) return null;
  if (id === ETC.id) return { label: ETC.label, href: "" };
  const p = (typeof PATCHES !== "undefined" ? PATCHES : []).find(x => x.id === id);
  return { label: p ? p.title : id, href: p ? `patch.html?id=${encodeURIComponent(id)}` : "" };
}

let fb = null;
async function boot() {
  if (fb) return fb;
  if (!window.FIREBASE_CONFIG) return null;
  const [app, fs, auth] = await Promise.all([
    import(SDK + "firebase-app.js"),
    import(SDK + "firebase-firestore.js"),
    import(SDK + "firebase-auth.js"),
  ]);
  const a = app.initializeApp(window.FIREBASE_CONFIG);
  if (window.RECAPTCHA_SITE_KEY) {
    const ac = await import(SDK + "firebase-app-check.js");
    ac.initializeAppCheck(a, { provider: new ac.ReCaptchaV3Provider(window.RECAPTCHA_SITE_KEY), isTokenAutoRefreshEnabled: true });
  }
  const au = auth.getAuth(a);
  await au.authStateReady();
  fb = { fs, auth, db: fs.getFirestore(a), au };
  return fb;
}

const isAdmin = () => !!(fb && fb.au.currentUser && !fb.au.currentUser.isAnonymous &&
  (window.ADMIN_UIDS || []).includes(fb.au.currentUser.uid));

function fmt(ts) {
  if (!ts) return "방금";
  const d = ts.toDate();
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/* 글 한 개 */
function postEl(doc, thread, extra) {
  const d = doc.data();
  const el = document.createElement("article");
  el.className = "post";
  el._extra = extra;
  const head = document.createElement("div");
  head.className = "post-head";
  const name = document.createElement("b");
  name.textContent = d.name;
  const kind = document.createElement("span");
  kind.className = "kind k-" + (KIND[d.kind] ? d.kind : "guest");
  kind.textContent = KIND[d.kind] || "";
  const time = document.createElement("time");
  time.textContent = fmt(d.createdAt);
  head.append(name, kind);
  const g = gameInfo(d.game);
  if (g) {
    const tag = document.createElement(g.href ? "a" : "span");
    tag.className = "game-tag";
    if (g.href) tag.href = g.href;
    tag.textContent = g.label;
    head.append(tag);
  }
  if (extra) {
    const where = document.createElement("a");
    where.className = "where";
    where.href = extra.href;
    where.textContent = extra.label;
    head.append(where);
  }
  if (d.state && STATE[d.state]) {
    const st = document.createElement("span");
    st.className = "fix-st s-" + d.state;
    st.textContent = STATE[d.state];
    head.append(st);
  }
  head.append(time);
  if (isAdmin()) {
    const rep = document.createElement("button");
    rep.type = "button";
    rep.className = "del rep";
    rep.textContent = d.reply ? "답변 고치기" : "답변";
    rep.onclick = () => openReply(el, doc, d);
    head.append(rep);
  }
  if (isAdmin()) {
    const del = document.createElement("button");
    del.type = "button";
    del.className = "del";
    del.textContent = "삭제";
    del.onclick = async () => {
      if (!confirm("이 글을 삭제할까요? 되돌릴 수 없습니다.")) return;
      try {
        if (d.images) {
          const imgs = await fb.fs.getDocs(fb.fs.collection(doc.ref, "images"));
          await Promise.all(imgs.docs.map(x => fb.fs.deleteDoc(x.ref)));
        }
        await fb.fs.deleteDoc(doc.ref); el.remove();
      }
      catch (e) { alert("삭제하지 못했습니다: " + (e.code || e.message)); }
    };
    head.append(del);
  }
  const body = document.createElement("p");
  body.textContent = d.body;
  el.append(head, body);
  if (d.images) el.append(imagesEl(doc, d.images));
  if (d.reply) el.append(replyEl(d));
  return el;
}

/* 첨부 사진: threads/{스레드}/posts/{글}/images/{0|1|2} 문서에 { data: "data:image/webp;base64,…", w, h } */
const MAX_IMG = 3;
const IMG_CHARS = 600000;   // 문서 하나 1MiB 한도 안쪽 (보안 규칙은 700000)
function imagesEl(doc, n) {
  const box = document.createElement("div");
  box.className = "post-imgs";
  box.textContent = `사진 ${n}장 불러오는 중…`;
  fb.fs.getDocs(fb.fs.collection(doc.ref, "images")).then(snap => {
    box.textContent = "";
    snap.docs.sort((a, b) => a.id.localeCompare(b.id)).forEach(x => {
      const src = x.data().data;
      if (typeof src !== "string" || !/^data:image\/(webp|jpeg|png);base64,/.test(src)) return;
      const img = document.createElement("img");
      img.src = src; img.alt = "첨부 사진"; img.loading = "lazy";
      img.onclick = () => openLightbox(src);
      box.append(img);
    });
  }).catch(() => { box.textContent = "사진을 불러오지 못했습니다."; });
  return box;
}
function openLightbox(src) {
  const lb = document.createElement("div");
  lb.className = "lightbox";
  const img = document.createElement("img");
  img.src = src; img.alt = "첨부 사진";
  lb.append(img);
  const close = () => { lb.remove(); document.removeEventListener("keydown", esc); };
  const esc = e => { if (e.key === "Escape") close(); };
  lb.onclick = close;
  document.addEventListener("keydown", esc);
  document.body.append(lb);
}
/* 사진을 긴 변 1600px 이하 WebP(안 되면 JPEG)로 줄여 data URL로 */
async function shrinkImage(file) {
  const bmp = await createImageBitmap(file);
  let side = 1600, q = 0.82, out = null;
  for (let i = 0; i < 8; i++) {
    const s = Math.min(1, side / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * s)), h = Math.max(1, Math.round(bmp.height * s));
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    c.getContext("2d").drawImage(bmp, 0, 0, w, h);
    let url = c.toDataURL("image/webp", q);
    if (!url.startsWith("data:image/webp")) url = c.toDataURL("image/jpeg", q);
    out = { data: url, w, h };
    if (url.length <= IMG_CHARS) return out;
    if (q > 0.6) q -= 0.1; else side = Math.round(side * 0.8);
  }
  throw new Error("too-big");
}

/* 관리자 답변 */
const STATE = { checking: "확인 중", fixed: "수정 완료" };
function replyEl(d) {
  const box = document.createElement("div");
  box.className = "reply";
  const h = document.createElement("div");
  h.className = "reply-head";
  const who = document.createElement("b");
  who.textContent = "관리자 답변";
  const t = document.createElement("time");
  t.textContent = fmt(d.replyAt);
  h.append(who, t);
  const p = document.createElement("p");
  p.textContent = d.reply;
  box.append(h, p);
  return box;
}
function openReply(el, doc, d) {
  if (el.querySelector(".reply-form")) return;
  const form = document.createElement("form");
  form.className = "reply-form";
  form.innerHTML = `
    <textarea maxlength="2000" rows="3" placeholder="답변을 적어 주세요. 예) v1.11에서 고쳤습니다. 새 버전을 받아 주세요."></textarea>
    <div class="row foot">
      <select><option value="">상태 표시 없음</option><option value="checking">확인 중</option><option value="fixed">수정 완료</option></select>
      <span class="note"></span>
      ${d.reply ? `<button class="btn out rm" type="button">답변 지우기</button>` : ""}
      <button class="btn out cancel" type="button">취소</button>
      <button class="btn fill" type="submit">저장</button>
    </div>`;
  const ta = form.querySelector("textarea"), sel = form.querySelector("select"), note = form.querySelector(".note");
  ta.value = d.reply || "";
  sel.value = d.state || (d.kind === "bug" ? "fixed" : "");
  const done = async patch => {
    note.textContent = "저장 중…";
    try {
      await fb.fs.updateDoc(doc.ref, patch);
      const fresh = await fb.fs.getDoc(doc.ref);
      el.replaceWith(postEl(fresh, null, el._extra));
    } catch (e) { note.textContent = "저장하지 못했습니다: " + (e.code || e.message); }
  };
  form.onsubmit = ev => {
    ev.preventDefault();
    const text = ta.value.trim();
    if (!text && !sel.value) { note.textContent = "답변이나 상태를 골라 주세요."; return; }
    const del = fb.fs.deleteField();
    done({ reply: text || del, replyAt: fb.fs.serverTimestamp(), state: sel.value || del });
  };
  form.querySelector(".cancel").onclick = () => form.remove();
  const rm = form.querySelector(".rm");
  if (rm) rm.onclick = () => {
    if (!confirm("답변과 상태 표시를 지울까요?")) return;
    const del = fb.fs.deleteField();
    done({ reply: del, replyAt: del, state: del });
  };
  el.append(form);
  ta.focus();
}

/* 게시판: 글쓰기 폼 + 목록 */
export async function mountBoard(root, { thread, kinds, games, preset }) {
  root.classList.add("board");
  root.innerHTML = `<div class="board-msg">불러오는 중…</div>`;
  let f;
  try { f = await boot(); } catch (e) { f = null; }
  if (!f) {
    root.innerHTML = `<div class="board-msg">${window.FIREBASE_CONFIG ? "글을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요." : "방명록을 준비하고 있습니다."}</div>`;
    return;
  }

  const savedName = (() => { try { return localStorage.getItem("talk-name") || ""; } catch (e) { return ""; } })();
  root.innerHTML = `
    <form class="talk-form" autocomplete="off">
      <div class="row">
        <input name="name" maxlength="20" placeholder="닉네임" required>
        ${kinds.length > 1 ? `<div class="seg">${kinds.map((k, i) =>
          `<label><input type="radio" name="kind" value="${k}"${i ? "" : " checked"}><span>${KIND[k]}</span></label>`).join("")}</div>`
          : `<input type="hidden" name="kind" value="${kinds[0]}">`}
        ${games ? `<select name="game" required><option value="">어느 게임인가요?</option>${games.concat([ETC]).map(g =>
          `<option value="${g.id}">${g.label.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])}</option>`).join("")}</select>` : ""}
      </div>
      <textarea name="body" maxlength="1000" rows="4" required></textarea>
      <input name="website" class="hp" tabindex="-1" aria-hidden="true">
      ${games ? `<div class="attach">
        <label class="btn out attach-btn">사진 첨부<input type="file" accept="image/*" multiple hidden></label>
        <small class="attach-help">최대 ${MAX_IMG}장 · 스크린샷은 글 칸에 Ctrl+V로 붙여넣어도 됩니다</small>
        <div class="attach-list"></div>
      </div>` : ""}
      <div class="row foot"><small class="count">0 / 1000</small><span class="note"></span><button class="btn fill" type="submit">남기기</button></div>
    </form>
    <div class="posts"></div>
    <button class="btn block more" type="button" hidden>더 보기</button>`;

  const form = root.querySelector("form");
  const list = root.querySelector(".posts");
  const more = root.querySelector(".more");
  const note = root.querySelector(".note");
  const ta = form.body;
  form.name.value = savedName;
  if (games && preset && [...form.game.options].some(o => o.value === preset)) form.game.value = preset;
  const ph = { guest: "자유롭게 남겨 주세요.", review: "써 보신 소감을 남겨 주세요.", bug: "어느 장면에서 어떤 문제가 있었는지 적어 주세요. 게임 버전과 패치 버전을 함께 적어 주시면 빨리 고칠 수 있어요." };
  const setPh = () => { ta.placeholder = ph[form.kind.value] || ph.guest; };
  form.addEventListener("change", setPh); setPh();
  ta.addEventListener("input", () => root.querySelector(".count").textContent = `${ta.value.length} / 1000`);

  /* 사진 첨부 (오류 제보 게시판만) */
  let pics = [];
  const attachList = root.querySelector(".attach-list");
  const drawPics = () => {
    if (!attachList) return;
    attachList.innerHTML = "";
    pics.forEach((p, i) => {
      const item = document.createElement("span");
      item.className = "attach-item";
      const img = document.createElement("img");
      img.src = p.data; img.alt = "";
      const x = document.createElement("button");
      x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", "사진 빼기");
      x.onclick = () => { pics.splice(i, 1); drawPics(); };
      item.append(img, x);
      attachList.append(item);
    });
  };
  const addFiles = async files => {
    const imgs = [...files].filter(f => f.type.startsWith("image/"));
    for (const file of imgs) {
      if (pics.length >= MAX_IMG) { note.textContent = `사진은 ${MAX_IMG}장까지 붙일 수 있어요.`; break; }
      note.textContent = "사진 줄이는 중…";
      try { pics.push(await shrinkImage(file)); note.textContent = ""; }
      catch (e) { note.textContent = "이 사진은 붙일 수 없습니다. 다른 사진으로 해 주세요."; }
      drawPics();
    }
  };
  if (attachList) {
    const fileInput = root.querySelector(".attach input[type=file]");
    fileInput.onchange = () => { addFiles(fileInput.files); fileInput.value = ""; };
    ta.addEventListener("paste", e => {
      const files = [...(e.clipboardData?.files || [])];
      if (files.some(f => f.type.startsWith("image/"))) { e.preventDefault(); addFiles(files); }
    });
  }

  const { fs, db, au, auth } = f;
  const col = fs.collection(db, "threads", thread, "posts");
  let last = null;
  async function load(reset) {
    const q = last && !reset
      ? fs.query(col, fs.orderBy("createdAt", "desc"), fs.startAfter(last), fs.limit(PAGE))
      : fs.query(col, fs.orderBy("createdAt", "desc"), fs.limit(PAGE));
    const snap = await fs.getDocs(q);
    if (reset) list.innerHTML = "";
    snap.docs.forEach(d => list.append(postEl(d, thread)));
    last = snap.docs[snap.docs.length - 1] || last;
    more.hidden = snap.docs.length < PAGE;
    if (reset && !snap.docs.length) list.innerHTML = `<div class="board-msg">아직 글이 없습니다. 첫 글을 남겨 주세요.</div>`;
  }
  more.onclick = () => load(false).catch(() => { note.textContent = "더 불러오지 못했습니다."; });
  try { await load(true); } catch (e) { list.innerHTML = `<div class="board-msg">글을 불러오지 못했습니다.</div>`; }

  form.onsubmit = async ev => {
    ev.preventDefault();
    if (form.website.value) return;
    const name = form.name.value.trim(), body = ta.value.trim(), kind = form.kind.value;
    if (!name || body.length < 2) { note.textContent = "닉네임과 내용을 적어 주세요."; return; }
    const game = games ? form.game.value : "";
    if (games && !game) { note.textContent = "어느 게임인지 골라 주세요."; form.game.focus(); return; }
    let lastAt = 0;
    try { lastAt = +localStorage.getItem("talk-last") || 0; } catch (e) {}
    const left = Math.ceil((lastAt + WAIT_SEC * 1000 - Date.now()) / 1000);
    if (left > 0) { note.textContent = `${left}초 뒤에 다시 남길 수 있어요.`; return; }
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true; note.textContent = "올리는 중…";
    try {
      if (!au.currentUser) await auth.signInAnonymously(au);
      const uid = au.currentUser.uid;
      const batch = fs.writeBatch(db);
      batch.set(fs.doc(db, "limits", uid), { last: fs.serverTimestamp() });
      const post = { kind, name, body, createdAt: fs.serverTimestamp(), uid };
      if (games) post.game = game;
      const ref = fs.doc(col);
      if (games && pics.length) {
        post.images = pics.length;
        pics.forEach((p, i) => batch.set(fs.doc(ref, "images", String(i)), p));
      }
      batch.set(ref, post);
      await batch.commit();
      try { localStorage.setItem("talk-name", name); localStorage.setItem("talk-last", String(Date.now())); } catch (e) {}
      ta.value = ""; root.querySelector(".count").textContent = "0 / 1000";
      pics = []; drawPics();
      note.textContent = "남겼습니다. 고맙습니다!";
      await load(true);
    } catch (e) {
      note.textContent = e.code === "permission-denied"
        ? `방금 글을 남기셨어요. ${WAIT_SEC}초 뒤에 다시 남겨 주세요.`
        : "올리지 못했습니다. 잠시 뒤 다시 시도해 주세요.";
    } finally { btn.disabled = false; }
  };
}

/* 관리 페이지 */
export async function mountAdmin(root) {
  root.innerHTML = `<div class="board-msg">불러오는 중…</div>`;
  const f = await boot().catch(() => null);
  if (!f) { root.innerHTML = `<div class="board-msg">firebase-config.js에 설정값이 아직 없습니다.</div>`; return; }
  const { fs, db, au, auth } = f;
  const user = au.currentUser && !au.currentUser.isAnonymous ? au.currentUser : null;
  if (!user) {
    root.innerHTML = `<p class="lead">관리자 구글 계정으로 로그인하세요.</p><div class="act"><button class="btn fill" type="button">구글로 로그인</button></div><p class="board-msg err"></p>`;
    root.querySelector("button").onclick = async () => {
      try { await auth.signInWithPopup(au, new auth.GoogleAuthProvider()); location.reload(); }
      catch (e) { root.querySelector(".err").textContent = "로그인하지 못했습니다: " + (e.code || e.message); }
    };
    return;
  }
  const admin = isAdmin();
  root.innerHTML = `
    <div class="callout${admin ? " tip" : ""}"><b>${admin ? "관리자" : "관리자 아님"}</b>
      로그인: ${user.email ? "구글 계정" : ""} · 내 UID <code class="uid"></code>
      ${admin ? "" : "<br>이 UID를 firebase-config.js의 ADMIN_UIDS와 보안 규칙의 관리자 목록에 넣으면 삭제할 수 있습니다."}</div>
    <div class="act"><button class="btn out" type="button">로그아웃</button></div>
    ${admin ? `<h3>방문</h3><div class="stat-wrap" id="visits"><div class="board-msg">불러오는 중…</div></div>
    <h3>다운로드</h3><p class="board-msg sub">GitHub Releases에 기록된 누적 다운로드 수입니다.</p><div class="stat-wrap" id="downloads"><div class="board-msg">불러오는 중…</div></div>` : ""}
    <h3>최근 글</h3><div class="posts"></div>`;
  root.querySelector(".uid").textContent = user.uid;
  root.querySelector(".out").onclick = async () => { await auth.signOut(au); location.reload(); };
  if (admin) { loadVisits(f, root.querySelector("#visits")); loadDownloads(root.querySelector("#downloads")); }
  const list = root.querySelector(".posts");
  const threads = [{ id: "bugs", label: "오류 제보 게시판", href: "report.html" }, { id: "guestbook", label: "방명록", href: "guestbook.html" }]
    .concat(PATCHES.map(p => ({ id: p.id, label: p.title, href: `patch.html?id=${p.id}#talk` })));
  const all = [];
  await Promise.all(threads.map(async t => {
    const snap = await fs.getDocs(fs.query(fs.collection(db, "threads", t.id, "posts"), fs.orderBy("createdAt", "desc"), fs.limit(30)));
    snap.docs.forEach(d => all.push({ d, t }));
  }));
  all.sort((a, b) => (b.d.data().createdAt?.toMillis() || 0) - (a.d.data().createdAt?.toMillis() || 0));
  list.innerHTML = all.length ? "" : `<div class="board-msg">아직 글이 없습니다.</div>`;
  all.slice(0, 200).forEach(({ d, t }) => list.append(postEl(d, t.id, { href: t.href, label: t.label })));
}

/* 관리자용 통계: 방문 (stats/{날짜}) */
async function loadVisits({ fs, db }, box) {
  try {
    const snap = await fs.getDocs(fs.collection(db, "stats"));
    const rows = snap.docs.slice().sort((a, b) => b.id.localeCompare(a.id)).slice(0, 60).map(d => ({ day: d.id, views: d.data().views || 0, visitors: d.data().visitors || 0 }));
    if (!rows.length) { box.innerHTML = `<div class="board-msg">아직 기록이 없습니다. 사이트에 방문이 생기면 여기에 쌓입니다.</div>`; return; }
    const sum = (list, k) => list.reduce((a, r) => a + r[k], 0);
    const today = rows[0], week = rows.slice(0, 7), month = rows.slice(0, 30);
    const max = Math.max(...month.map(r => r.views), 1);
    box.innerHTML = `
      <div class="stat-cards">
        <div><span>오늘 (${today.day.slice(5).replace("-", ".")})</span><b>${today.visitors.toLocaleString()}</b><small>조회 ${today.views.toLocaleString()}</small></div>
        <div><span>최근 7일</span><b>${sum(week, "visitors").toLocaleString()}</b><small>조회 ${sum(week, "views").toLocaleString()}</small></div>
        <div><span>최근 30일</span><b>${sum(month, "visitors").toLocaleString()}</b><small>조회 ${sum(month, "views").toLocaleString()}</small></div>
        <div><span>기록된 전체</span><b>${sum(rows, "visitors").toLocaleString()}</b><small>조회 ${sum(rows, "views").toLocaleString()}</small></div>
      </div>
      <table class="stat-table"><thead><tr><th>날짜</th><th>방문자</th><th>조회</th><th></th></tr></thead><tbody>
        ${month.map(r => `<tr><td>${r.day.replace(/-/g, ".")}</td><td>${r.visitors.toLocaleString()}</td><td>${r.views.toLocaleString()}</td>
          <td class="barcell"><i style="width:${Math.round(r.views / max * 100)}%"></i></td></tr>`).join("")}
      </tbody></table>
      <p class="board-msg sub">방문자는 하루에 한 번만 세는 브라우저 수, 조회는 페이지를 연 횟수입니다.</p>`;
  } catch (e) { box.innerHTML = `<div class="board-msg">방문 기록을 불러오지 못했습니다: ${e.code || e.message}</div>`; }
}

/* 관리자용 통계: 다운로드 (GitHub Releases 누적 다운로드 수) */
async function loadDownloads(box) {
  const list = (typeof PATCHES !== "undefined" ? PATCHES : []).filter(p => /github\.com\/[^/]+\/[^/]+/.test(p.repo || ""));
  const rows = await Promise.all(list.map(async p => {
    const m = p.repo.match(/github\.com\/([^/]+)\/([^/#?]+)/);
    try {
      const r = await fetch(`https://api.github.com/repos/${m[1]}/${m[2]}/releases?per_page=100`);
      if (!r.ok) return { p, err: r.status === 403 ? "요청 한도 초과" : `오류 ${r.status}` };
      const rel = await r.json();
      const count = a => a.reduce((n, x) => n + (x.download_count || 0), 0);
      const total = rel.reduce((n, x) => n + count(x.assets || []), 0);
      const latest = rel.find(x => !x.draft);
      return { p, total, latest: latest ? { tag: latest.tag_name, n: count(latest.assets || []) } : null };
    } catch (e) { return { p, err: "불러오기 실패" }; }
  }));
  rows.sort((a, b) => (b.total || 0) - (a.total || 0));
  const all = rows.reduce((n, r) => n + (r.total || 0), 0);
  const e = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  box.innerHTML = `
    <div class="stat-cards"><div><span>전체 다운로드</span><b>${all.toLocaleString()}</b><small>패치 ${rows.length}개</small></div></div>
    <table class="stat-table"><thead><tr><th>패치</th><th>누적</th><th>최신 판</th><th>최신 판 다운로드</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td><a href="patch.html?id=${encodeURIComponent(r.p.id)}">${e(r.p.title)}</a></td>
        ${r.err ? `<td colspan="3" class="muted">${e(r.err)}</td>` : `<td>${r.total.toLocaleString()}</td><td>${r.latest ? e(r.latest.tag) : "-"}</td><td>${r.latest ? r.latest.n.toLocaleString() : "-"}</td>`}</tr>`).join("")}
    </tbody></table>`;
}
