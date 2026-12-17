/* 모든 페이지에 공통으로 들어가는 사이드바·푸터·테마와 도우미 함수 */
const STATUS_LABEL = { done: "배포 중", wip: "부분 번역", plan: "준비 중" };
function adultTag(p) {
  return (p.beta ? ` <span class="st beta">시험판</span>` : "") + (p.adult ? ` <span class="st adult">19+</span>` : "");
}

/* 테마: 저장된 값 → 없으면 시스템 설정 */
(function () {
  let saved = null;
  try { saved = localStorage.getItem("theme"); } catch (e) {}
  const dark = saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const fav = document.createElement("link");
  fav.rel = "icon";
  fav.href = "data:image/svg+xml," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#1c1b18"/><text x="16" y="22.5" font-size="18" font-weight="800" text-anchor="middle" fill="#f7f6f1" font-family="sans-serif">한</text></svg>');
  document.head.append(fav);
})();

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function shortDate(d) { return d && d.length >= 10 ? d.slice(5).replace("-", ".") : d; }
function dotDate(d) { return (d || "").replace(/-/g, "."); }
function artAttrs(p, extra = "") {
  return p.cover
    ? `class="art has-img ${extra}" style="background-image:url('${esc(p.cover)}')"`
    : `class="art ${extra}" style="background:linear-gradient(150deg,${p.color[0]},${p.color[1]})"`;
}
function artText(p) { return p.cover ? "" : esc(p.title[0]); }
function statusTag(p) { return `<span class="st ${p.status}">${STATUS_LABEL[p.status]}</span>`; }
function bar(p) { return `<div class="bar ${p.status}"><i style="width:${p.progress}%"></i></div>`; }

const ICON = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  guide: '<path d="M4 19.5V5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2.5zM20 19v2H6"/>',
  notice: '<path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1zM17 9a4 4 0 0 1 0 6"/>',
  faq: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01"/>',
  bug: '<path d="M12 9v4M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-5A8 8 0 1 1 21 12z"/>',
  heart: '<path d="M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 0 0-7.1 7.1L12 21.5l8.8-8.8a5 5 0 0 0 0-7.1z"/>',
  down: '<path d="M12 4v12M6 11l6 6 6-6M5 20h14"/>',
  code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
};
const svg = k => `<svg viewBox="0 0 24 24">${ICON[k]}</svg>`;

function renderChrome(active) {
  const link = (href, key, label) =>
    `<a href="${href}"${active === key ? ' class="on" aria-current="page"' : ""}>${svg(key)}${label}</a>`;
  const aside = document.createElement("aside");
  aside.innerHTML = `
    <a class="brand" href="index.html"><span class="mark">한</span><span><b>${esc(SITE.name)}</b><small>${esc(SITE.tagline)}</small></span></a>
    <button class="menu-btn" type="button" aria-label="메뉴 열기">메뉴</button>
    <nav>
      ${link("index.html", "home", "홈")}
      ${link("index.html#list", "list", "전체 패치")}
      ${link("guide.html", "guide", "설치 방법")}
      ${link("notices.html", "notice", "공지사항")}
      ${link("index.html#faq", "faq", "자주 묻는 질문")}
      <h6>커뮤니티</h6>
      <a href="${esc(SITE.github)}">${svg("code")}GitHub</a>
      ${link("report.html", "bug", "오류 제보")}
      ${link("guestbook.html", "chat", "방명록")}
      ${link("admin.html", "lock", "관리자")}
    </nav>
    <div class="side-foot">
      <div class="side-note">패치는 무료이며 정품 게임에서만 사용해 주세요. 재배포 시 출처를 밝혀 주세요.</div>
      <button class="theme-btn" type="button"><span></span><span>◐</span></button>
    </div>`;
  aside.querySelector(".menu-btn").onclick = () => aside.classList.toggle("open");
  const tb = aside.querySelector(".theme-btn");
  const label = () => tb.firstChild.textContent = document.documentElement.dataset.theme === "dark" ? "밝은 화면으로" : "어두운 화면으로";
  tb.onclick = () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch (e) {}
    label();
  };
  label();
  document.querySelector(".layout").prepend(aside);

  const footer = document.createElement("footer");
  footer.textContent = `© ${new Date().getFullYear()} ${SITE.name} · 본 패치는 비공식 팬 번역이며 원작의 모든 권리는 각 개발사·퍼블리셔에 있습니다.`;
  document.querySelector("main").append(footer);
}

/* 방문 수 세기: 날짜별 stats/{YYYY-MM-DD} 문서에 views(조회) +1, 그날 처음 온 브라우저면 visitors(방문자) +1.
   읽기는 관리자만 가능(보안 규칙). 로컬 미리보기와 관리 페이지는 세지 않습니다. */
(function countVisit() {
  try {
    if (!/github\.io$/.test(location.hostname) || /admin\.html$/.test(location.pathname)) return;
    const day = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); // 한국 시간 기준 날짜
    let first = 1;
    try { first = localStorage.getItem("visit-day") === day ? 0 : 1; localStorage.setItem("visit-day", day); } catch (e) {}
    const P = "projects/guest-3e69e/databases/(default)/documents";
    const inc = n => ({ integerValue: String(n) });
    const fieldTransforms = [{ fieldPath: "views", increment: inc(1) }, { fieldPath: "visitors", increment: inc(first) }];
    fetch(`https://firestore.googleapis.com/v1/${P}:commit?key=AIzaSyAaYVTyKxqcoNtjOIlPYUUczrf16xneM2M`, {
      method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
      body: JSON.stringify({ writes: [{ transform: { document: `${P}/stats/${day}`, fieldTransforms } }] }),
    }).catch(() => {});
  } catch (e) {}
})();
