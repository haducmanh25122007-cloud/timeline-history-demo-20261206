import { renderPractice } from "./practice.js?v=5.0.0";
import { renderWorkshop } from "./teacher-workshop.js?v=5.0.0";
import { renderAccount, passwordPanel } from "./account.js?v=5.0.0";
import { api } from "./api.js?v=5.0.0";
import * as ui from "./ui.js?v=5.0.0";
import { routes, routeById, dashboardFor } from "./routes.js?v=5.0.0";
import { renderStudent } from "./student.js?v=5.0.0";
import { renderTeacher } from "./teacher.js?v=5.0.0";
import { renderAdmin } from "./admin.js?v=5.0.0";
import { renderMuseum } from "./museum.js?v=5.0.0";
import { renderEditorialHome } from "./home.js?v=5.0.0";
import { initMotion } from "./motion.js?v=5.0.0";
import { renderCurriculum } from "./curriculum.js?v=5.0.0";
import { initAiChat } from "./ai-chat.js?v=5.0.0";
import { renderExamPrep } from "./exam-prep.js?v=5.0.0";

const app = document.querySelector("#app");
const requested =
  location.pathname
    .split("/")
    .pop()
    .replace(/\.html$/, "") || "index";
const page = routeById(requested) ? requested : "404";
const route = routeById(page);
document.body.dataset.page = page;
const e = ui.escape;
const preferenceKey = "timeline-preferences-v1";
let preferences;
try {
  preferences = JSON.parse(localStorage.getItem(preferenceKey) || "{}");
} catch {
  preferences = {};
}

if (!preferences || typeof preferences !== "object" || Array.isArray(preferences)) preferences = {};
preferences.theme = preferences.theme === "light" ? "light" : "dark";
document.addEventListener("timeline:motion-change", (event) => {
  preferences.reducedMotion = !!event.detail?.reducedMotion;
});

function savePreferences() {
  localStorage.setItem(preferenceKey, JSON.stringify(preferences));
  applyPreferences();
}

function applyPreferences() {
  document.documentElement.dataset.theme =
    preferences.theme === "dark" ? "dark" : "light";
  document.documentElement.style.fontSize = preferences.largeText ? "18px" : "";
  document.documentElement.style.setProperty(
    "--content-scale",
    preferences.largeText ? "1.15" : "1",
  );
  document.body.classList.toggle("reduce-motion", !!preferences.reducedMotion);
}

export function navigate(id, params = {}) {
  const target = routeById(id) ? id : "404";
  const url = new URL(`./${target}.html`, location.href);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== null && value !== undefined)
      url.searchParams.set(key, String(value));
  });
  location.assign(url.href);
}

