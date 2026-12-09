import { useState } from 'react';
import { Button, Card, Input, InputNumber, Space, Switch } from 'antd';
import { executeProjectAction } from '../../../api/agenticApi';
import AgenticShell, { EnvelopeSummary, RequestFeedback } from './AgenticShell';
import { hasAgenticPerm } from './projectResults';
import { useAgenticRequest } from './useAgenticRequest';

function WardReportWorkspace({ gaa, refresh, onDenied }) {
  const [ward, setWard] = useState('Đông Sơn');
  const [year, setYear] = useState(2025);
  const [parallel, setParallel] = useState(true);
  const [includeCoords, setIncludeCoords] = useState(false);
  const reportReq = useAgenticRequest(onDenied, refresh);
  const toolsReq = useAgenticRequest(onDenied, refresh);
  const canTools = hasAgenticPerm(gaa.capabilities, { allOf: ['gaa.ops'] });

  const submit = e => {
    if (e) e.preventDefault();
    if (!ward.trim()) return;
    reportReq.run(signal => executeProjectAction('p4', 'reports', {
      ward: ward.trim(), year, parallel, include_coordinates: includeCoords,
    }, { signal }));
  };

  return (
    <>
      <Card className="agentic-card" title="Lập báo cáo tổng hợp phường (Điều phối đa công cụ)">
        <form className="agentic-form-row" onSubmit={submit}>
          <div className="agentic-field">
            <label htmlFor="p4-ward">Phường</label>
            <Input id="p4-ward" value={ward} onChange={e => setWard(e.target.value)} maxLength={200} />
          </div>
          <div className="agentic-field" style={{ maxWidth: 140 }}>
            <label htmlFor="p4-year">Năm</label>
            <InputNumber id="p4-year" min={1900} max={2100} precision={0} value={year} onChange={v => setYear(v ?? 2025)} style={{ width: '100%' }} />
          </div>
          <div className="agentic-field" style={{ flex: '0 0 auto' }}>
            <label htmlFor="p4-par">Chạy song song</label>
            <Switch id="p4-par" checked={parallel} onChange={setParallel} />
          </div>
          <div className="agentic-field" style={{ flex: '0 0 auto' }}>
            <label htmlFor="p4-coords">Tọa độ hạn chế (MFA)</label>
            <Switch id="p4-coords" checked={includeCoords} onChange={setIncludeCoords} />
          </div>
          <Space wrap>
            <Button type="primary" htmlType="submit" loading={reportReq.loading} disabled={!ward.trim()}>Tạo báo cáo phường</Button>
            {canTools && (
              <Button loading={toolsReq.loading} onClick={() => toolsReq.run(signal => executeProjectAction('p4', 'tools', {}, { signal }))}>
                Danh mục công cụ (Registry)
              </Button>
            )}
          </Space>
        </form>
      </Card>
      <RequestFeedback req={reportReq} label="Đang điều phối công cụ lập báo cáo phường…" />
      <Card className="agentic-card" title="Báo cáo phường & Xử lý mâu thuẫn dữ liệu">
        <EnvelopeSummary response={reportReq.data} emptyText="Chọn phường và năm để chạy điều phối công cụ P4." />
      </Card>
      <RequestFeedback req={toolsReq} label="Đang tải danh mục công cụ…" />
      {toolsReq.data && (
        <Card className="agentic-card" title="Danh mục công cụ máy chủ (Tool Registry)">
          <EnvelopeSummary response={toolsReq.data} />
        </Card>
      )}
    </>
  );
}

export default function WardReportPage() {
  return (
    <AgenticShell
      title="Báo cáo phường & Điều phối công cụ (P4)"
      subtitle="Ưu tiên Chính thức > Đề xuất, CSDL nghiệp vụ > Excel, gắn cờ sai lệch hình học >20%; công cụ tọa độ yêu cầu gaa.restricted + MFA."
      headingId="p4-heading"
      requiredPerm={{ allOf: ['gaa.analytics'] }}
      deniedTitle="Bạn chưa có quyền lập báo cáo phân tích (gaa.analytics)"
    >
      {props => <WardReportWorkspace {...props} />}
    </AgenticShell>
  );
}
