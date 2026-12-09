import { useState } from 'react';
import { Alert, Button, Card, Input, InputNumber, Select, Space, Tabs } from 'antd';
import { executeProjectAction } from '../../../api/agenticApi';
import AgenticShell, { EnvelopeSummary, RequestFeedback } from './AgenticShell';
import { buildP9ComparePayload, buildP9DebatePayload, buildP10MetricsPayload, hasAgenticPerm } from './projectResults';
import { useAgenticRequest } from './useAgenticRequest';

function P9Panel({ gaa, refresh, onDenied }) {
  const [ward, setWard] = useState('Hạc Thành');
  const [budget, setBudget] = useState(200);
  const [mode, setMode] = useState('single');
  const debateReq = useAgenticRequest(onDenied, refresh);
  const cmpReq = useAgenticRequest(onDenied, refresh);
  const canCompare = hasAgenticPerm(gaa.capabilities, { allOf: ['gaa.ops'] });

  const submitDebate = e => {
    if (e) e.preventDefault();
    if (!ward.trim()) return;
    const payload = buildP9DebatePayload(ward, budget, mode);
    debateReq.run(signal => executeProjectAction('p9', 'debate', payload, { signal }));
  };

  return (
    <div className="agentic-page">
      <Card className="agentic-card" title="Tranh luận phương án nạo vét (P9 — Single mặc định, Multi thử nghiệm)">
        <form className="agentic-form-row" onSubmit={submitDebate}>
          <div className="agentic-field">
            <label htmlFor="p9-ward">Phường</label>
            <Input id="p9-ward" value={ward} onChange={e => setWard(e.target.value)} maxLength={200} />
          </div>
          <div className="agentic-field" style={{ maxWidth: 180 }}>
            <label htmlFor="p9-budget">Ngân sách tối đa (triệu đồng)</label>
            <InputNumber id="p9-budget" min={1} max={1000} value={budget} onChange={v => setBudget(v ?? 200)} style={{ width: '100%' }} />
          </div>
          <div className="agentic-field" style={{ maxWidth: 220 }}>
            <label htmlFor="p9-mode">Chế độ</label>
            <Select id="p9-mode" value={mode} onChange={setMode} options={[
              { value: 'single', label: 'Single-agent (Mặc định)' },
              { value: 'multi', label: 'Multi-agent Debate (Thử nghiệm)' },
            ]} />
          </div>
          <Space wrap>
            <Button type="primary" htmlType="submit" loading={debateReq.loading} disabled={!ward.trim()}>
              Chạy lập phương án
            </Button>
            {canCompare && (
              <Button loading={cmpReq.loading} disabled={!ward.trim()}
                onClick={() => cmpReq.run(signal => executeProjectAction('p9', 'comparisons', buildP9ComparePayload(ward, budget), { signal }))}>
                So sánh A/B (1 cặp)
              </Button>
            )}
          </Space>
        </form>
      </Card>
      <RequestFeedback req={debateReq} label="Đang lập phương án nạo vét P9…" />
      <Card className="agentic-card" title="Kết quả phương án P9 (Kiểm ngân sách ≤ 200 triệu bằng code)">
        <EnvelopeSummary response={debateReq.data} emptyText="Chọn phường và chế độ để chạy P9." />
      </Card>
      <RequestFeedback req={cmpReq} label="Đang so sánh A/B P9…" />
      {cmpReq.data && <Card className="agentic-card" title="Kết quả so sánh A/B P9"><EnvelopeSummary response={cmpReq.data} /></Card>}
    </div>
  );
}

