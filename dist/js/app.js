import { api } from "./api.js";
import * as ui from "./ui.js";
import { routes, routeById, dashboardFor } from "./routes.js";
import { renderStudent } from "./student.js";
import { renderTeacher } from "./teacher.js";
import { renderAdmin } from "./admin.js";

const app = document.querySelector("#app");
const requested =
  location.pathname
    .split("/")
    .pop()
    .replace(/\.html$/, "") || "index";
const page = routeById(requested) ? requested : "404";
const route = routeById(page);
const e = ui.escape;
const preferenceKey = "timeline-preferences-v1";
const credentialKey = "timeline-local-credentials-v1";
let preferences;
try {
  preferences = JSON.parse(localStorage.getItem(preferenceKey) || "{}");
} catch {
  preferences = {};
}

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
  return `<a class="nav-item ${active ? "active" : ""}" href="./${id}.html" ${active ? 'aria-current="page"' : ""}>${ui.icon(item.icon, 17)}<span>${e(item.title)}</span>${active ? '<i class="nav-dot"></i>' : extra}</a>`;
}

function shell() {
  const user = api.currentUser();
  const role = user?.role || "guest";
  const guestLinks = [
    "index",
    "visitor-preview",
    "student-causality",
    "student-quiz",
    "gallery",
    "notebook",
  ];
  const links =
    role === "guest"
      ? guestLinks
      : routes.filter((item) => item.role === role).map((item) => item.id);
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
    <aside class="app-sidebar" aria-label="Điều hướng chính">
      <a class="brand" href="./index.html" aria-label="TimeLine — Trang chủ">
        <span class="brand-symbol">${ui.icon("timeline", 35)}</span>
        <span><span class="brand-name">TimeLine<span style="color:var(--accent)">.</span></span><small class="brand-tagline">Chạm vào dòng lịch sử</small></span>
      </a>
      <hr class="sidebar-divider">
      <div class="nav-caption">${subtitle}</div>
      <nav class="nav-items">${links.map((id) => navLink(id, id === "student-quiz" ? '<span class="nav-count">MỚI</span>' : "")).join("")}</nav>
      <div class="nav-caption" style="margin-top:29px">CÙNG TIMELINE</div>
      <nav class="nav-items">${navLink("about")}${navLink("settings")}</nav>
      <div class="sidebar-bottom">
        <div class="sidebar-note">${ui.icon("leaf", 24)}<strong>Hiểu quá khứ.<br>Viết tương lai.</strong><p>Mỗi sự kiện là một câu chuyện.<br>Mỗi khám phá là một góc nhìn mới.</p><a href="./about.html">Câu chuyện TimeLine ${ui.icon("arrow", 13)}</a></div>
        <div class="sidebar-footer"><i></i><span>BTL-09 · Bản trải nghiệm 1.0</span></div>
      </div>
    </aside>
    <div class="app-layout">
      <header class="app-topbar">
        <button class="btn-icon mobile-menu" aria-label="Mở menu" aria-expanded="false">${ui.icon("menu")}</button>
        <div class="topbar-breadcrumb"><span>Không gian học tập</span>${ui.icon("chevron", 12)}<strong>${e(route.title)}</strong></div>
        <div class="topbar-controls">
          <form class="global-search" role="search">${ui.icon("search", 16)}<input aria-label="Tìm kiếm sự kiện toàn cục" placeholder="Tìm một dấu mốc…" maxlength="100"><kbd>/</kbd></form>
          <button class="demo-trigger" data-demo-open title="Chọn vai trò trải nghiệm">${ui.icon("bolt", 11)}<span>Bản demo</span>${ui.icon("down", 11)}</button>
          <span class="topbar-separator"></span>
          <button class="btn-icon" data-theme-toggle aria-label="Đổi chế độ sáng tối">${ui.icon(preferences.theme === "dark" ? "sun" : "moon", 18)}</button>
          <a class="btn-icon notification-btn" href="./notifications.html" aria-label="Thông báo">${ui.icon("bell", 18)}</a>
          <button class="profile-trigger" data-profile-menu aria-label="${e(user ? user.name + " — " + roleLabel : "Tài khoản và vai trò")}"><span class="avatar">${e(initials(user?.name))}</span>${ui.icon("down", 12)}</button>
        </div>
      </header>
      <main id="main-content" class="main-content" tabindex="-1"></main>
    </div>`;
  document.querySelector(".mobile-menu").onclick = (event) => {
    const opened = document.body.classList.toggle("nav-open");
    event.currentTarget.setAttribute("aria-expanded", String(opened));
  };
  document.addEventListener("click", (event) => {
    if (
      document.body.classList.contains("nav-open") &&
      !event.target.closest(".app-sidebar,.mobile-menu")
    ) {
      document.body.classList.remove("nav-open");
      document
        .querySelector(".mobile-menu")
        .setAttribute("aria-expanded", "false");
    }
  });
  document.querySelector("[data-demo-open]").onclick = openRolePicker;
  document.querySelector("[data-profile-menu]").onclick = () => {
    if (!user) return openRolePicker();
    const dialog = ui.modal(
      "Tài khoản của bạn",
      `<div class="row"><span class="avatar">${e(initials(user.name))}</span><div><strong>${e(user.name)}</strong><div class="muted tiny">${e(user.email || "")} · ${roleLabel}</div></div></div><div class="dialog-actions"><a class="btn btn-secondary" href="./profile.html">Hồ sơ cá nhân</a><button class="btn btn-secondary" data-change-role>Đổi vai trò demo</button><button class="btn btn-primary" data-logout>Đăng xuất</button></div>`,
    );
    dialog.querySelector("[data-change-role]").onclick = openRolePicker;
    dialog.querySelector("[data-logout]").onclick = () => {
      api.logout();
      navigate("index");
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
      searchForm.querySelector("input").focus();
    }
    if (event.key === "Escape") document.body.classList.remove("nav-open");
  });
  return document.querySelector("#main-content");
}

async function chooseRole(role) {
  const id = `${role}-1`;
  const users = await api.list("users");
  const available = users.filter(
    (item) =>
      item.role === role &&
      !["archived", "disabled", "inactive"].includes(item.status),
  );
  const user = available.find((item) => item.id === id) || available[0];
  if (!user) {
    ui.toast(
      "Không tìm thấy tài khoản mẫu. Hãy đặt lại dữ liệu trong Cài đặt.",
      "error",
    );
    return;
  }
  api.setUser(user.id);
  navigate(dashboardFor(role));
}

function openRolePicker() {
  const dialog = ui.modal(
    "Chọn một góc nhìn",
    `
    <p class="muted" style="font-size:12px;margin-bottom:22px">Trải nghiệm toàn bộ hành trình với tài khoản mẫu. Dữ liệu chỉ thay đổi trong trình duyệt của bạn.</p>
    <div class="role-options">
      <button class="role-option" data-role="student">${ui.icon("book", 29)}<strong>Học sinh</strong><small>Khám phá · Ôn luyện · Bài tập</small></button>
      <button class="role-option" data-role="teacher">${ui.icon("users", 29)}<strong>Giáo viên</strong><small>Biên soạn · Giao bài · Phản hồi</small></button>
      <button class="role-option" data-role="admin">${ui.icon("settings", 29)}<strong>Quản trị viên</strong><small>Tài khoản · Nội dung · Cấu hình</small></button>
    </div>
    <div class="demo-notice" style="margin-top:23px;margin-bottom:0">${ui.icon("info", 17)}<span>Đây là bản mô phỏng Frontend theo đề BTL-09. Không kết nối tài khoản trường, không gửi bài lên hệ thống học tập.</span></div>
    <div class="dialog-actions"><a class="text-link" href="./login.html">Đăng nhập bằng biểu mẫu ${ui.icon("arrow", 15)}</a></div>`,
  );
  dialog.querySelectorAll("[data-role]").forEach(
    (button) =>
      (button.onclick = async () => {
        button.disabled = true;
        try {
          await chooseRole(button.dataset.role);
        } catch (error) {
          button.disabled = false;
          ui.toast(error.message, "error");
        }
      }),
  );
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

async function renderHome(root) {
  const [periods, events, progress] = await Promise.all([
    api.list("periods"),
    api.list("events"),
    api.list("progress"),
  ]);
  const user = api.currentUser();
  const student = user?.role === "student" ? user : null;
  const mine = progress.filter(
    (item) => item.userId === (student?.id || "student-1") && item.completed,
  );
  const percent = events.length
    ? Math.round((mine.length / events.length) * 100)
    : 0;
  const choices = ["p2", "p4", "p5"]
    .map((id) => periods.find((item) => item.id === id))
    .filter(Boolean);
  const featured = choices.length === 3 ? choices : periods.slice(0, 3);
  const eraArt = [
    "./assets/heritage.svg",
    "./assets/archive.svg",
    "./assets/heritage.svg",
  ];
  const sampleMilestones = [1858, 1930, 1945, 1954]
    .map((year) => events.find((item) => item.year === year))
    .filter(Boolean);
  const today = new Intl.DateTimeFormat("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date());
  root.innerHTML = `
    <div class="page-heading home-intro"><div><h1>Mỗi ngày, một <em>khám phá mới.</em></h1><p>Đi qua những dấu mốc, kết nối những câu chuyện. Hành trình lịch sử bắt đầu từ đây.</p></div><div class="date-label">${ui.icon("calendar", 13)}${e(today)}</div></div>
    <section class="hero-grid" aria-label="Bắt đầu hành trình">
      <div class="hero-card">
        <img class="hero-art" src="./assets/heritage.svg" alt="Minh họa kiến trúc cổng thành Việt Nam giữa cảnh sắc xanh rêu">
        <span class="hero-label"><i></i>HỌC LỊCH SỬ THEO CÁCH CỦA BẠN</span>
        <h2>Lịch sử không chỉ<br>là những <em>con số.</em></h2>
        <p>Đó là những câu chuyện đã làm nên chúng ta.<br>Khám phá, kết nối và sống cùng những<br>thời khắc định hình đất nước.</p>
        <div class="row"><a class="btn btn-primary" href="./visitor-preview.html">Bắt đầu khám phá ${ui.icon("arrow", 14)}</a><button class="btn btn-ghost" data-home-intro>${ui.icon("play", 16)}Cách TimeLine hoạt động</button></div>
        <div class="hero-meta"><span>${ui.icon("timeline", 12)}${periods.length} giai đoạn lịch sử</span><span>·</span><span>${ui.icon("book", 12)}${events.length}+ dấu mốc đáng nhớ</span><span>·</span><span>${ui.icon("heart", 11)}Học để hiểu</span></div>
        <span class="hero-year" aria-hidden="true">Việt Nam</span>
      </div>
      <div class="journey-card">
        <div class="journey-head">${ui.icon("leaf", 17)}Hành trình ${student ? "của bạn" : "học tập mẫu"}</div>
        <p>${student ? e(student.name) : "Một chút mỗi ngày, hiểu thêm lịch sử."}</p>
        <div class="journey-ring"><svg viewBox="0 0 124 124" aria-label="${percent}% dấu mốc đã học"><circle class="ring-bg" cx="62" cy="62" r="52"/><circle class="ring-value" cx="62" cy="62" r="52" style="stroke-dashoffset:${326.7 * (1 - percent / 100)}"/></svg><div><strong>${percent}<span style="font-size:16px">%</span></strong><small>dấu mốc đã khám phá</small></div></div>
        <div class="journey-stats"><div><strong>${mine.length.toString().padStart(2, "0")}</strong><small>sự kiện đã học</small></div><div><strong>${periods.length.toString().padStart(2, "0")}</strong><small>giai đoạn chờ bạn</small></div></div>
        <button class="btn" data-home-continue>Tiếp tục hành trình ${ui.icon("arrow", 13)}</button>
      </div>
    </section>
    <section aria-labelledby="periods-title">
      <div class="section-heading"><div><h2 id="periods-title">Những chương sử đang chờ bạn</h2><p>Từ những bước chuyển mình đến những trang sử hào hùng.</p></div><a class="text-link" href="./visitor-preview.html">Tất cả giai đoạn ${ui.icon("arrow", 14)}</a></div>
      <div class="period-grid">${featured
        .map((period, index) => {
          const count = events.filter(
            (item) => item.periodId === period.id,
          ).length;
          return `<a href="./visitor-preview.html?period=${encodeURIComponent(period.id)}" class="period-card"><div class="period-image period-thumb-${index + 1}"><img src="${eraArt[index]}" alt="Tranh minh họa giai đoạn ${e(period.name)}" loading="lazy"><span class="pill">LỊCH SỬ VIỆT NAM</span><span>${e(period.startYear)} — ${e(period.endYear)}</span></div><div class="period-card-content"><h3>${e(
            period.name
              .replace(/^Lịch sử Việt Nam\s*/i, "")
              .replace(/\d{4}\s*[–—-]\s*\d{4}/, "")
              .replace(/^[\s:(–—-]+|[\s:)–—-]+$/g, "") || period.name,
          )}</h3><p>${e(index === 0 ? "Những chuyển biến trong dòng chảy dân tộc" : index === 1 ? "Khát vọng độc lập và bước ngoặt lịch sử" : "Ý chí dân tộc và những dấu mốc vẻ vang")}</p><div class="period-card-footer"><span class="row">${ui.icon("timeline", 12)}${count} sự kiện</span><span>Khám phá ${ui.icon("arrow", 12)}</span></div></div></a>`;
        })
        .join("")}</div>
    </section>
    <div class="home-bottom">
      <section class="card" aria-labelledby="milestone-title" style="padding:20px 23px"><div class="section-heading"><h2 id="milestone-title">Dòng chảy những dấu mốc</h2><a class="text-link" href="./visitor-preview.html">Mở trục thời gian ${ui.icon("arrow", 13)}</a></div><div class="mini-timeline">${sampleMilestones.map((item, index) => `<button class="mini-milestone ${index === 2 ? "active" : ""}" data-milestone="${e(item.id)}"><strong>${e(item.year)}</strong><i></i><span>${e(item.name)}</span></button>`).join("")}</div></section>
      <section class="card daily-card"><div class="eyebrow">${ui.icon("sparkles", 13)}THỬ THÁCH HÔM NAY</div><h3>Bạn nhớ được bao nhiêu<br>dấu mốc lịch sử?</h3><a href="./student-quiz.html" class="text-link">Thử sức ngay ${ui.icon("arrow", 14)}</a><div class="row-between"><span>${ui.icon("clock", 11)}&nbsp; 5 phút mỗi ngày</span><span>${ui.icon("trophy", 11)}&nbsp; Học qua giải thích</span></div></section>
    </div>
    <footer class="quote-strip"><blockquote>“Dân ta phải biết sử ta, cho tường gốc tích nước nhà Việt Nam.” <span style="font:8px 'Segoe UI',sans-serif">— Hồ Chí Minh</span></blockquote><span class="row">Được tạo nên bằng sự tò mò ${ui.icon("leaf", 12)}</span></footer>`;
  root.querySelector("[data-home-intro]").onclick = () => {
    ui.modal(
      "Một cách khác để học Lịch sử",
      `<div class="stack"><div class="row"><span class="feature-icon">${ui.icon("timeline")}</span><div><h3>1. Đi dọc dòng thời gian</h3><p class="muted tiny">Kéo, phóng to và chọn một dấu mốc để mở bối cảnh, nhân vật và ý nghĩa.</p></div></div><div class="row"><span class="feature-icon">${ui.icon("network")}</span><div><h3>2. Hiểu vì sao sự kiện xảy ra</h3><p class="muted tiny">Truy vết mối liên hệ bằng sơ đồ nhân quả có nút và mũi tên.</p></div></div><div class="row"><span class="feature-icon">${ui.icon("sparkles")}</span><div><h3>3. Tự kiểm tra và nhớ lâu hơn</h3><p class="muted tiny">Trả lời quiz, đọc giải thích, lưu sự kiện vào sổ tay và nhận phản hồi từ giáo viên mẫu.</p></div></div></div><div class="dialog-actions"><a class="btn btn-primary" href="./visitor-preview.html">Tôi muốn khám phá ${ui.icon("arrow", 15)}</a></div>`,
    );
  };
  root.querySelector("[data-home-continue]").onclick = () =>
    student ? navigate("student-dashboard") : openRolePicker();
  root
    .querySelectorAll("[data-milestone]")
    .forEach(
      (button) =>
        (button.onclick = () =>
          navigate("visitor-preview", { event: button.dataset.milestone })),
    );
}

function authArtwork() {
  return `<aside class="auth-art"><div class="eyebrow">TIMELINE · HỌC ĐỂ HIỂU</div><h2>Quá khứ mở ra<br>những góc nhìn mới.</h2><p>Học lịch sử bằng sự tò mò, qua những câu chuyện có mối liên hệ với nhau.</p><img src="./assets/heritage.svg" alt="Minh họa cổng thành Việt Nam"></aside>`;
}

async function hashPassword(password, salt) {
  const encoder = new TextEncoder();
  const input = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: encoder.encode(salt),
      iterations: 150000,
      hash: "SHA-256",
    },
    input,
    256,
  );
  return Array.from(new Uint8Array(bits))
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
}

function getCredentials() {
  try {
    return JSON.parse(localStorage.getItem(credentialKey) || "{}");
  } catch {
    return {};
  }
}

async function renderAuth(root) {
  if (page === "forgot-password") {
    root.innerHTML = `<div class="auth-layout">${authArtwork()}<section class="auth-form"><div class="eyebrow">TRỢ GIÚP ĐĂNG NHẬP</div><h1>Tìm lại lối vào<br>hành trình của bạn.</h1><p class="muted tiny">Bản demo không gửi email và không kết nối dịch vụ xác thực.</p><form id="recovery-form"><div class="form-field"><label for="recover-email">Email tài khoản demo</label><input id="recover-email" type="email" required placeholder="ban@example.com" maxlength="120"></div><button class="btn btn-primary">Kiểm tra tài khoản cục bộ ${ui.icon("arrow", 15)}</button></form><div id="recovery-result" style="margin-top:20px" aria-live="polite"></div><div class="auth-bottom"><a href="./login.html">Quay lại đăng nhập</a></div></section></div>`;
    root.querySelector("form").onsubmit = async (event) => {
      event.preventDefault();
      const value = root
        .querySelector("#recover-email")
        .value.trim()
        .toLowerCase();
      try {
        const users = await api.list("users");
        const match = users.find(
          (user) => String(user.email).toLowerCase() === value,
        );
        root.querySelector("#recovery-result").innerHTML =
          `<div class="demo-notice">${ui.icon("info", 17)}<span>${match ? "Đã tìm thấy tài khoản trong dữ liệu demo. Bạn có thể sử dụng nút chọn vai trò để tiếp tục trải nghiệm. Mật khẩu không được thay đổi." : "Không tìm thấy email trong trình duyệt này. Bạn có thể tạo tài khoản demo mới hoặc sử dụng một vai trò mẫu."}</span></div><button class="btn btn-secondary" data-recover-demo>Mở tài khoản mẫu</button>`;
        root.querySelector("[data-recover-demo]").onclick = openRolePicker;
      } catch (error) {
        root.querySelector("#recovery-result").innerHTML =
          `<p class="form-error" role="alert">${e(error.message)}</p><a class="text-link" href="./settings.html">Mở cài đặt dữ liệu để thử lại</a>`;
      }
    };
    return;
  }
  const registering = page === "register";
  root.innerHTML = `<div class="auth-layout">${authArtwork()}<section class="auth-form"><div class="eyebrow">${registering ? "VIẾT TIẾP HÀNH TRÌNH" : "CHÀO MỪNG BẠN TRỞ LẠI"}</div><h1>${registering ? "Một tài khoản.<br>Nhiều khám phá mới." : "Hôm nay, bạn muốn<br>khám phá điều gì?"}</h1><p class="muted tiny" style="margin-bottom:23px">${registering ? "Tạo hồ sơ cục bộ để dùng thử các tính năng." : "Dùng tài khoản mẫu hoặc hồ sơ đã tạo trên trình duyệt này."}</p><form id="auth-form">${registering ? `<div class="form-field"><label for="auth-name">Tên hiển thị</label><input id="auth-name" name="name" autocomplete="name" required minlength="2" maxlength="60" placeholder="Tên bạn muốn sử dụng"></div>` : ""}<div class="form-field"><label for="auth-email">Email</label><input id="auth-email" type="email" name="email" autocomplete="email" required maxlength="120" placeholder="ban@example.com"></div><div class="form-field"><div class="row-between"><label for="auth-password">Mật khẩu</label>${registering ? "" : '<a href="./forgot-password.html" class="text-link tiny">Quên mật khẩu?</a>'}</div><input id="auth-password" type="password" name="password" autocomplete="${registering ? "new-password" : "current-password"}" required minlength="8" maxlength="128" placeholder="Ít nhất 8 ký tự">${registering ? "<small>Mật khẩu được băm PBKDF2 và lưu cục bộ. Chỉ sử dụng mật khẩu dành riêng cho demo.</small>" : "<small>Tài khoản mẫu: student@timeline.demo · Timeline@2026</small>"}</div>${registering ? `<div class="form-grid"><div class="form-field"><label for="auth-role">Tôi là</label><select id="auth-role" name="role"><option value="student">Học sinh</option><option value="teacher">Giáo viên</option></select></div><div class="form-field"><label for="auth-class">Lớp (tùy chọn)</label><input id="auth-class" name="className" maxlength="20" placeholder="12A1"></div></div><label class="checkbox-line"><input type="checkbox" required><span>Tôi hiểu đây là bản demo; dữ liệu được lưu trong trình duyệt này, không phải tài khoản chính thức của trường.</span></label>` : ""}<div class="form-error" id="auth-error" hidden role="alert"></div><button class="btn btn-primary" type="submit">${registering ? "Tạo tài khoản demo" : "Đăng nhập"} ${ui.icon("arrow", 15)}</button></form><div class="auth-divider">hoặc dùng thử nhanh</div><div class="demo-login-row"><button class="btn btn-secondary" data-auth-demo="student">Học sinh</button><button class="btn btn-secondary" data-auth-demo="teacher">Giáo viên</button><button class="btn btn-secondary" data-auth-demo="admin">Quản trị</button></div><p class="auth-bottom">${registering ? 'Đã có tài khoản? <a href="./login.html">Đăng nhập</a>' : 'Chưa có tài khoản? <a href="./register.html">Tạo tài khoản demo</a>'}</p></section></div>`;
  root
    .querySelectorAll("[data-auth-demo]")
    .forEach(
      (button) => (button.onclick = () => chooseRole(button.dataset.authDemo)),
    );
  root.querySelector("#auth-form").onsubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const errorNode = root.querySelector("#auth-error");
    errorNode.hidden = true;
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    const data = new FormData(form);
    const email = String(data.get("email")).trim().toLowerCase();
    const password = String(data.get("password"));
    try {
      const users = await api.list("users");
      if (registering) {
        const name = String(data.get("name")).trim();
        if (name.length < 2)
          throw new Error("Tên hiển thị cần ít nhất 2 ký tự.");
        if (users.some((user) => String(user.email).toLowerCase() === email))
          throw new Error(
            "Email đã có trong dữ liệu demo của trình duyệt này.",
          );
        const role = data.get("role") === "teacher" ? "teacher" : "student";
        const salt = crypto.randomUUID();
        const hash = await hashPassword(password, salt);
        const created = await api.create("users", {
          name,
          email,
          role,
          className: String(data.get("className") || "").trim(),
          status: "active",
          avgScore: 0,
        });
        const credentials = getCredentials();
        credentials[created.id] = { salt, hash };
        localStorage.setItem(credentialKey, JSON.stringify(credentials));
        api.setUser(created.id);
        navigate(dashboardFor(role));
      } else {
        let match = users.find(
          (user) => String(user.email).toLowerCase() === email,
        );
        if (!match && email === "student@timeline.demo")
          match = users.find((user) => user.id === "student-1");
        if (!match && email === "teacher@timeline.demo")
          match = users.find((user) => user.id === "teacher-1");
        if (!match && email === "admin@timeline.demo")
          match = users.find((user) => user.id === "admin-1");
        if (!match)
          throw new Error("Không tìm thấy tài khoản trên trình duyệt này.");
        if (["disabled", "inactive", "archived"].includes(match.status))
          throw new Error(
            "Tài khoản này đang bị vô hiệu hóa. Hãy sử dụng vai trò mẫu khác.",
          );
        const credential = getCredentials()[match.id];
        const valid = credential
          ? (await hashPassword(password, credential.salt)) === credential.hash
          : password === "Timeline@2026";
        if (!valid)
          throw new Error(
            "Mật khẩu chưa đúng. Tài khoản mẫu dùng Timeline@2026.",
          );
        api.setUser(match.id);
        navigate(dashboardFor(match.role));
      }
    } catch (error) {
      errorNode.textContent = error.message;
      errorNode.hidden = false;
      button.disabled = false;
    }
  };
}

async function renderProfile(root) {
  const user = api.currentUser();
  if (!user) {
    root.innerHTML =
      heading("Góc nhỏ của bạn", "Chọn một vai trò để xem hồ sơ và tiến độ.") +
      ui.empty(
        "Hành trình đang chờ người mở",
        "Đăng nhập hoặc trải nghiệm bằng tài khoản mẫu.",
        '<button class="btn btn-primary" data-profile-demo>Chọn vai trò trải nghiệm</button>',
      );
    root.querySelector("[data-profile-demo]").onclick = openRolePicker;
    return;
  }
  root.innerHTML =
    heading(
      "Hồ sơ cá nhân",
      "Một chút thông tin để hành trình mang dấu ấn của bạn.",
    ) +
    `<div class="card" style="padding:0;overflow:hidden"><div class="profile-cover"></div><div class="profile-summary"><span class="avatar">${e(initials(user.name))}</span><div><h2>${e(user.name)}</h2><div class="row">${ui.badge(user.role)}<span class="muted tiny">${e(user.className || "TimeLine Explorer")}</span></div></div></div><form id="profile-form" style="padding:30px"><div class="form-grid"><div class="form-field"><label for="profile-name">Tên hiển thị</label><input id="profile-name" name="name" value="${e(user.name)}" required minlength="2" maxlength="60"></div><div class="form-field"><label for="profile-email">Email</label><input id="profile-email" type="email" value="${e(user.email || "")}" disabled><small>Email và vai trò do quản trị viên demo quản lý.</small></div><div class="form-field"><label for="profile-class">Lớp học</label><input id="profile-class" name="className" value="${e(user.className || "")}" maxlength="20"></div><div class="form-field"><label for="profile-interest">Điều bạn muốn khám phá</label><input id="profile-interest" name="interest" value="${e(user.interest || "")}" maxlength="120" placeholder="Ví dụ: lịch sử Việt Nam cận đại"></div></div><div class="form-field"><label for="profile-bio">Một vài dòng giới thiệu</label><textarea id="profile-bio" name="bio" maxlength="500" placeholder="Điều gì khiến bạn yêu thích lịch sử?">${e(user.bio || "")}</textarea></div><div class="form-actions"><button type="reset" class="btn btn-secondary">Hoàn tác</button><button class="btn btn-primary">Lưu thay đổi ${ui.icon("check", 16)}</button></div></form></div>`;
  root.querySelector("form").onsubmit = async (event) => {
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
      api.setUser(user.id);
      ui.toast("Đã lưu hồ sơ trong trình duyệt này.");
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
      "Tùy chỉnh không gian đọc và dữ liệu demo.",
      "CÀI ĐẶT TRẢI NGHIỆM",
    ) +
    `<div class="grid-2"><section class="card"><h2 style="font:23px TimelineSerif, Georgia,serif">Không gian học tập</h2><div class="settings-row"><div><strong>Giao diện</strong><p>Chọn nền giấy ban ngày hoặc không gian đọc buổi tối.</p></div><select id="setting-theme" aria-label="Chế độ giao diện"><option value="light">Ban ngày</option><option value="dark">Buổi tối</option></select></div><div class="settings-row"><div><strong>Chuyển động nhẹ nhàng</strong><p>Giảm hoạt ảnh khi bạn cần tập trung vào nội dung.</p></div><input id="setting-motion" type="checkbox" aria-label="Giảm chuyển động" ${preferences.reducedMotion ? "checked" : ""}></div><div class="settings-row"><div><strong>Chữ lớn dễ đọc</strong><p>Tăng cỡ chữ nội dung, biểu mẫu và văn bản học liệu.</p></div><input id="setting-text" type="checkbox" aria-label="Tăng kích thước chữ" ${preferences.largeText ? "checked" : ""}></div><div class="settings-row"><div><strong>Âm thanh học tập</strong><p>TimeLine giữ không gian yên tĩnh. Không tự phát âm thanh.</p></div>${ui.icon("leaf", 24)}</div></section><section class="card"><h2 style="font:23px TimelineSerif, Georgia,serif">Dữ liệu của bản demo</h2><p class="muted tiny">Dữ liệu chỉ lưu trong LocalStorage trên thiết bị này. Link public không đồng bộ tài khoản giữa các máy.</p><div class="settings-row"><div><strong>Xuất dữ liệu demo</strong><p>Tải bản sao các sự kiện, bài làm và cấu hình cục bộ.</p></div><button class="btn btn-secondary btn-small" id="export-data">${ui.icon("download", 15)}Xuất JSON</button></div><div class="settings-row"><div><strong>Nhập bản sao</strong><p>Thay dữ liệu cục bộ bằng tệp JSON đã xuất. Luôn sao lưu trước khi nhập.</p></div><label class="btn btn-secondary btn-small" for="import-data">${ui.icon("upload", 15)}Nhập JSON</label><input id="import-data" type="file" accept="application/json,.json" hidden></div><div class="settings-row"><div><strong>Đặt lại dữ liệu mẫu</strong><p>Khôi phục trạng thái ban đầu của bản demo trên trình duyệt này.</p></div><button class="btn btn-secondary btn-small" id="reset-data">${ui.icon("refresh", 15)}Đặt lại</button></div></section></div><section class="card" style="margin-top:23px"><h2 style="font:23px TimelineSerif, Georgia,serif">Thử các trạng thái giao diện</h2><p class="muted tiny">Bảng điều khiển cho người xem demo: mô phỏng tải chậm, kết quả rỗng và lỗi dữ liệu. Không làm thay đổi dữ liệu đã lưu.</p><div class="toolbar" style="justify-content:start;margin-top:18px;margin-bottom:0"><select id="api-mode" aria-label="Trạng thái mock API"><option value="normal">Hoạt động bình thường</option><option value="loading">Mạng chậm</option><option value="empty">Dữ liệu rỗng</option><option value="error">Lỗi tải dữ liệu</option></select><button class="btn btn-primary" id="apply-api-mode">Áp dụng & xem thử</button></div></section>`;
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
  root.querySelector("#export-data").onclick = async () => {
    try {
      ui.downloadJSON(await api.exportData(), "timeline-demo-backup.json");
      ui.toast("Đã xuất bản sao dữ liệu demo.");
    } catch (error) {
      ui.toast(error.message, "error");
    }
  };
  root.querySelector("#import-data").onchange = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024)
      return ui.toast("Tệp nhập không được lớn hơn 5 MB.", "error");
    try {
      const data = JSON.parse(await file.text());
      ui.confirm(
        "Thay thế dữ liệu demo?",
        "Thao tác này chỉ thay dữ liệu trong trình duyệt hiện tại. Bạn nên xuất bản sao trước khi tiếp tục.",
        async () => {
          await api.importData(data);
          ui.toast("Đã nhập dữ liệu hợp lệ.");
        },
      );
    } catch (error) {
      ui.toast(`Không đọc được dữ liệu: ${error.message}`, "error");
    }
    event.target.value = "";
  };
  root.querySelector("#reset-data").onclick = () =>
    ui.confirm(
      "Khôi phục bản mẫu ban đầu?",
      "Các chỉnh sửa và bài làm demo trong trình duyệt này sẽ được thay bằng bộ dữ liệu mẫu. Tài khoản trường không bị ảnh hưởng.",
      async () => {
        await api.reset();
        localStorage.removeItem(credentialKey);
        ui.toast("Đã khôi phục dữ liệu mẫu.");
      },
    );
  root.querySelector("#api-mode").value = api.getMode?.() || "normal";
  root.querySelector("#apply-api-mode").onclick = () => {
    api.stateMode(root.querySelector("#api-mode").value);
    navigate("visitor-preview");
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
      `${unread} thông báo chưa đọc · cập nhật từ không gian demo`,
      "HỘP THÔNG BÁO",
      '<button class="btn btn-secondary" id="read-all">Đánh dấu tất cả đã đọc</button>',
    ) +
    `<section class="card" style="padding:0">${notifications.length ? notifications.map((item) => `<article class="notice-item ${item.read ? "" : "unread"}"><span class="notice-icon">${ui.icon(item.type === "assignment" ? "file" : "bell", 20)}</span><div style="flex:1"><h3>${e(item.title)}</h3><p>${e(item.message || item.body || "")}</p><small>${ui.formatDate(item.createdAt)}</small></div><button class="btn-icon" data-notice="${e(item.id)}" ${item.read ? "disabled" : ""} aria-label="Đánh dấu thông báo ${e(item.title)} đã đọc">${ui.icon("check", 16)}</button></article>`).join("") : ui.empty("Hộp thư đang yên tĩnh", user ? "Những thông báo mới sẽ xuất hiện tại đây." : "Chọn vai trò demo để xem thông báo.", !user ? '<button class="btn btn-primary" data-notice-demo>Chọn vai trò</button>' : "")}</section>`;
  root
    .querySelector("[data-notice-demo]")
    ?.addEventListener("click", openRolePicker);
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
  root.innerHTML = `<section class="about-hero"><div class="eyebrow">BTL-09 · CSE122 · BẢN DEMO FRONTEND</div><h1>Học quá khứ.<br>Hiểu hiện tại.<br>Mở tương lai.</h1><p>TimeLine kết nối sự kiện, bối cảnh và ý nghĩa để lịch sử trở thành một hành trình khám phá có thể chạm vào.</p><button class="btn btn-primary" data-about-demo>Khám phá 3 vai trò demo ${ui.icon("arrow", 16)}</button></section><div class="grid-3"><article class="card"><div class="feature-icon">${ui.icon("timeline")}</div><h3>Nhìn thấy dòng chảy</h3><p class="muted tiny">Kéo và phóng to trục thời gian, đặt sự kiện trong mạch diễn biến thay vì học các mốc rời rạc.</p></article><article class="card"><div class="feature-icon">${ui.icon("network")}</div><h3>Hiểu những kết nối</h3><p class="muted tiny">Sơ đồ nhân quả cho phép truy vết một chuỗi sự kiện và thảo luận mối liên hệ. Mũi tên là mô hình sư phạm, không khẳng định nguyên nhân duy nhất.</p></article><article class="card"><div class="feature-icon">${ui.icon("sparkles")}</div><h3>Nhớ qua thực hành</h3><p class="muted tiny">Quiz có giải thích, sổ tay cá nhân và phản hồi bài làm giúp người học tự kiểm tra cách hiểu của mình.</p></article></div><div class="grid-2" style="margin-top:23px"><section class="card"><h2 style="font:23px TimelineSerif, Georgia,serif">Từ yêu cầu đến trải nghiệm</h2><p class="muted tiny">Nguyên mẫu nhiều trang, 4 vai trò, dữ liệu mock API lưu cục bộ. Không kết nối LMS, không nộp bài, không có thanh toán hoặc dịch vụ AI bên ngoài.</p><div class="stack" style="font-size:12px;margin-top:20px"><div class="row">${ui.icon("check", 16)}Trục thời gian, sơ đồ nhân quả, gallery và quiz</div><div class="row">${ui.icon("check", 16)}CRUD sự kiện, thời kỳ, timeline, tài khoản</div><div class="row">${ui.icon("check", 16)}Giao bài → bài làm mô phỏng → chấm → phản hồi</div><div class="row">${ui.icon("check", 16)}Tải, rỗng, lỗi, quyền truy cập và responsive</div></div></section><section class="card"><h2 style="font:23px TimelineSerif, Georgia,serif">Ghi chú học thuật & dữ liệu</h2><p class="muted tiny">Nội dung lịch sử được biên soạn rút gọn để minh họa giao diện. Kiểm chứng lại với SGK, tư liệu gốc và hướng dẫn của giáo viên trước khi dùng cho kiểm tra chính thức.</p><p class="muted tiny">Tranh SVG là minh họa do dự án dựng, không phải ảnh tư liệu gốc. Các mối liên hệ trong sơ đồ dùng để gợi thảo luận, không thay thế phân tích đa nguyên nhân.</p><p class="muted tiny">Mã nguồn và tài liệu có hỗ trợ AI. Chưa có xác nhận review của nhóm, mockup Figma hay video OBS của sinh viên. Bản demo không được coi là bài nộp hoàn chỉnh.</p></section></div><section class="card" style="margin-top:23px"><div class="section-heading" style="margin-top:0"><h2>Bản đồ các màn hình</h2><span class="pill">${routes.length} trang HTML</span></div><div class="screen-list">${routes
    .filter((item) => !["403", "404"].includes(item.id))
    .map(
      (item) =>
        `<a href="./${item.id}.html">${ui.icon(item.icon, 16)}${e(item.title)}<small class="muted" style="margin-left:auto">${e(item.role)}</small></a>`,
    )
    .join("")}</div></section>`;
  root.querySelector("[data-about-demo]").onclick = openRolePicker;
}

function renderAccess(root, code = "403") {
  const missing = code === "404";
  root.innerHTML = `<section class="error-hero"><span class="error-code">${code}</span><div class="eyebrow">MỘT KHOẢNG DỪNG TRÊN HÀNH TRÌNH</div><h1>${missing ? "Trang sử này chưa được tìm thấy." : "Góc nhìn này dành cho một vai trò khác."}</h1><p>${missing ? "Đường dẫn có thể đã thay đổi. Hãy trở lại trang khám phá và chọn một dấu mốc mới." : "Chọn vai trò mẫu phù hợp để khám phá chức năng học sinh, giáo viên hoặc quản trị viên."}</p><div class="row"><a href="./index.html" class="btn btn-secondary">Về trang khám phá</a><button class="btn btn-primary" data-access-demo>Chọn vai trò ${ui.icon("arrow", 15)}</button></div></section>`;
  root.querySelector("[data-access-demo]").onclick = openRolePicker;
}

function loading(root) {
  root.innerHTML =
    '<div class="loading-state" role="status" aria-label="Đang tải nội dung"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-hero"></div><div class="grid-3"><div class="skeleton skeleton-card"></div><div class="skeleton skeleton-card"></div><div class="skeleton skeleton-card"></div></div><span class="muted tiny">Đang nối những dấu mốc…</span></div>';
}

async function render(root) {
  const user = api.currentUser();
  if (route.role === "teacher" || route.role === "admin") {
    if (user?.role !== route.role) return renderAccess(root);
  }
  if (
    ["student-dashboard", "student-submission", "notebook"].includes(page) &&
    !user
  ) {
    root.innerHTML =
      heading(
        "Hành trình của riêng bạn",
        "Chọn tài khoản mẫu để thử tính năng này.",
      ) +
      ui.empty(
        "Một góc học tập đang chờ bạn",
        "Lưu sự kiện, theo dõi tiến độ và xem bài tập với tài khoản học sinh demo.",
        '<button class="btn btn-primary" data-start-student>Dùng thử học sinh</button>',
      );
    root.querySelector("[data-start-student]").onclick = () =>
      chooseRole("student");
    return;
  }
  const ctx = { root, api, ui, navigate };
  if (page === "index") await renderHome(root);
  else if (["login", "register", "forgot-password"].includes(page))
    await renderAuth(root);
  else if (page === "profile") await renderProfile(root);
  else if (page === "settings") await renderSettings(root);
  else if (page === "notifications") await renderNotifications(root);
  else if (page === "about") renderAbout(root);
  else if (["403", "404"].includes(page)) renderAccess(root, page);
  else if (page.startsWith("teacher-")) await renderTeacher(page, ctx);
  else if (page.startsWith("admin-")) await renderAdmin(page, ctx);
  else await renderStudent(page, ctx);
  if (api.getMode?.() && api.getMode() !== "normal") {
    const banner = document.createElement("div");
    banner.className = "demo-mode-banner";
    banner.innerHTML =
      '<span>Đang bật mô phỏng dữ liệu. Đổi về bình thường để tiếp tục.</span><button class="btn btn-small btn-secondary">Tắt mô phỏng</button>';
    banner.querySelector("button").onclick = () => {
      api.stateMode("normal");
      location.reload();
    };
    root.prepend(banner);
  }
}

async function boot() {
  applyPreferences();
  try {
    await api.init();
    const root = shell();
    loading(root);
    try {
      await render(root);
    } catch (error) {
      root.innerHTML =
        heading(
          "Kết nối dữ liệu cần một chút trợ giúp",
          "Bản demo chưa thể tải nội dung ở lần thử này.",
        ) +
        ui.empty(
          "Chưa tải được những trang sử",
          error.message,
          '<button class="btn btn-primary" data-retry>Thử lại</button><a class="btn btn-secondary" href="./settings.html">Cài đặt dữ liệu</a>',
        );
      root.querySelector("[data-retry]").onclick = () => {
        api.stateMode("normal");
        location.reload();
      };
    }
  } catch (error) {
    app.innerHTML = `<div class="boot-screen"><h1>TimeLine</h1><p>${e(error.message)}</p><button class="btn btn-primary" id="boot-retry">Thử kết nối lại</button></div>`;
    document.querySelector("#boot-retry").onclick = () => location.reload();
  }
}

boot();