function initials(name) {
  return String(name || "Khách")
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function navLink(id, extra = "") {
  const item = routeById(id);
  const active =
    page === id || (id === "visitor-preview" && page === "student-timeline");
  return `<a class="nav-item ${active ? "active" : ""}" aria-label="${e(item.title)}" title="${e(item.title)}" href="./${id}.html" ${active ? 'aria-current="page"' : ""}>${ui.icon(item.icon, 17)}<span>${e(item.title)}</span>${active ? '<i class="nav-dot"></i>' : extra}</a>`;
}

function shell() {
  const user = api.currentUser();
  const role = user?.role || "guest";
  const guestLinks = [
    "index",
    "museum",
    "curriculum",
    "practice",
    "exam-prep",
    "visitor-preview",
    "student-causality",
    "student-quiz",
    "gallery",
    "notebook",
  ];
  const links =
    role === "guest"
      ? guestLinks
      : ["museum", "practice", "curriculum", "exam-prep", ...routes.filter((item) => item.role === role).map((item) => item.id)];
  const subtitle = {
    guest: "HÀNH TRÌNH KHÁM PHÁ",
    student: "KHÔNG GIAN HỌC TẬP",
    teacher: "KHÔNG GIAN GIẢNG DẠY",
    admin: "QUẢN TRỊ HỆ THỐNG",
  }[role];
  const roleLabel = {
    guest: "Khách tham quan",
    student: "Học sinh",
    teacher: "Giáo viên",
    admin: "Quản trị viên",
  }[role];
  app.innerHTML = `
    <aside id="app-sidebar" class="app-sidebar" aria-label="Điều hướng chính" tabindex="-1">
      <button class="btn-icon sidebar-close" type="button" aria-label="Đóng menu">${ui.icon("close")}</button>
      <a class="brand" href="./index.html" aria-label="TimeLine — Trang chủ">
        <span class="brand-symbol"><svg viewBox="0 0 44 48" fill="none" aria-hidden="true"><path d="M6 40V23a16 16 0 0 1 32 0v17M14 40V23a8 8 0 0 1 16 0v17M22 6v36" stroke="currentColor" stroke-width="1.3"/><circle cx="22" cy="31" r="3.5" fill="currentColor"/><path d="M3 42h38" stroke="currentColor" stroke-width="1.3"/></svg></span>
        <span><span class="brand-name">TimeLine<span style="color:var(--accent)">.</span></span><small class="brand-tagline">Chạm vào dòng lịch sử</small></span>
      </a>
      <hr class="sidebar-divider">
      <button class="sidebar-search" type="button" data-mobile-search>${ui.icon("search", 18)}<span>Tìm kiếm sự kiện</span></button>
      <div class="nav-caption">${subtitle}</div>
      <nav class="nav-items">${links.map((id) => navLink(id, id === "student-quiz" ? '<span class="nav-count">MỚI</span>' : "")).join("")}</nav>
      <div class="nav-caption" style="margin-top:29px">CÙNG TIMELINE</div>
      <nav class="nav-items">${user ? navLink("profile") : navLink("register")}${navLink("about")}${navLink("settings")}</nav>
      <div class="sidebar-bottom">
        <div class="sidebar-note">${ui.icon("leaf", 24)}<strong>Hiểu quá khứ.<br>Viết tương lai.</strong><p>Mỗi sự kiện là một câu chuyện.<br>Mỗi khám phá là một góc nhìn mới.</p><a href="./about.html">Câu chuyện TimeLine ${ui.icon("arrow", 13)}</a></div>
        <div class="sidebar-footer"><i></i><span>BTL-09 · THPT 04</span></div>
      </div>
      <div class="rail-edition" aria-hidden="true"><span>THE LIVING ARCHIVE</span><i></i><span>ED. 03</span></div>
    </aside>
    <button class="nav-scrim" type="button" aria-label="Đóng menu điều hướng" tabindex="-1" hidden></button>
    <div class="app-layout">
      <header class="app-topbar">
        <button class="btn-icon mobile-menu" aria-label="Mở menu" aria-controls="app-sidebar" aria-expanded="false">${ui.icon("menu")}</button>
        <div class="topbar-breadcrumb"><span>Không gian học tập</span>${ui.icon("chevron", 12)}<strong>${e(route.title)}</strong></div>
        <div class="topbar-controls">
          <form class="global-search" role="search">${ui.icon("search", 16)}<input aria-label="Tìm kiếm sự kiện toàn cục" placeholder="Tìm một dấu mốc…" maxlength="100"><kbd>/</kbd></form>
          <button class="demo-trigger" data-account-open aria-label="${user ? 'Bảng điều khiển' : 'Đăng nhập'}" title="${user ? 'Bảng điều khiển' : 'Đăng nhập'}">${ui.icon(user ? 'layout' : 'login', 14)}<span>${user ? 'Tổng quan' : 'Đăng nhập'}</span></button>
          <button class="motion-toggle" type="button" data-motion-toggle aria-pressed="false" aria-label="Giảm chuyển động" title="Bật hoặc giảm chuyển động">${ui.icon("sparkles", 14)}<span data-motion-label>Chuyển động</span></button>
          <span class="topbar-separator"></span>
          <button class="btn-icon" data-theme-toggle aria-label="Đổi chế độ sáng tối">${ui.icon(preferences.theme === "dark" ? "sun" : "moon", 18)}</button>
          <a class="btn-icon notification-btn" href="./notifications.html" aria-label="Thông báo">${ui.icon("bell", 18)}</a>
          <button class="profile-trigger" data-profile-menu aria-label="${e(user ? user.name + " — " + roleLabel : "Tài khoản và vai trò")}"><span class="avatar">${e(initials(user?.name))}</span>${ui.icon("down", 12)}</button>
        </div>
      </header>
      <main id="main-content" class="main-content" tabindex="-1"></main>
    </div>`;
  const menuButton = document.querySelector(".mobile-menu");
  const sidebar = document.querySelector(".app-sidebar");
  const appLayout = document.querySelector(".app-layout");
  const navScrim = document.querySelector(".nav-scrim");
  const mobileNavigation = window.matchMedia("(max-width:760px)");
  const setNavigationOpen = (open, restore = true) => {
    const wasOpen = document.body.classList.contains("nav-open");
    const opened = Boolean(open && mobileNavigation.matches);
    document.body.classList.toggle("nav-open", opened);
    menuButton.setAttribute("aria-expanded", String(opened));
    menuButton.setAttribute("aria-label", opened ? "Đóng menu" : "Mở menu");
    navScrim.hidden = !opened;
    appLayout.inert = opened;
    sidebar.inert = mobileNavigation.matches && !opened;
    if (opened) {
      sidebar.setAttribute("role", "dialog");
      sidebar.setAttribute("aria-modal", "true");
      sidebar.querySelector(".sidebar-close").focus();
    } else {
      sidebar.removeAttribute("role");
      sidebar.removeAttribute("aria-modal");
      if (restore && wasOpen) menuButton.focus();
    }
  };
  menuButton.onclick = () => setNavigationOpen(!document.body.classList.contains("nav-open"));
  sidebar.querySelector(".sidebar-close").onclick = () => setNavigationOpen(false);
  navScrim.onclick = () => setNavigationOpen(false);
  sidebar.querySelector("[data-mobile-search]").onclick = () => {
    setNavigationOpen(false);
    openSearchPrompt();
  };
  sidebar.addEventListener("keydown", (event) => {
    if (event.key !== "Tab" || !document.body.classList.contains("nav-open")) return;
    const controls = [...sidebar.querySelectorAll('a[href],button:not(:disabled),[tabindex="0"]')]
      .filter((element) => element.getClientRects().length);
    const first = controls[0];
    const last = controls.at(-1);
    if ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  });
  mobileNavigation.addEventListener("change", () => setNavigationOpen(false, false));
  setNavigationOpen(false, false);
  document.addEventListener("click", (event) => {
    if (
      document.body.classList.contains("nav-open") &&
      !event.target.closest(".app-sidebar,.mobile-menu")
    ) {
      setNavigationOpen(false);
    }
  });
  document.querySelector("[data-account-open]").onclick = openAccount;
  document.querySelector("[data-profile-menu]").onclick = () => {
    if (!user) return openAccount();
    const dialog = ui.modal("Tài khoản của bạn",
      `<div class="row"><span class="avatar">${e(initials(user.name))}</span><div><strong>${e(user.name)}</strong>
      <div class="muted tiny">${e(user.email)} · ${roleLabel}</div></div></div>
      <div class="dialog-actions"><a class="btn btn-secondary" href="./profile.html">Hồ sơ cá nhân</a>
      <button class="btn btn-primary" data-logout>Đăng xuất</button></div>`);
    dialog.querySelector("[data-logout]").onclick = async event => {
      const button = event.currentTarget;
      button.disabled = true;
      try { await api.logout(); location.replace("./index.html"); }
      catch (error) { button.disabled = false; ui.toast(error.message,"error"); }
    };
  };
  document.querySelector("[data-theme-toggle]").onclick = () => {
    preferences.theme = preferences.theme === "dark" ? "light" : "dark";
    savePreferences();
    document.querySelector("[data-theme-toggle]").innerHTML = ui.icon(
      preferences.theme === "dark" ? "sun" : "moon",
      18,
    );
    ui.toast(
      preferences.theme === "dark"
        ? "Đã chuyển sang không gian đọc buổi tối"
        : "Đã chuyển sang chế độ ban ngày",
    );
  };
  const searchForm = document.querySelector(".global-search");
  searchForm.onsubmit = (event) => {
    event.preventDefault();
    openGlobalSearch(searchForm.querySelector("input").value);
  };
  document.addEventListener("keydown", (event) => {
    if (
      event.key === "/" &&
      !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)
    ) {
      event.preventDefault();
      if (mobileNavigation.matches) openSearchPrompt();
      else searchForm.querySelector("input").focus();
    }
    if (event.key === "Escape") setNavigationOpen(false);
  });
  return document.querySelector("#main-content");
}

