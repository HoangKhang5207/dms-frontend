import { useCallback, useState } from 'react';
import { Alert, Button, Card, Result, Space, Spin, Tag, Typography } from 'antd';
import { useGaa } from '../../../contexts/useGaa';
import { formatViNumber } from '../AgentAnalysis/agentResults';
import { hasAgenticPerm } from './projectResults';
import './AgenticWorkspace.css';

const STATUS_META = {
  ok: { color: 'green', label: 'Thành công' },
  completed: { color: 'green', label: 'Hoàn tất' },
  partial: { color: 'orange', label: 'Một phần / Chưa đủ nguồn' },
  pending_source: { color: 'gold', label: 'Thiếu dữ liệu nguồn' },
  pending_ocr: { color: 'gold', label: 'Chờ OCR tài liệu' },
  pending_review: { color: 'blue', label: 'Chờ phê duyệt' },
  unavailable: { color: 'red', label: 'Không khả dụng' },
  error: { color: 'red', label: 'Lỗi' },
  denied: { color: 'red', label: 'Từ chối quyền' },
};

export function RequestFeedback({ req, label = 'Đang xử lý yêu cầu…' }) {
  return (
    <div aria-live="polite">
      {req.loading && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Spin size="small" />
          <span>{label}</span>
          <Button size="small" onClick={req.abort}>Hủy chờ</Button>
        </div>
      )}
      {req.error && <Alert type="error" showIcon message={req.error} />}
    </div>
  );
}

export function EnvelopeSummary({ response, emptyText = 'Chưa có kết quả.' }) {
  if (!response) return <p className="agentic-note">{emptyText}</p>;
  const badge = STATUS_META[response.status] || { color: 'default', label: String(response.status || 'Không xác định') };
  const usage = response.usage && typeof response.usage === 'object' ? response.usage : null;
  const data = response.data !== undefined ? response.data : response;
  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Tag color={badge.color}>{badge.label}</Tag>
        {response.request_id && <Tag>ID: {String(response.request_id).slice(0, 12)}</Tag>}
        {usage?.model && <Tag color="blue">Model: {String(usage.model)}</Tag>}
        {usage?.release_id && <Tag color="cyan">Release: {String(usage.release_id)}</Tag>}
        {typeof usage?.input_tokens === 'number' && <Tag>In: {formatViNumber(usage.input_tokens)}</Tag>}
        {typeof usage?.output_tokens === 'number' && <Tag>Out: {formatViNumber(usage.output_tokens)}</Tag>}
        {typeof usage?.cost_usd === 'number' && <Tag>Chi phí: {formatViNumber(usage.cost_usd)} USD ({String(usage.cost_source || 'không rõ')})</Tag>}
      </Space>
      {typeof data?.answer === 'string' && (
        <Card size="small" className="agentic-card" title="Câu trả lời">
          <Typography.Paragraph style={{ marginBottom: 0, whiteSpace: 'pre-wrap' }}>{data.answer}</Typography.Paragraph>
        </Card>
      )}
      <pre className="agentic-pre">{JSON.stringify(data, null, 2)}</pre>
    </Space>
  );
}

export default function AgenticShell({ title, subtitle, headingId, requiredPerm, deniedTitle, notice, children }) {
  const gaa = useGaa();
  const [denial, setDenial] = useState(null);
  const handleDenied = useCallback(message => {
    setDenial({ identity: gaa.identity, message });
  }, [gaa.identity]);

  if (!gaa.enabled) return <Result status="404" title="Tính năng Agentic AI chưa được bật" />;
  if (gaa.loading) return <div className="gaa-loading"><Spin tip="Đang kiểm tra quyền truy cập"><div /></Spin></div>;
  if (gaa.error) return <Alert type="error" showIcon message={gaa.error} action={<Button onClick={() => gaa.refresh()}>Thử lại</Button>} />;
  if (requiredPerm && !hasAgenticPerm(gaa.capabilities, requiredPerm)) {
    return <Result status="403" title={deniedTitle || 'Bạn chưa có quyền truy cập chức năng này'} />;
  }

  const identityKey = `${gaa.identity}|${JSON.stringify(gaa.capabilities)}`;
  return (
    <section className="agentic-page" aria-labelledby={headingId}>
      <div className="agentic-header">
        <div>
          <Typography.Title level={2} id={headingId}>{title}</Typography.Title>
          {subtitle && <Typography.Paragraph>{subtitle}</Typography.Paragraph>}
        </div>
      </div>
      {notice && <Alert type="info" showIcon message={notice.title} description={notice.description} />}
      <div aria-live="polite">
        {denial?.identity === gaa.identity && <Alert type="error" showIcon message={denial.message} />}
      </div>
      <div key={identityKey} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {children({
          gaa,
          refresh: gaa.refresh,
          onDenied: handleDenied,
        })}
      </div>
    </section>
  );
}
