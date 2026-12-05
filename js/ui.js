const paths = {
  compass:
    '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z"/>',
  layout:
    '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  timeline:
    '<path d="M3 12h18M6 5v14m6-14v14m6-14v14"/><circle cx="6" cy="9" r="2" fill="currentColor"/><circle cx="12" cy="15" r="2" fill="currentColor"/><circle cx="18" cy="8" r="2" fill="currentColor"/>',
  network:
    '<rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="17" width="6" height="5" rx="1"/><rect x="16" y="17" width="6" height="5" rx="1"/><path d="M12 7v5M5 17v-5h14v5"/>',
  sparkles:
    '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5ZM20 2v4m-2-2h4"/>',
  file: '<path d="M14 2H5v20h14V7ZM14 2v5h5M8 12h8m-8 4h6"/>',
  image:
    '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 4-7 5 8"/>',
  bookmark: '<path d="M5 3h14v19l-7-5-7 5Z"/>',
  book: '<path d="M12 5C8 2 4 3 2 4v16c3-2 7-1 10 1 3-2 7-3 10-1V4c-3-2-7-1-10 1Zm0 0v16"/>',
  users:
    '<circle cx="9" cy="7" r="4"/><path d="M2 22v-3a7 7 0 0 1 14 0v3m1-19a4 4 0 0 1 0 8m1 4a6 6 0 0 1 4 6"/>',
  user: '<circle cx="12" cy="7" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3"/>',
  settings:
    '<path d="m9 3-1 3-3 1-2 4 2 2v4l4 3 3-1 3 1 4-3v-4l2-2-2-4-3-1-1-3Z"/><circle cx="12" cy="12" r="3"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M9 21h6"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  edit: '<path d="m16 3 5 5-12 12-6 1 1-6Zm-2 2 5 5"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
  archive: '<path d="M3 3h18v5H3Zm2 5v13h14V8m-10 5h6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18"/>',
  location:
    '<path d="M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  star: '<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z"/>',
  trophy:
    '<path d="M8 3h8v6c0 6-8 6-8 0ZM8 5H3v3c0 4 5 4 5 4m8-7h5v3c0 4-5 4-5 4m-4 2v6m-5 1h10"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4Z"/>',
  moon: '<path d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  login: '<path d="M14 3h7v18h-7M2 12h14m-5-5 5 5-5 5"/>',
  logout: '<path d="M9 3H3v18h6m1-9h12m-5-5 5 5-5 5"/>',
  lock: '<rect x="4" y="10" width="16" height="12" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 5v3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v7m0-12v1"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5"/>',
  upload: '<path d="M12 16V4m-5 5 5-5 5 5M3 16v5h18v-5"/>',
  refresh:
    '<path d="M20 8A9 9 0 0 0 5 5L2 8m0-6v6h6m-4 8a9 9 0 0 0 15 3l3-3m0 6v-6h-6"/>',
  bolt: '<path d="M13 2 3 14h8l-1 8L21 9h-8Z"/>',
  leaf: '<path d="M21 3C9 1 1 10 5 17S22 17 21 3ZM4 22l12-12"/>',
  heart:
    '<path d="M12 21S2 15 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 7-10 13-10 13Z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 5 10 8L22 5"/>',
  fullscreen: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
};
paths.minus = '<path d="M4 12h16"/>';
paths["zoom-in"] =
  '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M10 7v6m-3-3h6"/>';
paths["zoom-out"] =
  '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6"/>';
paths["arrow-left"] = '<path d="M20 12H4m6-6-6 6 6 6"/>';
paths["external-link"] = '<path d="M14 3h7v7m0-7L10 14M9 3H3v18h18v-6"/>';

export function icon(name, size = 20) {
  const aliases = {
    "arrow-right": "arrow",
    "book-open": "book",
    "git-branch": "network",
    "git-commit": "timeline",
    landmark: "book",
    "arrow-up-right": "arrow",
    pencil: "edit",
    save: "download",
    "rotate-ccw": "refresh",
    "chevron-down": "down",
    "notebook-pen": "book",
    "bookmark-minus": "bookmark",
    "shield-check": "lock",
    link: "network",
    "move-horizontal": "arrow",
    focus: "compass",
    x: "close",
    "x-circle": "close",
    clipboard: "file",
    award: "trophy",
    copy: "file",
    eye: "compass",
    lightbulb: "sparkles",
    flag: "bookmark",
    shield: "lock",
    graduation: "book",
    database: "archive",
    "check-circle": "check",
    "trash-2": "trash",
    "log-out": "logout",
    "chevron-right": "chevron",
  };
  return `<svg width="${Number(size) || 20}" height="${Number(size) || 20}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths[aliases[name]] || paths.book}</svg>`;
}

