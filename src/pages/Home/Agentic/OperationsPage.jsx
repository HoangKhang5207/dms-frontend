import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Result, Select, Spin, Statistic, Tabs, Typography } from 'antd';
import { useGaa } from '../../../contexts/useGaa';
import { getOperationsOverview } from '../../../api/agenticApi';
import { formatViNumber } from '../AgentAnalysis/agentResults';
import { agenticErrorMessage, formatRate, hasAgenticPerm, validateOverview } from './projectResults';
import OperationsTracesTab from './OperationsTracesTab';
import OperationsCanaryTab from './OperationsCanaryTab';
import OperationsFaultsAlertsTab from './OperationsFaultsAlertsTab';
import './AgenticWorkspace.css';
import './OperationsPage.css';

function Overview({ windowSeconds, onWindowChange, refresh, onDenied }) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState({ loading: true, value: null, error: null });
  useEffect(() => {
    const controller = new AbortController();
    setState({ loading: true, value: null, error: null });
    getOperationsOverview({ windowSeconds, signal: controller.signal }).then(validateOverview).then(value => {
      if (!controller.signal.aborted) setState({ loading: false, value, error: null });
    }).catch(error => {
      if (controller.signal.aborted) return;
      const msg = agenticErrorMessage(error);
      setState({ loading: false, value: null, error: error.response?.status === 403 ? null : msg });
      if (error.response?.status === 403) { onDenied(msg); refresh(); }
    });
    return () => controller.abort();
  }, [windowSeconds, revision, refresh, onDenied]);
  const value = state.value;
  const display = (number, unit = '') => number === null ? 'Chưa có dữ liệu' : `${formatViNumber(number)}${unit}`;
  return (
    <div className="agentic-operations">
      <div className="agentic-operations-heading">
        <div>
          <Typography.Paragraph type="secondary" style={{ margin: 0 }}>
            Tổng quan các yêu cầu đã được ghi nhận trong cửa sổ thời gian đã chọn.
          </Typography.Paragraph>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Select aria-label="Cửa sổ thống kê" value={windowSeconds} onChange={onWindowChange}
            options={[{ value: 300, label: '5 phút' }, { value: 3600, label: '1 giờ' }, { value: 86400, label: '24 giờ' }]} />
          <Button onClick={() => setRevision(n => n + 1)} disabled={state.loading}>Làm mới</Button>
        </div>
      </div>
      <Alert type="info" showIcon message="Chỉ bao gồm các mẫu yêu cầu đã ghi nhận"
        description="Mức độ đầy đủ chưa xác định. Lưu trữ tại hệ thống thu thập chưa được xác minh." />
      <div aria-live="polite">
        {state.loading && <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Spin size="small" /><span>Đang tải dữ liệu…</span></div>}
        {state.error && <Alert type="error" showIcon message={state.error} action={<Button onClick={() => setRevision(n => n + 1)}>Thử lại</Button>} />}
      </div>
      {value && <>
        <p>{value.sample_count === 0 ? 'Chưa có yêu cầu được ghi nhận trong khoảng thời gian này.' : `${formatViNumber(value.sample_count)} yêu cầu được ghi nhận.`}</p>
        <div className="agentic-operations-grid">
          <Card><Statistic title="Độ trễ trung vị" value={display(value.p50_ms, ' ms')} /></Card>
          <Card><Statistic title="Độ trễ P95" value={display(value.p95_ms, ' ms')} /></Card>
          <Card><Statistic title="Yêu cầu lỗi" value={formatViNumber(value.error_count)} /><span>Tỷ lệ: {formatRate(value.error_rate)}</span></Card>
          <Card><Statistic title="Chi phí đã biết" value={display(value.cost_usd, ' USD')} /><span>{formatViNumber(value.known_cost_count)} mẫu có chi phí · {formatViNumber(value.estimated_cost_count)} ước tính</span></Card>
        </div>
        <p className="agentic-operations-note">Số liệu chi phí chỉ cộng các mẫu có thông tin; không đại diện cho tổng thanh toán.</p>
      </>}
    </div>
  );
}

function OperationsWorkspace({ refresh, onDenied }) {
  const [windowSeconds, setWindowSeconds] = useState(3600);
  const [tab, setTab] = useState('overview');
  return (
    <section className="agentic-operations" aria-labelledby="operations-heading">
      <div className="agentic-operations-heading">
        <div>
          <Typography.Title level={2} id="operations-heading">Giám sát vận hành</Typography.Title>
          <Typography.Paragraph type="secondary" style={{ margin: 0 }}>
            P11 — Tổng quan, cây span truy vết, canary 10% / rollback 1 nút, diễn tập lỗi TTL và cảnh báo ≤ 120 giây.
          </Typography.Paragraph>
        </div>
      </div>
      <Tabs activeKey={tab} onChange={setTab} destroyOnHidden items={[
        { key: 'overview', label: 'Tổng quan', children: <Overview windowSeconds={windowSeconds} onWindowChange={setWindowSeconds} refresh={refresh} onDenied={onDenied} /> },
        { key: 'traces', label: 'Truy vết & Spans', children: <OperationsTracesTab windowSeconds={windowSeconds} refresh={refresh} onDenied={onDenied} /> },
        { key: 'canary', label: 'Canary & Rollback', children: <OperationsCanaryTab refresh={refresh} onDenied={onDenied} /> },
        { key: 'faults', label: 'Diễn tập lỗi & Cảnh báo', children: <OperationsFaultsAlertsTab refresh={refresh} onDenied={onDenied} /> },
      ]} />
    </section>
  );
}

export default function OperationsPage() {
  const gaa = useGaa();
  const [denial, setDenial] = useState(null);
  const handleDenied = useCallback(message => {
    setDenial({ identity: gaa.identity, message });
  }, [gaa.identity]);

  if (!gaa.enabled) return <Result status="404" title="Tính năng chưa được bật" />;
  if (gaa.loading) return <div className="gaa-loading"><Spin tip="Đang kiểm tra quyền"><div /></Spin></div>;
  if (gaa.error) return <Alert type="error" showIcon message={gaa.error} action={<Button onClick={() => gaa.refresh()}>Thử lại</Button>} />;
  if (!hasAgenticPerm(gaa.capabilities, { allOf: ['gaa.ops'] })) return <Result status="403" title="Bạn chưa có quyền giám sát vận hành" />;
  return <>
    <div aria-live="polite">
      {denial?.identity === gaa.identity && <Alert type="error" showIcon message={denial.message} />}
    </div>
    <OperationsWorkspace key={`${gaa.identity}|${JSON.stringify(gaa.capabilities)}`} refresh={gaa.refresh} onDenied={handleDenied} />
  </>;
}
