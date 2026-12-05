export const routes = [
  ['index', 'Khám phá', 'compass', 'guest'],
  ['visitor-preview', 'Học thử miễn phí', 'play', 'guest'],
  ['login', 'Đăng nhập', 'login', 'shared'],
  ['register', 'Tạo tài khoản', 'user', 'shared'],
  ['forgot-password', 'Khôi phục tài khoản', 'lock', 'shared'],
  ['student-dashboard', 'Góc học tập', 'layout', 'student'],
  ['student-timeline', 'Trục thời gian', 'timeline', 'student'],
  ['student-causality', 'Sơ đồ nhân quả', 'network', 'student'],
  ['student-quiz', 'Thử thách kiến thức', 'sparkles', 'student'],
  ['student-submission', 'Bài tập của tôi', 'file', 'student'],
  ['gallery', 'Kho tư liệu', 'image', 'student'],
  ['notebook', 'Sổ tay lịch sử', 'bookmark', 'student'],
  ['teacher-dashboard', 'Tổng quan lớp học', 'layout', 'teacher'],
  ['teacher-event-manage', 'Thư viện sự kiện', 'book', 'teacher'],
  ['teacher-timeline-build', 'Dựng trục thời gian', 'timeline', 'teacher'],
  ['teacher-causality-build', 'Dựng sơ đồ nhân quả', 'network', 'teacher'],
  ['teacher-assignment', 'Giao & chấm bài', 'check', 'teacher'],
  ['admin-dashboard', 'Tổng quan hệ thống', 'layout', 'admin'],
  ['admin-user-management', 'Quản lý tài khoản', 'users', 'admin'],
  ['admin-config', 'Giai đoạn & cấu hình', 'settings', 'admin'],
  ['profile', 'Hồ sơ cá nhân', 'user', 'shared'],
  ['settings', 'Cài đặt trải nghiệm', 'settings', 'shared'],
  ['notifications', 'Hộp thông báo', 'bell', 'shared'],
  ['about', 'Về dự án TimeLine', 'info', 'guest'],
  ['403', 'Giới hạn quyền truy cập', 'lock', 'shared'],
  ['404', 'Không tìm thấy trang', 'compass', 'shared']
].map(([id, title, icon, role]) => ({ id, title, icon, role }));

export const routeById = id => routes.find(route => route.id === id);
export const dashboardFor = role => `${role || 'student'}-dashboard`;