function openAccount() {
  const user = api.currentUser();
  navigate(user ? dashboardFor(user.role) : "login");
}

function openSearchPrompt() {
  const dialog = ui.modal(
    "Tìm kiếm sự kiện",
    `<form class="mobile-search-form"><label for="mobile-global-search">Tên sự kiện, năm hoặc địa điểm</label><input id="mobile-global-search" class="search-input" type="search" autocomplete="off" minlength="2" maxlength="100" required placeholder="Ví dụ: 1945, Ai Cập, ASEAN…"><button class="btn btn-primary" type="submit">${ui.icon("search", 18)} Tìm dấu mốc</button></form>`,
  );
  const input = dialog.querySelector("input");
  dialog.querySelector("form").onsubmit = (event) => {
    event.preventDefault();
    openGlobalSearch(input.value);
  };
  input.focus();
}

async function openGlobalSearch(query) {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    ui.toast("Nhập ít nhất 2 ký tự để tìm kiếm.", "error");
    return;
  }
  const dialog = ui.modal(
    `Dấu mốc liên quan đến “${trimmed}”`,
    '<div class="loading-state"><div class="skeleton skeleton-card"></div></div>',
  );
  try {
    const events = await api.list("events");
    const normalize = (value) =>
      String(value)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .toLowerCase();
    const keyword = normalize(trimmed);
    const matches = events
      .filter((item) =>
        normalize(
          [item.name, item.year, item.location, item.description].join(" "),
        ).includes(keyword),
      )
      .slice(0, 18);
    dialog.querySelector(".dialog-content").innerHTML = matches.length
      ? `<p class="muted tiny">${matches.length} dấu mốc phù hợp · Mở trong trục thời gian</p><div class="search-results">${matches.map((item) => `<a class="search-result" href="./${api.currentUser() ? "student-timeline" : "visitor-preview"}.html?event=${encodeURIComponent(item.id)}"><div><h3>${e(item.name)}</h3><small>${e(item.location || "Dấu mốc lịch sử")}</small></div><span>${e(item.year)}</span></a>`).join("")}</div>`
      : ui.empty(
          "Chưa tìm thấy dấu mốc",
          "Thử một tên sự kiện, năm hoặc địa điểm khác.",
        );
  } catch (error) {
    dialog.querySelector(".dialog-content").innerHTML = ui.empty(
      "Chưa tải được kết quả",
      error.message,
    );
  }
}

