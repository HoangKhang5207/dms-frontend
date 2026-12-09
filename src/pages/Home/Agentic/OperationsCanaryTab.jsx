import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Empty, Input, InputNumber, Select, Space, Table, Tag } from 'antd';
import { postOperationsCanary, postOperationsRollback } from '../../../api/agenticApi';
import { formatViNumber } from '../AgentAnalysis/agentResults';
import { agenticErrorMessage, formatRate, validateCanaryList, validateReleaseList } from './projectResults';

const ROLES = ['writer', 'router', 'planner', 'critic', 'coder', 'file_planner'];
const MODELS = ['qwen2.5:7b', 'qwen2.5:14b'];

export default function OperationsCanaryTab({ refresh, onDenied }) {
  const [rev, setRev] = useState(0);
  const [state, setState] = useState({ loading: true, releases: [], canaries: [], error: null, notice: null });
  const [relForm, setRelForm] = useState({ release_id: '', role: 'writer', model: 'qwen2.5:14b', prompt_version: 'v2', prompt_suffix: '', status: 'candidate' });
  const [canaryForm, setCanaryForm] = useState({ release_id: '', percent: 10, min_samples: 5, window_seconds: 300, max_error_rate: 0.2 });
  const [busy, setBusy] = useState(false);
  const mutateRef = useRef(null);

  useEffect(() => () => {
    if (mutateRef.current) mutateRef.current.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setState(s => ({ ...s, loading: true, error: null }));
    Promise.all([
      postOperationsCanary({ operation: 'list_releases' }, { signal: controller.signal }).then(validateReleaseList),
      postOperationsCanary({ operation: 'status' }, { signal: controller.signal }).then(validateCanaryList),
    ]).then(([releases, canaries]) => {
      if (!controller.signal.aborted) setState(s => ({ ...s, loading: false, releases, canaries, error: null }));
    }).catch(error => {
      if (controller.signal.aborted) return;
      const msg = agenticErrorMessage(error);
      if (error.response?.status === 403) { setState({ loading: false, releases: [], canaries: [], error: null, notice: null }); onDenied(msg); refresh(); }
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
      await fn(controller.signal);
      if (controller.signal.aborted) return;
      setState(s => ({ ...s, notice: okText }));
      setRev(n => n + 1);
    } catch (error) {
      if (controller.signal.aborted) return;
      const msg = agenticErrorMessage(error);
      if (error.response?.status === 403) {
        setState({ loading: false, releases: [], canaries: [], error: null, notice: null });
        onDenied(msg);
        refresh();
      } else {
        setState(s => ({ ...s, error: msg }));
      }
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  };

  const handleRollback = canaryId => mutate(
    signal => postOperationsRollback(canaryId, 'Manual operator rollback', { signal }),
    `Đã thực hiện rollback idempotent cho canary ${canaryId}.`,
  );

  const canaryCols = [
    { title: 'Canary ID', dataIndex: 'canary_id', key: 'cid' },
    { title: 'Phiên bản', key: 'rel', render: (_, c) => `${c.release_id} (${c.role})` },
    { title: 'Lưu lượng', dataIndex: 'percent', key: 'pct', render: v => `${v}%` },
    { title: 'Mẫu / Lỗi (cửa sổ)', key: 'win', render: (_, c) => `${formatViNumber(c.window_samples ?? 0)} mẫu · ${formatRate(c.window_error_rate ?? null)}` },
    { title: 'Trạng thái', dataIndex: 'status', key: 'st', render: v => <Tag color={v === 'running' ? 'blue' : v === 'rolled_back' ? 'orange' : 'green'}>{v}</Tag> },
    {
      title: 'Hành động', key: 'act',
      render: (_, c) => (
        <Button danger size="small" disabled={busy} onClick={() => handleRollback(c.canary_id)}>
          {c.status === 'rolled_back' ? 'Xác nhận Rollback' : 'Rollback ngay'}
        </Button>
      ),
    },
  ];

  const canRegister = relForm.release_id.trim().length > 0 && relForm.prompt_version.trim().length > 0;

  return (
    <div className="agentic-page">
      <div aria-live="polite">
        {state.error && <Alert type="error" showIcon message={state.error} />}
        {state.notice && <Alert type="success" showIcon message={state.notice} />}
      </div>
      <Card className="agentic-card" title="Đăng ký phiên bản Model / Prompt">
        <form className="agentic-form-row" onSubmit={e => {
          e.preventDefault();
          if (!canRegister) return;
          mutate(signal => postOperationsCanary({
            operation: 'register_release',
            ...relForm,
            release_id: relForm.release_id.trim(),
            prompt_version: relForm.prompt_version.trim(),
          }, { signal }), 'Đã đăng ký phiên bản mới.');
        }}>
          <div className="agentic-field">
            <label htmlFor="rel-id">Mã phiên bản</label>
            <Input id="rel-id" placeholder="rel-v2" value={relForm.release_id} onChange={e => setRelForm(f => ({ ...f, release_id: e.target.value }))} />
          </div>
          <div className="agentic-field">
            <label htmlFor="rel-role">Vai trò</label>
            <Select id="rel-role" value={relForm.role} options={ROLES.map(r => ({ value: r, label: r }))} onChange={role => setRelForm(f => ({ ...f, role }))} />
          </div>
          <div className="agentic-field">
            <label htmlFor="rel-model">Model nội bộ</label>
            <Select id="rel-model" value={relForm.model} options={MODELS.map(m => ({ value: m, label: m }))} onChange={model => setRelForm(f => ({ ...f, model }))} />
          </div>
          <div className="agentic-field">
            <label htmlFor="rel-pv">Prompt version</label>
            <Input id="rel-pv" value={relForm.prompt_version} onChange={e => setRelForm(f => ({ ...f, prompt_version: e.target.value }))} />
          </div>
          <div className="agentic-field">
            <label htmlFor="rel-status">Loại</label>
            <Select id="rel-status" value={relForm.status} options={[{ value: 'stable', label: 'stable' }, { value: 'candidate', label: 'candidate' }]} onChange={status => setRelForm(f => ({ ...f, status }))} />
          </div>
          <Button type="primary" htmlType="submit" loading={busy} disabled={!canRegister}>
            Đăng ký phiên bản
          </Button>
        </form>
      </Card>

      <Card className="agentic-card" title="Khởi chạy Canary (mặc định 10% ổn định)">
        <form className="agentic-form-row" onSubmit={e => {
          e.preventDefault();
          if (!canaryForm.release_id) return;
          mutate(signal => postOperationsCanary({ operation: 'start', ...canaryForm }, { signal }), 'Đã khởi chạy canary.');
        }}>
          <div className="agentic-field">
            <label htmlFor="cnr-rel">Chọn phiên bản</label>
            <Select id="cnr-rel" placeholder="Chọn release_id" value={canaryForm.release_id || undefined}
              options={state.releases.filter(r => r.status !== 'retired').map(r => ({ value: r.release_id, label: `${r.release_id} (${r.role} · ${r.model})` }))}
              onChange={release_id => setCanaryForm(f => ({ ...f, release_id }))} />
          </div>
          <div className="agentic-field">
            <label htmlFor="cnr-pct">Tỷ lệ % (1–50)</label>
            <InputNumber id="cnr-pct" min={1} max={50} precision={0} value={canaryForm.percent} onChange={v => setCanaryForm(f => ({ ...f, percent: v ?? 10 }))} style={{ width: '100%' }} />
          </div>
          <div className="agentic-field">
            <label htmlFor="cnr-min">Mẫu tối thiểu</label>
            <InputNumber id="cnr-min" min={1} max={1000} precision={0} value={canaryForm.min_samples} onChange={v => setCanaryForm(f => ({ ...f, min_samples: v ?? 5 }))} style={{ width: '100%' }} />
          </div>
          <div className="agentic-field">
            <label htmlFor="cnr-err">Ngưỡng lỗi tối đa</label>
            <InputNumber id="cnr-err" min={0.01} max={1} step={0.05} value={canaryForm.max_error_rate} onChange={v => setCanaryForm(f => ({ ...f, max_error_rate: v ?? 0.2 }))} style={{ width: '100%' }} />
          </div>
          <Button type="primary" htmlType="submit" loading={busy} disabled={!canaryForm.release_id}>
            Bắt đầu Canary
          </Button>
        </form>
      </Card>

      <Card className="agentic-card" title="Danh sách Canary & Rollback 1 nút" extra={<Button onClick={() => setRev(n => n + 1)} disabled={state.loading}>Làm mới</Button>}>
        <div className="agentic-table-wrap">
          <Table rowKey="canary_id" size="small" loading={state.loading} dataSource={state.canaries} columns={canaryCols}
            pagination={false} locale={{ emptyText: <Empty description="Chưa có phiên canary nào." /> }} />
        </div>
        <Space wrap style={{ marginTop: 12 }}>
          {state.releases.map(r => <Tag key={r.release_id} color={r.status === 'stable' ? 'green' : 'default'}>{r.release_id}: {r.model} ({r.status})</Tag>)}
        </Space>
      </Card>
    </div>
  );
}
