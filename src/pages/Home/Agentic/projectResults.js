import { errorMessage } from '../AgentAnalysis/agentResults.js';

const count = (value, max) => Number.isSafeInteger(value) && value >= 0 && value <= max;
const measurement = (value, max) => value === null || (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max);
const MAX_ENVELOPE_BYTES = 10 * 1024 * 1024;
const MAX_SAFE_DISPLAY_INT = 999999999999999;
const HEX64 = /^[a-f0-9]{64}$/;
const HEX32 = /^[a-fA-F0-9]{32}$/;
const HEX16 = /^[a-fA-F0-9]{16}$/;
const SENSITIVE_TEXT = /(?:sk-|bearer|secret|password|(?<!\d)(?:0|84)\d{9}(?!\d)|(?<!\d)(?:20\d{5}|58\d{4})(?!\d))/i;
const FORBIDDEN_ENVELOPE_KEYS = new Set(['subject', 'token', 'authorization', 'read_token', 'state_token', '__proto__', 'constructor']);
const ALLOWED_SPAN_KINDS = new Set(['agent', 'model', 'tool', 'sandbox']);
const ALLOWED_SPAN_STATUS = new Set(['ok', 'error', 'denied', 'partial', 'timeout', 'cancelled', 'unavailable']);
const NUM_META_KEYS = new Set(['input_tokens', 'output_tokens', 'react_rounds', 'cost_usd']);
const STR_META_KEYS = new Set(['project', 'status', 'provider', 'model', 'tool', 'release_id', 'cost_source']);
export const P5_MEMORY_KEYS = ['area', 'report_cycle', 'length_unit', 'include_segment_count'];

export const AGENTIC_ROUTES = [
  { key: 'agentic-hub', path: '/home/agentic', title: 'Tổng quan Agentic AI', project: 'Hub', desc: 'Cổng truy cập 12 năng lực Agentic AI theo quyền hiện hành.', perm: { anyOf: ['gaa.search', 'gaa.analytics', 'gaa.view_proposed', 'gaa.ops'] } },
  { key: 'agentic-extraction', path: '/home/agentic/extraction', title: 'Trích xuất hồ sơ (P1)', project: 'P1', desc: 'Trích xuất JSON theo schema, kiểm tra độ tin cậy và nhật ký kiểm lệ.', perm: { allOf: ['gaa.search'] } },
  { key: 'agentic-documents', path: '/home/agentic/documents', title: 'Hỏi đáp tài liệu (P2)', project: 'P2', desc: 'Truy hồi kết hợp vector + toàn văn với trích dẫn trang nguồn chính xác.', perm: { allOf: ['gaa.search'] } },
  { key: 'agentic-react', path: '/home/agentic/react', title: 'Điều tra ReAct (P3)', project: 'P3', desc: 'Vòng lặp suy luận nhiều bước có giới hạn lượt, thời gian và chống lặp.', perm: { allOf: ['gaa.analytics'] } },
  { key: 'agentic-ward-report', path: '/home/agentic/ward-report', title: 'Báo cáo phường & Công cụ (P4)', project: 'P4', desc: 'Điều phối công cụ song song, phát hiện mâu thuẫn dữ liệu và danh mục công cụ.', perm: { allOf: ['gaa.analytics'] } },
  { key: 'agentic-conversation', path: '/home/agentic/conversation', title: 'Hội thoại & Ký ức (P5)', project: 'P5', desc: 'Phiên hội thoại nhiều lượt và sở thích cá nhân tách biệt theo chủ sở hữu.', perm: { allOf: ['gaa.search'] } },
  { key: 'agentic-approvals', path: '/home/agentic/approvals', title: 'Phê duyệt đề xuất (P6)', project: 'P6', desc: 'Quét bất thường, duyệt/sửa/từ chối sang bản hiệu chỉnh đã duyệt và lịch sử bất biến.', perm: { allOf: ['gaa.view_proposed'] } },
  { key: 'agentic-routing-cost', path: '/home/agentic/routing-cost', title: 'Định tuyến & Chi phí (P7)', project: 'P7', desc: 'Định tuyến truy vấn theo ngân sách token và minh bạch bảng giá nội bộ.', perm: { anyOf: ['gaa.search', 'gaa.analytics'] } },
  { key: 'agentic-events', path: '/home/agentic/events', title: 'Sự kiện & DLQ (P8)', project: 'P8', desc: 'Theo dõi hàng đợi sự kiện bền vững, retry/DLQ và chạy lại an toàn.', perm: { allOf: ['gaa.ops'] } },
  { key: 'agentic-debate', path: '/home/agentic/debate', title: 'Tranh luận & Phản biện (P9/P10)', project: 'P9/P10', desc: 'So sánh Single/Multi-agent P9 và vòng viết lại có thẩm định độc lập P10.', perm: { allOf: ['gaa.analytics'] } },
  { key: 'agentic-operations', path: '/home/agentic/operations', title: 'Giám sát vận hành (P11)', project: 'P11', desc: 'Tổng quan p50/p95, cây span truy vết, canary 10%/rollback, diễn tập lỗi và cảnh báo.', perm: { allOf: ['gaa.ops'] } },
  { key: 'agentic-contribution', path: '/home/agentic/contribution', title: 'Gói đóng góp mã nguồn mở (P12)', project: 'P12', desc: 'Thông tin gói DoubleFilterRetriever, giấy phép và benchmark nội bộ (chỉ đọc).', perm: { allOf: ['gaa.search'] } },
  { key: 'agentic-bt3', path: '/home/agentic/bt3', title: 'Bóc tách tài liệu → CSDL (BT3)', project: 'BT3', desc: 'Xử lý lô bản vẽ PDF vector (Track A) và ảnh phiếu nội bộ (Track B), đối chiếu song song, phê duyệt và xuất Excel theo mẫu.', perm: { anyOf: ['gaa.search', 'gaa.view_proposed', 'gaa.table.khach_hang'] } },
];