function heading(
  title,
  subtitle,
  eyebrow = "KHÔNG GIAN TIMELINE",
  actions = "",
) {
  return `<div class="page-heading"><div><div class="eyebrow">${e(eyebrow)}</div><h1>${e(title)}</h1><p>${e(subtitle)}</p></div>${actions}</div>`;
}


function authArtwork() {
  return `<aside class="auth-art"><div class="eyebrow">TIMELINE · HỌC ĐỂ HIỂU</div><h2>Quá khứ mở ra<br>những góc nhìn mới.</h2><p>Học lịch sử bằng sự tò mò, qua những câu chuyện có mối liên hệ với nhau.</p><img src="./assets/heritage.svg" alt="Minh họa cổng thành Việt Nam"></aside>`;
}

async function renderProfile(root) {
  const user = api.currentUser();
  if (!user) return renderAccess(root);
  root.innerHTML =
    heading(
      "Hồ sơ cá nhân",
      "Một chút thông tin để hành trình mang dấu ấn của bạn.",
    ) +
    `<div class="card" style="padding:0;overflow:hidden"><div class="profile-cover"></div><div class="profile-summary"><span class="avatar">${e(initials(user.name))}</span><div><h2>${e(user.name)}</h2><div class="row">${ui.badge(user.role)}<span class="muted tiny">${e(user.className || "TimeLine Explorer")}</span></div></div></div><form id="profile-form" style="padding:30px"><div class="form-grid"><div class="form-field"><label for="profile-name">Tên hiển thị</label><input id="profile-name" name="name" value="${e(user.name)}" required minlength="2" maxlength="60"></div><div class="form-field"><label for="profile-email">Email</label><input id="profile-email" type="email" value="${e(user.email || "")}" disabled><small>Liên hệ quản trị viên để thay đổi email, vai trò hoặc lớp.</small></div><div class="form-field"><label for="profile-class">Lớp học</label><input id="profile-class" readonly name="className" value="${e(user.className || "")}" maxlength="20"></div><div class="form-field"><label for="profile-interest">Điều bạn muốn khám phá</label><input id="profile-interest" name="interest" value="${e(user.interest || "")}" maxlength="120" placeholder="Ví dụ: lịch sử Việt Nam cận đại"></div></div><div class="form-field"><label for="profile-bio">Một vài dòng giới thiệu</label><textarea id="profile-bio" name="bio" maxlength="500" placeholder="Điều gì khiến bạn yêu thích lịch sử?">${e(user.bio || "")}</textarea></div><div class="form-actions"><button type="reset" class="btn btn-secondary">Hoàn tác</button><button class="btn btn-primary">Lưu thay đổi ${ui.icon("check", 16)}</button></div></form></div>`;
  passwordPanel(root);
  root.querySelector("#profile-form").onsubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name")).trim();
    if (name.length < 2)
      return ui.toast("Tên hiển thị cần ít nhất 2 ký tự.", "error");
    try {
      await api.update("users", user.id, {
        name,
        className: String(data.get("className")).trim(),
        interest: String(data.get("interest")).trim(),
        bio: String(data.get("bio")).trim(),
      });
      ui.toast("Đã lưu hồ sơ.");
      await renderProfile(root);
    } catch (error) {
      ui.toast(error.message, "error");
    }
  };
}

