// AI닷 홈페이지(실습용) - 로컬 저장(LocalStorage) 기반
// VS Code → GitHub → Netlify 배포용으로 가장 간단한 구조

const STORAGE_KEY = "aidot_site_v1";

function nowString() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return { members: [], posts: [], nextPostId: 1 };
  try {
    const obj = JSON.parse(raw);
    return {
      members: Array.isArray(obj.members) ? obj.members : [],
      posts: Array.isArray(obj.posts) ? obj.posts : [],
      nextPostId: Number.isInteger(obj.nextPostId) ? obj.nextPostId : 1,
    };
  } catch {
    return { members: [], posts: [], nextPostId: 1 };
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let state = loadState();

// -------------------------
// 탭 전환
// -------------------------
const tabButtons = document.querySelectorAll(".tab-btn");
const panels = {
  home: document.getElementById("tab-home"),
  members: document.getElementById("tab-members"),
  board: document.getElementById("tab-board"),
  about: document.getElementById("tab-about"),
};

function setTab(tabName) {
  tabButtons.forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
  Object.entries(panels).forEach(([k, el]) => el.classList.toggle("active", k === tabName));
  renderAll();
}

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => setTab(btn.dataset.tab));
});

// -------------------------
// KPI(Home)
// -------------------------
const kpiMembers = document.getElementById("kpiMembers");
const kpiPosts = document.getElementById("kpiPosts");
const kpiLatest = document.getElementById("kpiLatest");

// -------------------------
// 회원관리
// -------------------------
const memberForm = document.getElementById("memberForm");
const memberName = document.getElementById("memberName");
const memberPhone = document.getElementById("memberPhone");
const memberSearch = document.getElementById("memberSearch");
const memberTableBody = document.querySelector("#memberTable tbody");
const memberExportBtn = document.getElementById("memberExportBtn");

function memberExists(name, phone) {
  return state.members.some((m) => m.name === name && m.phone === phone);
}

memberForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = memberName.value.trim();
  const phone = memberPhone.value.trim();
  if (!name || !phone) return;

  if (memberExists(name, phone)) {
    alert("동일한 회원(이름+연락처)이 이미 등록되어 있습니다.");
    return;
  }

  state.members.push({ name, phone });
  saveState(state);

  memberName.value = "";
  memberPhone.value = "";
  renderMembers();
  renderHome();
});

memberSearch.addEventListener("input", () => renderMembers());

function deleteMember(index) {
  if (!confirm("이 회원을 삭제하시겠습니까?")) return;
  state.members.splice(index, 1);
  saveState(state);
  renderMembers();
  renderHome();
}