export function hasAgenticPerm(capabilities, rule) {
  if (!capabilities || !Array.isArray(capabilities.perms)) return false;
  const denied = new Set(Array.isArray(capabilities.denied_perms) ? capabilities.denied_perms : []);
  const granted = new Set(capabilities.perms.filter(p => !denied.has(p)));
  if (rule?.allOf && !rule.allOf.every(p => granted.has(p))) return false;
  if (rule?.anyOf && !rule.anyOf.some(p => granted.has(p))) return false;
  return true;
}

export function agenticErrorMessage(error) {
  if (error?.response?.status === 409) {
    return 'Xung đột trạng thái hoặc phiên bản dữ liệu đã thay đổi (409). Vui lòng tải lại trước khi thử lại.';
  }
  return errorMessage(error);
}

export function formatRate(value) {
  return value === null ? 'Chưa có dữ liệu' : `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(value * 100)}%`;
}

export function formatTimestamp(ms) {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return '—';
  return new Date(ms).toLocaleString('vi-VN');
}

// Canonical cross-stack request builders matching strict Java AgenticContracts & Python Pydantic Contract(extra="forbid") schemas.
export function buildP2AskPayload(question, documentIds) {
  const q = String(question || '').trim();
  const ids = (Array.isArray(documentIds) ? documentIds : []).map(s => String(s).trim()).filter(Boolean).slice(0, 100);
  if (!q || q.length > 2000) throw new Error('Câu hỏi P2 không hợp lệ.');
  if (ids.length === 0) throw new Error('Cần ít nhất 1 DMS Document ID cho P2.');
  return { question: q, document_ids: ids };
}

export function buildP3RunPayload(question) {
  const q = String(question || '').trim();
  if (!q || q.length > 1000) throw new Error('Câu hỏi ReAct phải từ 1 đến 1.000 ký tự.');
  return { question: q };
}

export function buildP5ForgetPayload(expectedEpoch, selectedKey) {
  if (!Number.isSafeInteger(expectedEpoch) || expectedEpoch < 0) throw new Error('Thiếu expected_epoch hợp lệ từ máy chủ P5.');
  const keys = selectedKey === '*' ? [...P5_MEMORY_KEYS] : [selectedKey];
  if (!keys.length || !keys.every(k => P5_MEMORY_KEYS.includes(k))) throw new Error('Khóa ký ức P5 không hợp lệ.');
  return { expected_epoch: expectedEpoch, keys };
}

export function buildP6AuditPayload(proposalId) {
  const id = String(proposalId || '').trim();
  if (!id || id.length > 100) throw new Error('Cần Proposal ID hợp lệ để xem lịch sử kiểm toán.');
  return { proposal_id: id };
}

export function buildP7PricingPayload(model, inputTokens, outputTokens) {
  const m = String(model || '').trim();
  if (!m || m.length > 100) throw new Error('Cần tên model nội bộ hợp lệ.');
  if (!Number.isSafeInteger(inputTokens) || inputTokens < 0 || !Number.isSafeInteger(outputTokens) || outputTokens < 0) {
    throw new Error('Số token đầu vào/đầu ra phải là số nguyên không âm.');
  }
  return { model: m, input_tokens: inputTokens, output_tokens: outputTokens };
}

