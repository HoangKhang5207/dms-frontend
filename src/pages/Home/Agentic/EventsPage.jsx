import { useState } from 'react';
import { Button, Card, Input, InputNumber, Space } from 'antd';
import { executeProjectAction } from '../../../api/agenticApi';
import AgenticShell, { EnvelopeSummary, RequestFeedback } from './AgenticShell';
import { buildP8ReplayPayload } from './projectResults';
import { useAgenticRequest } from './useAgenticRequest';

const UUID_RE = /^[0-9a-fA-F-]{36}$/;

function EventsWorkspace({ refresh, onDenied }) {
  const [eventId, setEventId] = useState('');
  const [expectedVersion, setExpectedVersion] = useState(1);
  const listReq = useAgenticRequest(onDenied, refresh);
  const replayReq = useAgenticRequest(onDenied, refresh);

  const canReplay = UUID_RE.test(eventId.trim()) && Number.isSafeInteger(expectedVersion) && expectedVersion >= 1;

  const submitReplay = e => {
    if (e) e.preventDefault();
    if (!canReplay) return;
    const payload = buildP8ReplayPayload(eventId, expectedVersion);
    replayReq.run(signal => executeProjectAction('p8', 'replay', payload, { signal }));
  };

  return (
    <>
      <Card className="agentic-card" title="Quan sát hàng đợi sự kiện & Chạy lại DLQ (P8)">
        <form className="agentic-form-row" onSubmit={submitReplay}>
          <div className="agentic-field" style={{ flex: '2 1 280px' }}>
            <label htmlFor="p8-eid">Event ID (UUID 36 ký tự trong DLQ)</label>
            <Input id="p8-eid" placeholder="Ví dụ: 550e8400-e29b-41d4-a716-446655440000" value={eventId} onChange={e => setEventId(e.target.value)} maxLength={36} />
          </div>
          <div className="agentic-field" style={{ maxWidth: 160 }}>
            <label htmlFor="p8-ver">Expected Version</label>
            <InputNumber id="p8-ver" min={1} max={100000} precision={0} value={expectedVersion} onChange={v => setExpectedVersion(v ?? 1)} style={{ width: '100%' }} />
          </div>
          <Space wrap>
            <Button type="primary" loading={listReq.loading} onClick={() => listReq.run(signal => executeProjectAction('p8', 'events', {}, { signal }))}>
              Tải danh sách sự kiện & DLQ
            </Button>
            <Button danger htmlType="submit" loading={replayReq.loading} disabled={!canReplay}>
              Replay DLQ an toàn
            </Button>
          </Space>
        </form>
      </Card>
      <RequestFeedback req={listReq} label="Đang tải danh sách sự kiện P8…" />
      <Card className="agentic-card" title="Trạng thái hàng đợi bền vững & DLQ">
        <EnvelopeSummary response={listReq.data} emptyText="Nhấn Tải danh sách sự kiện để kiểm tra hàng đợi outbox/DLQ theo tenant." />
      </Card>
      <RequestFeedback req={replayReq} label="Đang thực thi Replay DLQ…" />
      {replayReq.data && (
        <Card className="agentic-card" title="Kết quả Replay DLQ">
          <EnvelopeSummary response={replayReq.data} />
        </Card>
      )}
    </>
  );
}

export default function EventsPage() {
  return (
    <AgenticShell
      title="Sự kiện tự động & Hàng đợi DLQ (P8)"
      subtitle="Luồng sự kiện bất biến tối đa 3 lần thử (1 lần đầu + 2 retry), replay giữ nguyên lịch sử DLQ và thông báo chỉ ở chế độ xem trước nội bộ."
      headingId="p8-heading"
      requiredPerm={{ allOf: ['gaa.ops'] }}
      deniedTitle="Bạn chưa có quyền vận hành sự kiện P8 (gaa.ops)"
      notice={{
        title: 'Kênh thông báo ngoài đang tắt (local preview only)',
        description: 'Giai đoạn local/test không gửi thông báo thật ra Teams/OpenClaw bên ngoài.',
      }}
    >
      {props => <EventsWorkspace {...props} />}
    </AgenticShell>
  );
}
