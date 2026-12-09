import { useState } from 'react';
import { Button, Card, Input, List, Tag } from 'antd';
import { executeProjectAction } from '../../../api/agenticApi';
import AgenticShell, { EnvelopeSummary, RequestFeedback } from './AgenticShell';
import { buildP2AskPayload } from './projectResults';
import { useAgenticRequest } from './useAgenticRequest';

function RagWorkspace({ refresh, onDenied }) {
  const [question, setQuestion] = useState('');
  const [docIdsText, setDocIdsText] = useState('');
  const req = useAgenticRequest(onDenied, refresh);

  const ids = docIdsText.split(/[\s,;]+/).map(s => s.trim()).filter(Boolean).slice(0, 100);

  const submit = e => {
    if (e) e.preventDefault();
    if (!question.trim() || ids.length === 0) return;
    const payload = buildP2AskPayload(question, ids);
    req.run(signal => executeProjectAction('p2', 'ask', payload, { signal }));
  };

  const citations = Array.isArray(req.data?.data?.citations) ? req.data.data.citations : [];
  const claims = Array.isArray(req.data?.data?.claims) ? req.data.data.claims : [];
  const citationRows = citations.map((c, idx) => {
    const claim = claims.find(cl => String(cl.document_id) === String(c.document_id) && String(cl.page) === String(c.page)) || claims[idx];
    return {
      key: `${c.document_id ?? idx}-${c.page ?? 0}-${idx}`,
      document_id: c.document_id,
      page: c.page,
      revision: c.revision,
      text: claim?.text || c.quote || c.text || '',
    };
  });

  return (
    <>
      <Card className="agentic-card" title="Đặt câu hỏi trên kho hồ sơ được phân quyền">
        <form className="agentic-page" onSubmit={submit}>
          <div className="agentic-field">
            <label htmlFor="p2-question">Câu hỏi (tối đa 2.000 ký tự)</label>
            <Input.TextArea id="p2-question" rows={3} maxLength={2000} placeholder="Ví dụ: Mực nước thiết kế và số máy bơm trong HS-03 là bao nhiêu?"
              value={question} onChange={e => setQuestion(e.target.value)} />
          </div>
          <div className="agentic-form-row">
            <div className="agentic-field">
              <label htmlFor="p2-docs">Danh sách DMS Document ID (bắt buộc, cách nhau bằng dấu phẩy)</label>
              <Input id="p2-docs" placeholder="Ví dụ: 101, 102" value={docIdsText} onChange={e => setDocIdsText(e.target.value)} maxLength={400} />
            </div>
            <Button type="primary" htmlType="submit" loading={req.loading} disabled={!question.trim() || ids.length === 0}>Hỏi tài liệu</Button>
          </div>
        </form>
      </Card>
      <RequestFeedback req={req} label="Đang truy hồi tài liệu P2…" />
      {citationRows.length > 0 && (
        <Card className="agentic-card" title="Trích dẫn trang nguồn">
          <List size="small" dataSource={citationRows} renderItem={item => (
            <List.Item key={item.key}>
              <Tag color="blue">Tài liệu {String(item.document_id ?? '?')} · Trang {String(item.page ?? '?')}</Tag>
              {item.revision && <Tag>{String(item.revision).slice(0, 14)}</Tag>}
              <span>{String(item.text || 'Khớp chỉ mục trang nguồn')}</span>
            </List.Item>
          )} />
        </Card>
      )}
      <Card className="agentic-card" title="Kết quả truy hồi (P2 RAG)">
        <EnvelopeSummary response={req.data} emptyText="Nhập câu hỏi cùng ít nhất 1 DMS Document ID để truy hồi có trích dẫn trang nguồn." />
      </Card>
    </>
  );
}

export default function RagPage() {
  return (
    <AgenticShell
      title="Hỏi đáp tài liệu có trích dẫn (P2)"
      subtitle="Truy hồi kết hợp vector + toàn văn trong phạm vi ACL hiện hành; câu hỏi thiếu bằng chứng hoặc độ tin cậy < 0,5 sẽ từ chối suy đoán."
      headingId="p2-heading"
      requiredPerm={{ allOf: ['gaa.search'] }}
      deniedTitle="Bạn chưa có quyền hỏi đáp tài liệu (gaa.search)"
    >
      {props => <RagWorkspace {...props} />}
    </AgenticShell>
  );
}