function P10Panel({ gaa, refresh, onDenied }) {
  const [ward, setWard] = useState('Đông Sơn');
  const [year, setYear] = useState(2025);
  const [jobId, setJobId] = useState('');
  const reportReq = useAgenticRequest(onDenied, refresh);
  const metricsReq = useAgenticRequest(onDenied, refresh);
  const canMetrics = hasAgenticPerm(gaa.capabilities, { allOf: ['gaa.ops', 'gaa.analytics'] });

  const submitReport = e => {
    if (e) e.preventDefault();
    if (!ward.trim()) return;
    reportReq.run(signal => executeProjectAction('p10', 'reports', { ward: ward.trim(), year }, { signal }));
  };

  return (
    <div className="agentic-page">
      <Alert type="info" showIcon message="Hiệu chỉnh điểm chấm người thật (10 bài) chưa hoàn tất — chỉ hiển thị kết quả giao thức Writer/Judge nội bộ." />
      <Card className="agentic-card" title="Sinh báo cáo tuần có tự phản biện (P10 — Writer / Judge, ≤ 2 vòng sửa)">
        <form className="agentic-form-row" onSubmit={submitReport}>
          <div className="agentic-field">
            <label htmlFor="p10-ward">Phường</label>
            <Input id="p10-ward" value={ward} onChange={e => setWard(e.target.value)} maxLength={200} />
          </div>
          <div className="agentic-field" style={{ maxWidth: 140 }}>
            <label htmlFor="p10-year">Năm</label>
            <InputNumber id="p10-year" min={1900} max={2100} precision={0} value={year} onChange={v => setYear(v ?? 2025)} style={{ width: '100%' }} />
          </div>
          <Button type="primary" htmlType="submit" loading={reportReq.loading} disabled={!ward.trim()}>
            Sinh báo cáo & Phản biện
          </Button>
        </form>
      </Card>
      <RequestFeedback req={reportReq} label="Đang sinh báo cáo & chấm Judge P10…" />
      <Card className="agentic-card" title="Báo cáo tuần & Điểm Judge">
        <EnvelopeSummary response={reportReq.data} emptyText="Chọn phường và nhấn Sinh báo cáo để chạy chu trình Writer → Judge." />
      </Card>

      {canMetrics && (
        <Card className="agentic-card" title="Đọc chỉ số đánh giá bền vững P10 (Job ID)">
          <form className="agentic-form-row" onSubmit={e => {
            e.preventDefault();
            if (!jobId.trim()) return;
            metricsReq.run(signal => executeProjectAction('p10', 'metrics', buildP10MetricsPayload(jobId), { signal }));
          }}>
            <div className="agentic-field">
              <label htmlFor="p10-job">Mã tác vụ đánh giá (job_id)</label>
              <Input id="p10-job" placeholder="Nhập job_id từ Evaluator Job P10" value={jobId} onChange={e => setJobId(e.target.value)} maxLength={100} />
            </div>
            <Button htmlType="submit" loading={metricsReq.loading} disabled={!jobId.trim()}>
              Xem chỉ số cải thiện
            </Button>
          </form>
          <div style={{ marginTop: 12 }}>
            <RequestFeedback req={metricsReq} label="Đang tải chỉ số đánh giá P10…" />
          </div>
          {metricsReq.data && <div style={{ marginTop: 12 }}><EnvelopeSummary response={metricsReq.data} /></div>}
        </Card>
      )}
    </div>
  );
}

export default function DebatePage() {
  return (
    <AgenticShell
      title="Tranh luận đa tác tử (P9) & Báo cáo phản biện (P10)"
      subtitle="Single-agent là mặc định cho đến khi phép đo A/B lặp chứng minh Multi-agent vượt trội; Writer/Judge giới hạn ≤ 2 vòng viết lại."
      headingId="p9-p10-heading"
      requiredPerm={{ allOf: ['gaa.analytics'] }}
      deniedTitle="Bạn chưa có quyền sử dụng chức năng P9/P10 (gaa.analytics)"
    >
      {props => (
        <Tabs destroyOnHidden items={[
          { key: 'p9', label: 'Tranh luận phương án (P9)', children: <P9Panel {...props} /> },
          { key: 'p10', label: 'Báo cáo tuần & Phản biện (P10)', children: <P10Panel {...props} /> },
        ]} />
      )}
    </AgenticShell>
  );
}
