import { useState } from 'react';
import { Button, Card, Input, Select, Space, Tag } from 'antd';
import { executeProjectAction } from '../../../api/agenticApi';
import AgenticShell, { EnvelopeSummary, RequestFeedback } from './AgenticShell';
import { buildP5ForgetPayload } from './projectResults';
import { useAgenticRequest } from './useAgenticRequest';

const PREF_KEYS = [
  { value: 'area', label: 'Khu vực mặc định (area)' },
  { value: 'report_cycle', label: 'Chu kỳ báo cáo (report_cycle)' },
  { value: 'length_unit', label: 'Đơn vị chiều dài (length_unit)' },
  { value: 'include_segment_count', label: 'Kèm số đoạn cống (include_segment_count)' },
];

function extractEpoch(response) {
  const d = response?.data ?? response;
  if (Number.isSafeInteger(d?.epoch)) return d.epoch;
  if (Number.isSafeInteger(d?.memory_epoch)) return d.memory_epoch;
  return null;
}

function ConversationWorkspace({ refresh, onDenied }) {
  const [sessionId, setSessionId] = useState('');
  const [message, setMessage] = useState('');
  const [forgetKey, setForgetKey] = useState('length_unit');
  const [epoch, setEpoch] = useState(null);
  const chatReq = useAgenticRequest(onDenied, refresh);
  const memReq = useAgenticRequest(onDenied, refresh);

  const captureEpoch = res => {
    const found = extractEpoch(res);
    if (found !== null) setEpoch(found);
    return res;
  };

  const sendChat = async e => {
    if (e) e.preventDefault();
    if (!message.trim()) return;
    const payload = { message: message.trim(), ...(sessionId.trim() ? { session_id: sessionId.trim() } : {}) };
    const res = await chatReq.run(signal => executeProjectAction('p5', 'chat', payload, { signal }));
    captureEpoch(res);
  };

  const loadMemories = async () => {
    const res = await memReq.run(signal => executeProjectAction('p5', 'memories', {}, { signal }));
    captureEpoch(res);
  };

  const handleForget = async () => {
    const res = await memReq.run(async signal => {
      let currentEpoch = epoch;
      if (currentEpoch === null) {
        const mem = await executeProjectAction('p5', 'memories', {}, { signal });
        currentEpoch = extractEpoch(mem);
      }
      const payload = buildP5ForgetPayload(currentEpoch, forgetKey);
      return executeProjectAction('p5', 'forget', payload, { signal });
    });
    captureEpoch(res);
  };

  return (
    <>
      <Card className="agentic-card" title="Hội thoại có ngữ cảnh nhiều phiên">
        <form className="agentic-form-row" onSubmit={sendChat}>
          <div className="agentic-field" style={{ maxWidth: 260 }}>
            <label htmlFor="p5-sid">Mã phiên (để trống để tạo phiên mới)</label>
            <Input id="p5-sid" value={sessionId} onChange={e => setSessionId(e.target.value)} maxLength={100} />
          </div>
          <div className="agentic-field" style={{ flex: '2 1 300px' }}>
            <label htmlFor="p5-msg">Tin nhắn</label>
            <Input id="p5-msg" placeholder="Ví dụ: Luôn báo cáo theo đơn vị km cho phường Đông Sơn" value={message} onChange={e => setMessage(e.target.value)} maxLength={1000} />
          </div>
          <Button type="primary" htmlType="submit" loading={chatReq.loading} disabled={!message.trim()}>Gửi</Button>
        </form>
      </Card>
      <RequestFeedback req={chatReq} label="Đang trao đổi với Agent ký ức P5…" />
      <Card className="agentic-card" title="Phản hồi hội thoại">
        <EnvelopeSummary response={chatReq.data} emptyText="Nhập tin nhắn để trao đổi với Agent ký ức P5." />
      </Card>

      <Card className="agentic-card" title="Quản lý phiên & Ký ức cá nhân (tách biệt theo chủ sở hữu)"
        extra={epoch !== null && <Tag color="blue">Epoch hiện hành: {epoch}</Tag>}>
        <div className="agentic-form-row">
          <div className="agentic-field">
            <label htmlFor="p5-forget">Sở thích cần quên</label>
            <Select id="p5-forget" value={forgetKey} options={[...PREF_KEYS, { value: '*', label: 'Quên toàn bộ (4 khóa)' }]} onChange={setForgetKey} />
          </div>
          <Space wrap>
            <Button loading={memReq.loading} onClick={async () => captureEpoch(await memReq.run(signal => executeProjectAction('p5', 'sessions', {}, { signal })))}>Danh sách phiên</Button>
            <Button loading={memReq.loading} onClick={loadMemories}>Xem ký ức</Button>
            <Button danger loading={memReq.loading} onClick={handleForget}>Quên ký ức</Button>
          </Space>
        </div>
        <div style={{ marginTop: 12 }}>
          <RequestFeedback req={memReq} label="Đang cập nhật ký ức cá nhân…" />
        </div>
        <div style={{ marginTop: 12 }}>
          <EnvelopeSummary response={memReq.data} emptyText="Chọn thao tác để xem danh sách phiên, ký ức hiện có hoặc xóa ký ức." />
        </div>
      </Card>
    </>
  );
}

export default function ConversationPage() {
  return (
    <AgenticShell
      title="Hội thoại & Ký ức cá nhân (P5)"
      subtitle="Chỉ lưu 4 loại sở thích trong allow-list; không lưu dữ liệu nghiệp vụ hay PII; thao tác Quên xóa đồng bộ và tăng epoch."
      headingId="p5-heading"
      requiredPerm={{ allOf: ['gaa.search'] }}
      deniedTitle="Bạn chưa có quyền sử dụng hội thoại ký ức (gaa.search)"
    >
      {props => <ConversationWorkspace {...props} />}
    </AgenticShell>
  );
}