export function escape(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
}

export function uid(prefix = "item") {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function formatDate(value) {
  if (!value) return "Chưa có";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return escape(value);
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
}

const statusNames = {
  active: "Hoạt động",
  inactive: "Vô hiệu hóa",
  disabled: "Vô hiệu hóa",
  published: "Đã công bố",
  draft: "Bản nháp",
  archived: "Đã lưu trữ",
  pending: "Chờ phản hồi",
  graded: "Đã chấm",
  submitted: "Đã gửi demo",
  completed: "Hoàn thành",
  rejected: "Bị từ chối",
  cancelled: "Đã hủy",
  student: "Học sinh",
  teacher: "Giáo viên",
  admin: "Quản trị viên",
  easy: "Cơ bản",
  medium: "Thông hiểu",
  hard: "Vận dụng",
  open: "Đang mở",
  closed: "Đã đóng",
  approved: "Đã duyệt",
  read: "Đã đọc",
};

export function badge(status) {
  const safe = String(status || "draft").replace(/[^a-z-]/g, "");
  return `<span class="badge badge-${safe}"><i></i>${escape(statusNames[status] || status)}</span>`;
}

export function toast(message, type = "success") {
  const host = document.querySelector("#toast-host");
  if (!host) return;
  const item = document.createElement("div");
  item.className = `toast toast-${type}`;
  item.setAttribute("role", type === "error" ? "alert" : "status");
  item.innerHTML = `${icon(type === "error" ? "info" : "check")}<span>${escape(message)}</span><button class="btn-icon" aria-label="Đóng thông báo">${icon("close", 16)}</button>`;
  item.querySelector("button").addEventListener("click", () => item.remove());
  host.append(item);
  setTimeout(() => item.remove(), 5200);
}

let restoreFocus;
export function closeModal() {
  const dialog = document.querySelector("#app-dialog");
  if (!dialog) return;
  dialog.close();
  dialog.remove();
  restoreFocus?.focus?.();
}

export function modal(title, html, onReady) {
  closeModal();
  restoreFocus = document.activeElement;
  const dialog = document.createElement("dialog");
  dialog.id = "app-dialog";
  dialog.className = "app-dialog";
  dialog.setAttribute("aria-labelledby", "dialog-title");
  dialog.innerHTML = `<div class="dialog-heading"><h2 id="dialog-title">${escape(title)}</h2><button class="btn-icon" data-modal-close aria-label="Đóng hộp thoại">${icon("close")}</button></div><div class="dialog-content">${html}</div>`;
  document.body.append(dialog);
  dialog.querySelector("[data-modal-close]").onclick = closeModal;
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeModal();
  });
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeModal();
  });
  dialog.showModal();
  if (onReady) onReady(dialog);
  return dialog;
}

export function confirm(title, message, onConfirm) {
  const dialog = modal(
    title,
    `<p class="muted">${escape(message)}</p><div class="dialog-actions"><button class="btn btn-secondary" data-cancel>Quay lại</button><button class="btn btn-primary" data-confirm>Xác nhận</button></div>`,
  );
  dialog.querySelector("[data-cancel]").onclick = closeModal;
  dialog.querySelector("[data-confirm]").onclick = async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await onConfirm();
      closeModal();
    } catch (error) {
      toast(error.message, "error");
      button.disabled = false;
    }
  };
  return dialog;
}

export function empty(title, message, actionHtml = "") {
  return `<div class="empty-state">${icon("compass", 40)}<h3>${escape(title)}</h3><p>${escape(message)}</p>${actionHtml}</div>`;
}

export function downloadJSON(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const debounce = (fn, delay = 220) => {
  let timeout;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn(...args), delay);
  };
};