memberExportBtn.addEventListener("click", () => {
  if (!state.members.length) {
    alert("내보낼 회원이 없습니다.");
    return;
  }
  const rows = [
    ["no", "name", "phone"],
    ...state.members.map((m, i) => [String(i + 1), m.name, m.phone]),
  ];
  const csv = rows.map(r => r.map(v => `"${String(v).replaceAll('"','""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "aidot_members.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

function renderMembers() {
  const q = memberSearch.value.trim().toLowerCase();

  const filtered = state.members
    .map((m, i) => ({ ...m, _index: i }))
    .filter((m) => {
      if (!q) return true;
      return m.name.toLowerCase().includes(q) || m.phone.toLowerCase().includes(q);
    });

  memberTableBody.innerHTML = "";

  if (!filtered.length) {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td colspan="4" style="color:#5c6170;">회원이 없습니다.</td>`;
    memberTableBody.appendChild(tr);
    return;
  }

  filtered.forEach((m, idx) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${idx + 1}</td>
      <td>${escapeHtml(m.name)}</td>
      <td>${escapeHtml(m.phone)}</td>
      <td>
        <button class="btn danger" data-del="${m._index}">삭제</button>
      </td>
    `;
    memberTableBody.appendChild(tr);
  });

  memberTableBody.querySelectorAll("[data-del]").forEach((btn) => {
    btn.addEventListener("click", () => deleteMember(Number(btn.dataset.del)));
  });
}

// -------------------------
// 자유게시판
// -------------------------
const postForm = document.getElementById("postForm");
const postTitle = document.getElementById("postTitle");
const postAuthor = document.getElementById("postAuthor");
const postContent = document.getElementById("postContent");
const postSearch = document.getElementById("postSearch");
const postList = document.getElementById("postList");
const postClearBtn = document.getElementById("postClearBtn");

const postDetailCard = document.getElementById("postDetailCard");
const detailTitle = document.getElementById("detailTitle");
const detailMeta = document.getElementById("detailMeta");
const detailBody = document.getElementById("detailBody");
const detailCloseBtn = document.getElementById("detailCloseBtn");
const detailDeleteBtn = document.getElementById("detailDeleteBtn");

let selectedPostId = null;

postForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = postTitle.value.trim();
  const author = postAuthor.value.trim();
  const content = postContent.value.trim();
  if (!title || !author || !content) return;

  const post = {
    id: state.nextPostId,
    title,
    author,
    content,
    createdAt: nowString(),
  };
  state.nextPostId += 1;
  state.posts.push(post);
  saveState(state);

  postTitle.value = "";
  postAuthor.value = "";
  postContent.value = "";

  selectedPostId = null;
  hideDetail();
  renderPosts();
  renderHome();
});

postSearch.addEventListener("input", () => renderPosts());

postClearBtn.addEventListener("click", () => {
  if (!state.posts.length) {
    alert("삭제할 게시글이 없습니다.");
    return;
  }
  if (!confirm("게시글을 전체 삭제하시겠습니까?")) return;
  state.posts = [];
  state.nextPostId = 1;
  saveState(state);
  selectedPostId = null;
  hideDetail();
  renderPosts();
  renderHome();
});

detailCloseBtn.addEventListener("click", () => hideDetail());

detailDeleteBtn.addEventListener("click", () => {
  if (selectedPostId == null) return;
  if (!confirm("이 게시글을 삭제하시겠습니까?")) return;
  state.posts = state.posts.filter((p) => p.id !== selectedPostId);
  saveState(state);
  selectedPostId = null;
  hideDetail();
  renderPosts();
  renderHome();
});

function showDetail(post) {
  selectedPostId = post.id;
  detailTitle.textContent = post.title;
  detailMeta.textContent = `작성자: ${post.author} · 작성일: ${post.createdAt} · ID: ${post.id}`;
  detailBody.textContent = post.content;
  postDetailCard.style.display = "block";
  postDetailCard.scrollIntoView({ behavior: "smooth", block: "start" });
}

function hideDetail() {
  postDetailCard.style.display = "none";
}

function renderPosts() {
  const q = postSearch.value.trim().toLowerCase();

  const filtered = [...state.posts]
    .slice()
    .reverse()
    .filter((p) => {
      if (!q) return true;
      return p.title.toLowerCase().includes(q) || p.author.toLowerCase().includes(q);
    });

  postList.innerHTML = "";

  if (!filtered.length) {
    postList.innerHTML = `<div class="hint">게시글이 없습니다.</div>`;
    return;
  }

  filtered.forEach((p) => {
    const div = document.createElement("div");
    div.className = "post-item";
    div.innerHTML = `
      <div class="post-title">[${p.id}] ${escapeHtml(p.title)}</div>
      <div class="post-meta">작성자: ${escapeHtml(p.author)} · ${escapeHtml(p.createdAt)}</div>
    `;
    div.addEventListener("click", () => showDetail(p));
    postList.appendChild(div);
  });
}

// -------------------------
// Home 렌더링
// -------------------------
function renderHome() {
  if (!kpiMembers || !kpiPosts || !kpiLatest) return;
  kpiMembers.textContent = String(state.members.length);
  kpiPosts.textContent = String(state.posts.length);

  const latest = state.posts.length ? state.posts[state.posts.length - 1] : null;
  kpiLatest.textContent = latest ? `${latest.title}` : "-";
}

// -------------------------
// 공통
// -------------------------
function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function renderAll() {
  renderHome();
  renderMembers();
  renderPosts();
}

// 첫 렌더
renderAll();
