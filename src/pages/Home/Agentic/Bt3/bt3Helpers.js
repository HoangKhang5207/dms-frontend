import { hasAgenticPerm } from '../projectResults.js';

export function computeOverlayBox(bbox, pageWidth, pageHeight) {
  if (!Array.isArray(bbox) || bbox.length !== 4) return null;
  const [x0, y0, x1, y1] = bbox.map(Number);
  const w = Number(pageWidth);
  const h = Number(pageHeight);
  if (![x0, y0, x1, y1, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return null;
  const left = Math.max(0, Math.min(100, (x0 / w) * 100));
  const top = Math.max(0, Math.min(100, (y0 / h) * 100));
  const width = Math.max(0.5, Math.min(100 - left, ((x1 - x0) / w) * 100));
  const height = Math.max(0.5, Math.min(100 - top, ((y1 - y0) / h) * 100));
  return {
    left: `${left.toFixed(2)}%`,
    top: `${top.toFixed(2)}%`,
    width: `${width.toFixed(2)}%`,
    height: `${height.toFixed(2)}%`,
  };
}

export function parseMappingJson(rawText) {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) return null;
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error('JSON ánh xạ mẫu Excel không hợp lệ.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Ánh xạ mẫu Excel phải là đối tượng JSON.');
  }
  if (JSON.stringify(parsed).length > 100_000) {
    throw new Error('Ánh xạ mẫu Excel vượt quá giới hạn 100 KB.');
  }
  return parsed;
}

export function formatReviewTime(seconds) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) return '0,0 giây';
  return `${new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(seconds)} giây`;
}

export function summarizeTrackBMetrics(forms) {
  const list = Array.isArray(forms) ? forms : [];
  const total = list.length;
  const mustReview = list.filter(f => Boolean(f.must_review)).length;
  const autoProposed = total - mustReview;
  const approved = list.filter(f => ['approved', 'edited_approved'].includes(f.status)).length;
  const duplicates = list.filter(f => Boolean(f.duplicate_of)).length;
  const reviewed = list.filter(f => typeof f.review_seconds === 'number' && f.review_seconds > 0);
  const avgReviewSeconds = reviewed.length
    ? reviewed.reduce((acc, f) => acc + f.review_seconds, 0) / reviewed.length
    : 0;
  return {
    total,
    mustReview,
    autoProposed,
    autoRate: total > 0 ? autoProposed / total : 0,
    approved,
    duplicates,
    avgReviewSeconds,
  };
}

export function canAccessTrackB(capabilities) {
  return hasAgenticPerm(capabilities, { allOf: ['gaa.table.khach_hang'] });
}

export function canApproveBt3(capabilities) {
  return hasAgenticPerm(capabilities, { allOf: ['gaa.approve', 'gaa.view_proposed'] });
}

export const BT3_FIELD_LABELS = {
  ho_ten: 'Họ và tên',
  ngay_sinh: 'Ngày sinh',
  gioi_tinh: 'Giới tính',
  so_cccd: 'Số CCCD',
  ngay_cap: 'Ngày cấp',
  so_dien_thoai: 'Số điện thoại',
  dia_chi: 'Địa chỉ đấu nối',
  phuong: 'Phường',
  muc_dich: 'Mục đích sử dụng',
  so_nguoi: 'Số người trong hộ',
  ngay_dang_ky: 'Ngày đăng ký',
};

export const BT3_STATUS_TAG = {
  proposed: { color: 'blue', label: 'Đề xuất duyệt' },
  pending_review: { color: 'orange', label: 'Chờ đối chiếu' },
  confirmed: { color: 'cyan', label: 'Đã xác nhận (chờ duyệt)' },
  approved: { color: 'green', label: 'Đã duyệt' },
  edited_approved: { color: 'green', label: 'Đã sửa & duyệt' },
  rejected: { color: 'red', label: 'Từ chối' },
};
