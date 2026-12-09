import { useState } from 'react';
import { Button, Card, Input, Space } from 'antd';
import { executeProjectAction } from '../../../api/agenticApi';
import AgenticShell, { EnvelopeSummary, RequestFeedback } from './AgenticShell';
import { useAgenticRequest } from './useAgenticRequest';

function ExtractionWorkspace({ refresh, onDenied }) {
  const [docIdsText, setDocIdsText] = useState('');
  const extractReq = useAgenticRequest(onDenied, refresh);
  const logReq = useAgenticRequest(onDenied, refresh);

  const ids = docIdsText.split(/[\s,;]+/).map(s => s.trim()).filter(Boolean).slice(0, 5);

  const runExtraction = e => {
    if (e) e.preventDefault();
    if (!ids.length) return;
    extractReq.run(signal => executeProjectAction('p1', 'extractions', { document_ids: ids }, { signal }));
  };

  return (
    <>
      <Card className="agentic-card" title="Trích xuất hồ sơ theo DMS Document ID">
        <form className="agentic-form-row" onSubmit={runExtraction}>
          <div className="agentic-field">
            <label htmlFor="p1-doc-ids">Danh sách Document ID (tối đa 5, cách nhau bằng dấu phẩy)</label>
            <Input id="p1-doc-ids" placeholder="Ví dụ: 101, 102" value={docIdsText} onChange={e => setDocIdsText(e.target.value)} maxLength={200} />
          </div>
          <Space wrap>
            <Button type="primary" htmlType="submit" loading={extractReq.loading} disabled={ids.length === 0}>Trích xuất</Button>
            <Button loading={logReq.loading} onClick={() => logReq.run(signal => executeProjectAction('p1', 'validation-log', {}, { signal }))}>
              Xem nhật ký kiểm lệ
            </Button>
          </Space>
        </form>
      </Card>
      <RequestFeedback req={extractReq} label="Đang trích xuất hồ sơ…" />
      <Card className="agentic-card" title="Kết quả trích xuất (Schema + Độ tin cậy)">
        <EnvelopeSummary response={extractReq.data} emptyText="Nhập DMS Document ID hợp lệ và nhấn Trích xuất." />
      </Card>
      <RequestFeedback req={logReq} label="Đang tải nhật ký kiểm lệ…" />
      {logReq.data && (
        <Card className="agentic-card" title="Nhật ký kiểm lệ (P1 Validation Log)">
          <EnvelopeSummary response={logReq.data} />
        </Card>
      )}
    </>
  );
}

export default function ExtractionPage() {
  return (
    <AgenticShell
      title="Trích xuất hồ sơ có cấu trúc (P1)"
      subtitle="Trích xuất JSON theo schema đóng gói; độ tin cậy < 0,7 tự chuyển sang hàng chờ phê duyệt P6; tài liệu chưa OCR báo trạng thái rõ ràng."
      headingId="p1-heading"
      requiredPerm={{ allOf: ['gaa.search'] }}
      deniedTitle="Bạn chưa có quyền tìm kiếm/trích xuất tài liệu (gaa.search)"
    >
      {props => <ExtractionWorkspace {...props} />}
    </AgenticShell>
  );
}
