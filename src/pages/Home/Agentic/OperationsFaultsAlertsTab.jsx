import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Empty, InputNumber, Select, Switch, Table, Tag } from 'antd';
import { postOperationsCanary, postOperationsFaults } from '../../../api/agenticApi';
import { formatViNumber } from '../AgentAnalysis/agentResults';
import { agenticErrorMessage, formatTimestamp, validateAlerts, validateFaults } from './projectResults';

const TOOLS = ['get_sewers', 'get_floods', 'get_consumption', 'get_documents', 'get_webdoc_stats', 'get_coordinates'];

export default function OperationsFaultsAlertsTab({ refresh, onDenied }) {
  const [rev, setRev] = useState(0);
  const [state, setState] = useState({ loading: true, faults: [], alerts: [], error: null, notice: null });
  const [faultForm, setFaultForm] = useState({ tool_name: 'get_sewers', delay_ms: 2500, fail: false, ttl_seconds: 120 });
  const [busy, setBusy] = useState(false);
  const mutateRef = useRef(null);

  useEffect(() => () => {
    if (mutateRef.current) mutateRef.current.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setState(s => ({ ...s, loading: true, error: null }));
    Promise.all([
      postOperationsFaults({ operation: 'list' }, { signal: controller.signal }).then(validateFaults),
      postOperationsCanary({ operation: 'alerts', limit: 50 }, { signal: controller.signal }).then(validateAlerts),
    ]).then(([faults, alerts]) => {
      if (!controller.signal.aborted) setState(s => ({ ...s, loading: false, faults, alerts, error: null }));
    }).catch(error => {
      if (controller.signal.aborted) return;
      const msg = agenticErrorMessage(error);
      if (error.response?.status === 403) { setState({ loading: false, faults: [], alerts: [], error: null, notice: null }); onDenied(msg); refresh(); }
      else setState(s => ({ ...s, loading: false, error: msg }));
    });
    return () => controller.abort();
  }, [rev, refresh, onDenied]);

  const mutate = async (fn, okText) => {
    if (mutateRef.current) mutateRef.current.abort();
    const controller = new AbortController();
    mutateRef.current = controller;
    setBusy(true);
    setState(s => ({ ...s, error: null, notice: null }));
    try {
      const res = await fn(controller.signal);
      if (controller.signal.aborted) return;
      setState(s => ({ ...s, notice: typeof okText === 'function' ? okText(res) : okText }));
      setRev(n => n + 1);
    } catch (error) {
      if (controller.signal.aborted) return;
      const msg = agenticErrorMessage(error);
      if (error.response?.status === 403) {
        setState({ loading: false, faults: [], alerts: [], error: null, notice: null });
        onDenied(msg);
        refresh();
      } else {
        setState(s => ({ ...s, error: msg }));
      }
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  };

  const faultCols = [
    { title: 'Công cụ', dataIndex: 'tool_name', key: 'tool' },
    { title: 'Độ trễ giả', dataIndex: 'delay_ms', key: 'delay', render: v => `${formatViNumber(v)} ms` },
    { title: 'Bắt buộc lỗi', dataIndex: 'fail', key: 'fail', render: v => <Tag color={v ? 'red' : 'default'}>{v ? 'Có' : 'Không'}</Tag> },
    { title: 'Tự hết hạn lúc', dataIndex: 'expires_ms', key: 'exp', render: formatTimestamp },
    {
      title: 'Hành động', key: 'act',
      render: (_, f) => (
        <Button size="small" disabled={busy} onClick={() => mutate(signal => postOperationsFaults({ operation: 'clear', tool_name: f.tool_name }, { signal }), `Đã gỡ lỗi giả trên ${f.tool_name}.`)}>
          Gỡ ngay
        </Button>
      ),
    },
  ];

  const alertCols = [
    { title: 'Quy tắc', dataIndex: 'rule', key: 'rule', render: v => <Tag color="volcano">{v}</Tag> },
    { title: 'Đối tượng', dataIndex: 'subject', key: 'sub' },
    { title: 'Mức độ', dataIndex: 'severity', key: 'sev' },
    { title: 'Nội dung cảnh báo', dataIndex: 'message', key: 'msg' },
    { title: 'Thời điểm', dataIndex: 'recorded_ms', key: 'ts', render: formatTimestamp },
  ];

  return (
    <div className="agentic-page">
      <Alert type="warning" showIcon message="Diễn tập lỗi chỉ khả dụng ở môi trường local/test và luôn tự hết hạn theo TTL." />
      <div aria-live="polite">
        {state.error && <Alert type="error" showIcon message={state.error} />}
        {state.notice && <Alert type="success" showIcon message={state.notice} />}
      </div>

      <Card className="agentic-card" title="Gây lỗi giả có TTL (Diễn tập P11)">
        <form className="agentic-form-row" onSubmit={e => {
          e.preventDefault();
          mutate(signal => postOperationsFaults({ operation: 'set', ...faultForm }, { signal }), `Đã kích hoạt lỗi giả TTL ${faultForm.ttl_seconds}s trên ${faultForm.tool_name}.`);
        }}>
          <div className="agentic-field">
            <label htmlFor="flt-tool">Công cụ</label>
            <Select id="flt-tool" value={faultForm.tool_name} options={TOOLS.map(t => ({ value: t, label: t }))} onChange={tool_name => setFaultForm(f => ({ ...f, tool_name }))} />
          </div>
          <div className="agentic-field">
            <label htmlFor="flt-delay">Độ trễ (0–30.000 ms)</label>
            <InputNumber id="flt-delay" min={0} max={30000} step={250} precision={0} value={faultForm.delay_ms} onChange={v => setFaultForm(f => ({ ...f, delay_ms: v ?? 0 }))} style={{ width: '100%' }} />
          </div>
          <div className="agentic-field">
            <label htmlFor="flt-ttl">TTL (1–600 giây)</label>
            <InputNumber id="flt-ttl" min={1} max={600} precision={0} value={faultForm.ttl_seconds} onChange={v => setFaultForm(f => ({ ...f, ttl_seconds: v ?? 120 }))} style={{ width: '100%' }} />
          </div>
          <div className="agentic-field" style={{ flex: '0 0 auto' }}>
            <label htmlFor="flt-fail">Bắt lỗi</label>
            <Switch id="flt-fail" checked={faultForm.fail} onChange={fail => setFaultForm(f => ({ ...f, fail }))} />
          </div>
          <Button type="primary" htmlType="submit" loading={busy}>
            Kích hoạt diễn tập
          </Button>
        </form>
        <div className="agentic-table-wrap" style={{ marginTop: 16 }}>
          <Table rowKey="tool_name" size="small" loading={state.loading} dataSource={state.faults} columns={faultCols}
            pagination={false} locale={{ emptyText: <Empty description="Không có lỗi giả nào đang hoạt động." /> }} />
        </div>
      </Card>

      <Card className="agentic-card" title="Cảnh báo vận hành (SLO ≤ 120 giây)"
        extra={
          <Button type="primary" loading={busy}
            onClick={() => mutate(signal => postOperationsCanary({ operation: 'evaluate_alerts', window_seconds: 120 }, { signal }), res => `Đã kiểm tra cửa sổ 120s: phát sinh ${res?.created ?? 0} cảnh báo mới.`)}>
            Quét cảnh báo ngay (120s)
          </Button>
        }>
        <div className="agentic-table-wrap">
          <Table rowKey="alert_key" size="small" loading={state.loading} dataSource={state.alerts} columns={alertCols}
            pagination={{ pageSize: 10 }} locale={{ emptyText: <Empty description="Chưa có cảnh báo nào được ghi nhận." /> }} />
        </div>
      </Card>
    </div>
  );
}