async function renderSettings(root) {
  root.innerHTML =
    heading(
      "Để TimeLine hợp với bạn hơn",
      "Tùy chỉnh cách đọc và quản lý dữ liệu cá nhân.",
      "CÀI ĐẶT TRẢI NGHIỆM",
    ) +
    `<div class="grid-2"><section class="card"><h2 style="font:23px TimelineSerif, Georgia,serif">Không gian học tập</h2><div class="settings-row"><div><strong>Giao diện</strong><p>Chọn nền giấy ban ngày hoặc không gian đọc buổi tối.</p></div><select id="setting-theme" aria-label="Chế độ giao diện"><option value="light">Ban ngày</option><option value="dark">Buổi tối</option></select></div><div class="settings-row"><div><strong>Chuyển động nhẹ nhàng</strong><p>Giảm hoạt ảnh khi bạn cần tập trung vào nội dung.</p></div><input id="setting-motion" type="checkbox" aria-label="Giảm chuyển động" ${preferences.reducedMotion ? "checked" : ""}></div><div class="settings-row"><div><strong>Chữ lớn dễ đọc</strong><p>Tăng cỡ chữ nội dung, biểu mẫu và văn bản học liệu.</p></div><input id="setting-text" type="checkbox" aria-label="Tăng kích thước chữ" ${preferences.largeText ? "checked" : ""}></div><div class="settings-row"><div><strong>Âm thanh học tập</strong><p>TimeLine giữ không gian yên tĩnh. Không tự phát âm thanh.</p></div>${ui.icon("leaf", 24)}</div></section><section class="card"><h2 style="font:23px TimelineSerif, Georgia,serif">Tài khoản và dữ liệu</h2>
      <p class="muted tiny">Tài khoản, bài tập, điểm quiz, tiến độ sự kiện và sổ tay được lưu trên máy chủ. Cài đặt đọc, đề tự luyện, phiếu thực hành và nháp tự lưu nằm trên thiết bị này.</p>
      <div class="settings-row"><a class="btn btn-secondary" href="${api.currentUser() ? './profile.html' : './login.html'}">${api.currentUser() ? 'Hồ sơ và mật khẩu' : 'Đăng nhập'}</a></div>
      <div class="settings-row" id="old-backup" hidden><div><strong>Dữ liệu phiên bản cũ</strong><p>Tải bản sao lưu trên thiết bị này. Dữ liệu cũ không được chuyển lên máy chủ.</p></div><button id="legacy-export" class="btn btn-secondary btn-small">Tải bản sao</button></div></section></div>`;
  try {
    const legacy = localStorage.getItem('timeline-demo-database-v1');
    const notes = localStorage.getItem('timeline.study.notes.v1');
    if (legacy || notes) {
      root.querySelector('#old-backup').hidden = false;
      root.querySelector('#legacy-export').onclick = () => ui.downloadJSON({legacy, notes}, 'timeline-cu.json');
    }
  } catch { /* Storage may be disabled. Server accounts still work. */ }
  root.querySelector("#setting-theme").value = preferences.theme || "light";
  root.querySelector("#setting-theme").onchange = (event) => {
    preferences.theme = event.target.value;
    savePreferences();
    ui.toast("Đã lưu lựa chọn giao diện.");
  };
  root.querySelector("#setting-motion").onchange = (event) => {
    preferences.reducedMotion = event.target.checked;
    savePreferences();
  };
  root.querySelector("#setting-text").onchange = (event) => {
    preferences.largeText = event.target.checked;
    savePreferences();
  };
}

