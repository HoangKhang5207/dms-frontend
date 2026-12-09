import { useState } from 'react';
import { Button, Card, Input, InputNumber } from 'antd';
import { executeProjectAction } from '../../../api/agenticApi';
import AgenticShell, { EnvelopeSummary, RequestFeedback } from './AgenticShell';
import { buildP7PricingPayload, hasAgenticPerm } from './projectResults';
import { useAgenticRequest } from './useAgenticRequest';

function RoutingWorkspace({ gaa, refresh, onDenied }) {
  const [question, setQuestion] = useState('');
  const [model, setModel] = useState('qwen2.5:7b');
  const [inputTokens, setInputTokens] = useState(1000);
  const [outputTokens, setOutputTokens] = useState(256);
  const askReq = useAgenticRequest(onDenied, refresh);
  const priceReq = useAgenticRequest(onDenied, refresh);
  const canPricing = hasAgenticPerm(gaa.capabilities, { allOf: ['gaa.search'] });

  const submitAsk = e => {
    if (e) e.preventDefault();
    if (!question.trim()) return;
    askReq.run(signal => executeProjectAction('p7', 'ask', { question: question.trim() }, { signal }));
  };

  const submitPricing = e => {
    if (e) e.preventDefault();
    if (!model.trim()) return;
    const payload = buildP7PricingPayload(model, inputTokens, outputTokens);
    priceReq.run(signal => executeProjectAction('p7', 'pricing', payload, { signal }));
  };

  return (
    <>
      <Card className="agentic-card" title="Định tuyến truy vấn theo ngân sách token (P7)">
        <form className="agentic-form-row" onSubmit={submitAsk}>
          <div className="agentic-field" style={{ flex: '2 1 320px' }}>
            <label htmlFor="p7-question">Câu hỏi nghiệp vụ (≤ 1.000 ký tự)</label>
            <Input id="p7-question" placeholder="Ví dụ: Tổng sản lượng nước tiêu thụ năm 2025 theo tháng" value={question} onChange={e => setQuestion(e.target.value)} maxLength={1000} />
          </div>
          <Button type="primary" htmlType="submit" loading={askReq.loading} disabled={!question.trim()}>Chạy định tuyến</Button>
        </form>
      </Card>
      <RequestFeedback req={askReq} label="Đang định tuyến truy vấn P7…" />
      <Card className="agentic-card" title="Quyết định định tuyến & Hạch toán token/chi phí">
        <EnvelopeSummary response={askReq.data} emptyText="Nhập câu hỏi để xem phân loại tác vụ, ngân sách token và chi phí nội bộ." />
      </Card>

      {canPricing && (
        <Card className="agentic-card" title="Ước tính chi phí từ bảng giá nội bộ (Pricing Quote)">
          <form className="agentic-form-row" onSubmit={submitPricing}>
            <div className="agentic-field">
              <label htmlFor="p7-model">Model nội bộ</label>
              <Input id="p7-model" value={model} onChange={e => setModel(e.target.value)} maxLength={100} />
            </div>
            <div className="agentic-field" style={{ maxWidth: 160 }}>
              <label htmlFor="p7-in">Input tokens</label>
              <InputNumber id="p7-in" min={0} max={10000000} precision={0} value={inputTokens} onChange={v => setInputTokens(v ?? 0)} style={{ width: '100%' }} />
            </div>
            <div className="agentic-field" style={{ maxWidth: 160 }}>
              <label htmlFor="p7-out">Output tokens</label>
              <InputNumber id="p7-out" min={0} max={10000000} precision={0} value={outputTokens} onChange={v => setOutputTokens(v ?? 0)} style={{ width: '100%' }} />
            </div>
            <Button htmlType="submit" loading={priceReq.loading} disabled={!model.trim()}>
              Tính báo giá & nguồn gốc
            </Button>
          </form>
          <div style={{ marginTop: 12 }}>
            <RequestFeedback req={priceReq} label="Đang tra cứu bảng giá…" />
          </div>
          {priceReq.data && (
            <div style={{ marginTop: 12 }}>
              <EnvelopeSummary response={priceReq.data} />
            </div>
          )}
        </Card>
      )}
    </>
  );
}

export default function RoutingPage() {
  return (
    <AgenticShell
      title="Định tuyến thông minh & Chi phí (P7)"
      subtitle="Luôn dùng mô hình nội bộ cho dữ liệu hạn chế; nhánh cloud tắt mặc định (cloud_baseline: not_measured)."
      headingId="p7-heading"
      requiredPerm={{ anyOf: ['gaa.search', 'gaa.analytics'] }}
      deniedTitle="Bạn chưa có quyền truy vấn định tuyến P7"
    >
      {props => <RoutingWorkspace {...props} />}
    </AgenticShell>
  );
}
