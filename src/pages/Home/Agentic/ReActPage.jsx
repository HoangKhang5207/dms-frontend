import { useState } from 'react';
import { Button, Card, Input } from 'antd';
import { executeProjectAction } from '../../../api/agenticApi';
import AgenticShell, { EnvelopeSummary, RequestFeedback } from './AgenticShell';
import { buildP3RunPayload } from './projectResults';
import { useAgenticRequest } from './useAgenticRequest';

function ReActWorkspace({ refresh, onDenied }) {
  const [question, setQuestion] = useState('');
  const req = useAgenticRequest(onDenied, refresh);

  const submit = e => {
    if (e) e.preventDefault();
    if (!question.trim()) return;
    const payload = buildP3RunPayload(question);
    req.run(signal => executeProjectAction('p3', 'runs', payload, { signal }));
  };

  return (
    <>
      <Card className="agentic-card" title="Khởi chạy vòng lặp điều tra ReAct">
        <form className="agentic-form-row" onSubmit={submit}>
          <div className="agentic-field" style={{ flex: '2 1 320px' }}>
            <label htmlFor="p3-question">Câu hỏi điều tra (≤ 1.000 ký tự, ≤ 8 vòng, ≤ 60 giây)</label>
            <Input id="p3-question" placeholder="Ví dụ: Tổng hợp điểm ngập và tuyến cống ưu tiên nạo vét tại phường Hạc Thành"
              value={question} onChange={e => setQuestion(e.target.value)} maxLength={1000} />
          </div>
          <Button type="primary" htmlType="submit" loading={req.loading} disabled={!question.trim()}>Chạy ReAct</Button>
        </form>
      </Card>
      <RequestFeedback req={req} label="Đang chạy vòng điều tra ReAct…" />
      <Card className="agentic-card" title="Kết quả & Tóm tắt bước công cụ (không hiển thị chuỗi suy nghĩ thô)">
        <EnvelopeSummary response={req.data} emptyText="Nhập yêu cầu điều tra nhiều bước và nhấn Chạy ReAct." />
      </Card>
    </>
  );
}

export default function ReActPage() {
  return (
    <AgenticShell
      title="Điều tra đa bước ReAct (P3)"
      subtitle="Giới hạn cứng ≤ 8 lượt, 60 giây, chặn lặp hành động trùng và dừng an toàn sau 2 lỗi liên tiếp."
      headingId="p3-heading"
      requiredPerm={{ allOf: ['gaa.analytics'] }}
      deniedTitle="Bạn chưa có quyền phân tích số liệu (gaa.analytics)"
    >
      {props => <ReActWorkspace {...props} />}
    </AgenticShell>
  );
}