async function renderNotifications(root) {
  const user = api.currentUser();
  const notifications = user
    ? (await api.list("notifications")).filter(
        (item) =>
          !item.userId || item.userId === user.id || item.userId === "all",
      )
    : [];
  const unread = notifications.filter((item) => !item.read).length;
  root.innerHTML =
    heading(
      "Những điều mới trên hành trình",
      `${unread} thông báo chưa đọc · cập nhật theo tài khoản`,
      "HỘP THÔNG BÁO",
      '<button class="btn btn-secondary" id="read-all">Đánh dấu tất cả đã đọc</button>',
    ) +
    `<section class="card" style="padding:0">${notifications.length ? notifications.map((item) => `<article class="notice-item ${item.read ? "" : "unread"}"><span class="notice-icon">${ui.icon(item.type === "assignment" ? "file" : "bell", 20)}</span><div style="flex:1"><h3>${e(item.title)}</h3><p>${e(item.message || item.body || "")}</p><small>${ui.formatDate(item.createdAt)}</small>${user.role === 'student' ? '<p><a class="text-link" href="./student-submission.html">Xem bài tập</a></p>' : ''}</div><button class="btn-icon" data-notice="${e(item.id)}" ${item.read ? "disabled" : ""} aria-label="Đánh dấu thông báo ${e(item.title)} đã đọc">${ui.icon("check", 16)}</button></article>`).join("") : ui.empty("Hộp thư đang yên tĩnh", user ? "Những thông báo mới sẽ xuất hiện tại đây." : "Đăng nhập để xem thông báo.", !user ? '<button class="btn btn-primary" data-notice-account>Đăng nhập</button>' : "")}</section>`;
  root
    .querySelector("[data-notice-account]")
    ?.addEventListener("click", openAccount);
  root.querySelectorAll("[data-notice]").forEach(
    (button) =>
      (button.onclick = async () => {
        try {
          await api.update("notifications", button.dataset.notice, {
            read: true,
          });
          await renderNotifications(root);
        } catch (error) {
          ui.toast(error.message, "error");
        }
      }),
  );
  root.querySelector("#read-all").disabled = unread === 0;
  root.querySelector("#read-all").onclick = async () => {
    try {
      await Promise.all(
        notifications
          .filter((item) => !item.read)
          .map((item) => api.update("notifications", item.id, { read: true })),
      );
      ui.toast("Đã đánh dấu tất cả thông báo.");
      await renderNotifications(root);
    } catch (error) {
      ui.toast(error.message, "error");
    }
  };
}