export function buildP8ReplayPayload(eventId, expectedVersion) {
  const id = String(eventId || '').trim();
  if (!/^[0-9a-fA-F-]{36}$/.test(id)) throw new Error('event_id phải là UUID chuẩn 36 ký tự.');
  if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) throw new Error('expected_version phải là số nguyên >= 1.');
  return { event_id: id, expected_version: expectedVersion };
}

export function buildP9DebatePayload(ward, budgetMillion, mode) {
  const w = String(ward || '').trim();
  if (!w || w.length > 200) throw new Error('Cần tên phường hợp lệ.');
  if (typeof budgetMillion !== 'number' || !Number.isFinite(budgetMillion) || budgetMillion <= 0) throw new Error('Ngân sách không hợp lệ.');
  if (!['single', 'multi'].includes(mode)) throw new Error('Chế độ P9 phải là single hoặc multi.');
  return { ward: w, budget_million: budgetMillion, mode };
}

export function buildP9ComparePayload(ward, budgetMillion) {
  const w = String(ward || '').trim();
  if (!w || w.length > 200) throw new Error('Cần tên phường hợp lệ.');
  if (typeof budgetMillion !== 'number' || !Number.isFinite(budgetMillion) || budgetMillion <= 0) throw new Error('Ngân sách không hợp lệ.');
  return { ward: w, budget_million: budgetMillion };
}

export function buildP10MetricsPayload(jobId) {
  const id = String(jobId || '').trim();
  if (!id || id.length > 100) throw new Error('Cần job_id hợp lệ để đọc chỉ số đánh giá P10.');
  return { operation: 'read', job_id: id };
}

export function validateOverview(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
      || value.metrics_status !== 'request_summaries_only' || value.completeness !== 'unknown'
      || value.native_collector_acceptance !== 'not_verified' || !count(value.window_seconds, 86400) || value.window_seconds < 60
      || !count(value.sample_count, 10000)) throw new Error('Dữ liệu giám sát không hợp lệ.');
  const total = value.sample_count;
  if (!['error_count', 'partial_count', 'denied_count', 'known_cost_count', 'measured_cost_count', 'estimated_cost_count'].every(k => count(value[k], total))
      || value.measured_cost_count + value.estimated_cost_count !== value.known_cost_count
      || !measurement(value.p50_ms, 180000) || !measurement(value.p95_ms, 180000)
      || !measurement(value.error_rate, 1) || !measurement(value.cost_usd, 1000000000)
      || (total === 0 && (value.p50_ms !== null || value.p95_ms !== null || value.error_rate !== null))
      || (value.known_cost_count === 0 && value.cost_usd !== null)
      || (value.known_cost_count > 0 && value.cost_usd === null)) throw new Error('Dữ liệu giám sát không hợp lệ.');
  return value;
}

export function validateTraceSummaries(rows) {
  if (!Array.isArray(rows) || rows.length > 100) throw new Error('Danh sách truy vết không hợp lệ.');
  for (const row of rows) {
    if (!row || typeof row !== 'object' || !HEX64.test(String(row.request_ref || ''))
        || typeof row.project !== 'string' || typeof row.action !== 'string'
        || !count(row.recorded_ms, MAX_SAFE_DISPLAY_INT)
        || !row.summary || typeof row.summary !== 'object'
        || !measurement(row.summary.duration_ms, 180000) || row.summary.duration_ms === null) {
      throw new Error('Bản ghi truy vết không hợp lệ.');
    }
  }
  return rows;
}

export function validateTraceTree(tree) {
  if (!tree || typeof tree !== 'object' || !HEX64.test(String(tree.request_ref || ''))
      || !Array.isArray(tree.spans) || tree.spans.length > 64) {
    throw new Error('Cây span truy vết không hợp lệ.');
  }
  for (const span of tree.spans) {
    if (!span || typeof span !== 'object'
        || !HEX32.test(String(span.trace_id || ''))
        || !HEX16.test(String(span.span_id || ''))
        || (span.parent_span_id !== '' && !HEX16.test(String(span.parent_span_id || '')))
        || !ALLOWED_SPAN_KINDS.has(span.kind)
        || !ALLOWED_SPAN_STATUS.has(span.status)
        || typeof span.name !== 'string' || !span.name || span.name.length > 100 || SENSITIVE_TEXT.test(span.name)
        || !measurement(span.duration_ms, 180000) || span.duration_ms === null
        || !span.metadata || typeof span.metadata !== 'object' || Array.isArray(span.metadata)) {
      throw new Error('Span không hợp lệ hoặc chứa dữ liệu không được phép.');
    }
    for (const [k, v] of Object.entries(span.metadata)) {
      if (NUM_META_KEYS.has(k)) {
        if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 10_000_000) {
          throw new Error('Giá trị số span không hợp lệ.');
        }
      } else if (STR_META_KEYS.has(k)) {
        if (typeof v !== 'string' || v.length > 100 || SENSITIVE_TEXT.test(v)) {
          throw new Error('Thuộc tính chuỗi span không hợp lệ hoặc chứa dữ liệu nhạy cảm.');
        }
      } else {
        throw new Error('Thuộc tính span nằm ngoài danh sách cho phép.');
      }
    }
  }
  return tree;
}