function renderAbout(root) {
  root.innerHTML = `<section class="about-hero"><div class="eyebrow">BTL-09 · CSE122 · LỊCH SỬ THPT</div><h1>Học quá khứ.<br>Hiểu hiện tại.<br>Mở tương lai.</h1><p>TimeLine kết nối sự kiện, bối cảnh và ý nghĩa để lịch sử trở thành một hành trình khám phá có thể chạm vào.</p><button class="btn btn-primary" data-about-account>Mở không gian của bạn ${ui.icon("arrow", 16)}</button></section><div class="grid-3"><article class="card"><div class="feature-icon">${ui.icon("timeline")}</div><h3>Nhìn thấy dòng chảy</h3><p class="muted tiny">Kéo và phóng to trục thời gian, đặt sự kiện trong mạch diễn biến thay vì học các mốc rời rạc.</p></article><article class="card"><div class="feature-icon">${ui.icon("network")}</div><h3>Hiểu những kết nối</h3><p class="muted tiny">Sơ đồ nhân quả cho phép truy vết một chuỗi sự kiện và thảo luận mối liên hệ. Mũi tên là mô hình sư phạm, không khẳng định nguyên nhân duy nhất.</p></article><article class="card"><div class="feature-icon">${ui.icon("sparkles")}</div><h3>Nhớ qua thực hành</h3><p class="muted tiny">Quiz có giải thích, sổ tay cá nhân và phản hồi bài làm giúp người học tự kiểm tra cách hiểu của mình.</p></article></div><div class="grid-2" style="margin-top:23px"><section class="card"><h2 style="font:23px TimelineSerif, Georgia,serif">Từ yêu cầu đến trải nghiệm</h2><p class="muted tiny">Ứng dụng nhiều trang, 4 vai trò, tài khoản và bài nộp được lưu trên máy chủ. Trợ lý AI giúp giải thích và ôn tập khi có kết nối. Câu hỏi và lịch sử hội thoại được gửi đến nhà cung cấp AI khi bạn chọn gửi; hãy đối chiếu nguồn trước khi sử dụng.</p><div class="stack" style="font-size:12px;margin-top:20px"><div class="row">${ui.icon("check", 16)}Trục thời gian, sơ đồ nhân quả, gallery và quiz</div><div class="row">${ui.icon("check", 16)}CRUD sự kiện, thời kỳ, timeline, tài khoản</div><div class="row">${ui.icon("check", 16)}Giao bài qua liên kết → nhận phiếu → đọc kết quả → nhận xét</div><div class="row">${ui.icon("check", 16)}Tải, rỗng, lỗi, quyền truy cập và responsive</div></div></section><section class="card"><h2 style="font:23px TimelineSerif, Georgia,serif">Ghi chú học thuật & dữ liệu</h2><p class="muted tiny">Nội dung lịch sử được biên soạn rút gọn để minh họa giao diện. Kiểm chứng lại với SGK, tư liệu gốc và hướng dẫn của giáo viên trước khi dùng cho kiểm tra chính thức.</p><p class="muted tiny">Tranh SVG là minh họa do dự án dựng, không phải ảnh tư liệu gốc. Các mối liên hệ trong sơ đồ dùng để gợi thảo luận, không thay thế phân tích đa nguyên nhân.</p><p class="muted tiny">Đăng nhập để đồng bộ bài tập, điểm và sổ tay. Với Phiếu thực hành, học sinh mở liên kết, làm bài và tự chuyển phiếu cho giáo viên. Mã nguồn và tài liệu có hỗ trợ AI.</p></section></div><section class="card" style="margin-top:23px"><div class="section-heading" style="margin-top:0"><h2>Bản đồ các màn hình</h2><span class="pill">${routes.length} trang HTML</span></div><div class="screen-list">${routes
    .filter((item) => !["403", "404"].includes(item.id))
    .map(
      (item) =>
        `<a href="./${item.id}.html">${ui.icon(item.icon, 16)}${e(item.title)}<small class="muted" style="margin-left:auto">${e(item.role)}</small></a>`,
    )
    .join("")}</div></section>`;
  root.querySelector("[data-about-account]").onclick = openAccount;
}

function renderAccess(root, code = "403") {
  const missing = code === "404";
  root.innerHTML = `<section class="error-hero"><span class="error-code">${code}</span><div class="eyebrow">MỘT KHOẢNG DỪNG TRÊN HÀNH TRÌNH</div><h1>${missing ? "Trang sử này chưa được tìm thấy." : "Góc nhìn này dành cho một vai trò khác."}</h1><p>${missing ? "Đường dẫn có thể đã thay đổi. Hãy trở lại trang khám phá và chọn một dấu mốc mới." : "Đăng nhập bằng tài khoản có quyền truy cập hoặc trở về trang của bạn."}</p><div class="row"><a href="./index.html" class="btn btn-secondary">Về trang khám phá</a><button class="btn btn-primary" data-access-account>${api.currentUser() ? "Về bảng điều khiển" : "Đăng nhập"} ${ui.icon("arrow", 15)}</button></div></section>`;
  root.querySelector("[data-access-account]").onclick = openAccount;
}

function loading(root) {
  root.innerHTML =
    '<div class="loading-state" role="status" aria-label="Đang tải nội dung"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-hero"></div><div class="grid-3"><div class="skeleton skeleton-card"></div><div class="skeleton skeleton-card"></div><div class="skeleton skeleton-card"></div></div><span class="muted tiny">Đang nối những dấu mốc…</span></div>';
}

async function render(root) {
  const user = api.currentUser();
  const privatePage = ["teacher", "admin"].includes(route.role) ||
    ["student-dashboard", "student-submission", "notebook"].includes(page);
  if (privatePage && user?.role !== route.role) return renderAccess(root);
  const ctx = { root, api, ui, navigate };
  if (page === "index") await renderEditorialHome(ctx);
  else if (page === "practice") await renderPractice(ctx);
  else if (page === "teacher-workshop") await renderWorkshop(ctx);
  else if (page === "museum") await renderMuseum(ctx);
  else if (page === "curriculum") await renderCurriculum(ctx);
  else if (page === "exam-prep") await renderExamPrep(ctx);
  else if (["login", "register", "forgot-password"].includes(page))
    renderAccount(root, page, authArtwork());
  else if (page === "profile") await renderProfile(root);
  else if (page === "settings") await renderSettings(root);
  else if (page === "notifications") await renderNotifications(root);
  else if (page === "about") renderAbout(root);
  else if (["403", "404"].includes(page)) renderAccess(root, page);
  else if (page.startsWith("teacher-")) {
    await renderTeacher(page, ctx);
  }
  else if (page.startsWith("admin-")) await renderAdmin(page, ctx);
  else await renderStudent(page, ctx);
}

async function boot() {
  applyPreferences();
  try {
    await api.init();
    const root = shell();
    loading(root);
    try {
      await render(root);
      root.querySelectorAll(".manage-stats > *, .insights-metrics > article, .study-gallery-tile, .study-quiz-benefits > article").forEach((element, index) => {
        if (index < 40) element.setAttribute("data-reveal", "");
      });
      initMotion(document);
      initAiChat({api,ui});
    } catch (error) {
      root.innerHTML =
        heading(
          "Kết nối dữ liệu cần một chút trợ giúp",
          "Chưa thể tải nội dung ở lần thử này.",
        ) +
        ui.empty(
          "Chưa tải được những trang sử",
          error.message,
          '<button class="btn btn-primary" data-retry>Thử lại</button><a class="btn btn-secondary" href="./settings.html">Cài đặt dữ liệu</a>',
        );
      root.querySelector("[data-retry]").onclick = () => {
        location.reload();
      };
    }
  } catch (error) {
    app.innerHTML = `<div class="boot-screen"><h1>TimeLine</h1><p>${e(error.message)}</p><button class="btn btn-primary" id="boot-retry">Thử kết nối lại</button></div>`;
    document.querySelector("#boot-retry").onclick = () => location.reload();
  }
}

window.addEventListener("pageshow",event => {
  if (event.persisted && (api.currentUser() || ["login","register","forgot-password"].includes(page))) location.reload();
});
boot();