export function validateReleaseList(rows) {
  if (!Array.isArray(rows) || rows.length > 200) throw new Error('Danh sách phiên bản không hợp lệ.');
  for (const r of rows) {
    if (!r || typeof r !== 'object' || typeof r.release_id !== 'string' || !r.release_id
        || typeof r.role !== 'string' || typeof r.model !== 'string'
        || !['stable', 'candidate', 'retired'].includes(r.status)) {
      throw new Error('Bản ghi phiên bản không hợp lệ.');
    }
  }
  return rows;
}

export function validateCanaryList(rows) {
  if (!Array.isArray(rows) || rows.length > 50) throw new Error('Danh sách canary không hợp lệ.');
  for (const c of rows) {
    if (!c || typeof c !== 'object' || typeof c.canary_id !== 'string' || typeof c.release_id !== 'string'
        || !count(c.percent, 50) || c.percent < 1
        || !count(c.min_samples, 1000) || c.min_samples < 1
        || !count(c.window_seconds, 86400) || c.window_seconds < 60
        || !measurement(c.max_error_rate, 1) || c.max_error_rate === null
        || !['running', 'rolled_back', 'promoted'].includes(c.status)) {
      throw new Error('Bản ghi canary không hợp lệ.');
    }
  }
  return rows;
}

export function validateFaults(rows) {
  if (!Array.isArray(rows) || rows.length > 50) throw new Error('Danh sách diễn tập lỗi không hợp lệ.');
  for (const f of rows) {
    if (!f || typeof f !== 'object' || typeof f.tool_name !== 'string' || !/^[a-z][a-z0-9_]{0,59}$/.test(f.tool_name)
        || !count(f.delay_ms, 30000) || typeof f.fail !== 'boolean' || !count(f.expires_ms, MAX_SAFE_DISPLAY_INT)) {
      throw new Error('Cấu hình diễn tập lỗi không hợp lệ.');
    }
  }
  return rows;
}

export function validateAlerts(rows) {
  if (!Array.isArray(rows) || rows.length > 100) throw new Error('Danh sách cảnh báo không hợp lệ.');
  for (const a of rows) {
    if (!a || typeof a !== 'object' || typeof a.alert_key !== 'string' || typeof a.rule !== 'string'
        || typeof a.subject !== 'string' || typeof a.severity !== 'string' || typeof a.message !== 'string'
        || SENSITIVE_TEXT.test(a.message) || SENSITIVE_TEXT.test(a.subject)
        || !count(a.recorded_ms, MAX_SAFE_DISPLAY_INT)) {
      throw new Error('Bản ghi cảnh báo không hợp lệ.');
    }
  }
  return rows;
}

function checkSafeJson(value, depth = 0) {
  if (depth > 12) throw new Error('Cấu trúc phản hồi quá sâu.');
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || Math.abs(value) > MAX_SAFE_DISPLAY_INT) {
      throw new Error('Số không hữu hạn hoặc vượt giới hạn 15 chữ số trong phản hồi.');
    }
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > 5000) throw new Error('Mảng phản hồi vượt giới hạn.');
    for (const item of value) checkSafeJson(item, depth + 1);
    return;
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (FORBIDDEN_ENVELOPE_KEYS.has(k)) throw new Error('Phản hồi chứa trường không được phép.');
      checkSafeJson(v, depth + 1);
    }
    return;
  }
  throw new Error('Kiểu dữ liệu phản hồi không hợp lệ.');
}

export function validateProjectEnvelope(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Phản hồi tác vụ không hợp lệ.');
  checkSafeJson(value);
  if (JSON.stringify(value).length > MAX_ENVELOPE_BYTES) throw new Error('Phản hồi vượt quá giới hạn 10 MiB.');
  return value;
}
