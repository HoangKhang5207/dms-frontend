import { useState } from 'react';
import { Alert, Button, Card, Input, InputNumber, Select, Space } from 'antd';
import { executeProjectAction } from '../../../api/agenticApi';
import AgenticShell, { EnvelopeSummary, RequestFeedback } from './AgenticShell';
import { buildP6AuditPayload, hasAgenticPerm } from './projectResults';
import { useAgenticRequest } from './useAgenticRequest';

function parseEditedValue(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { valid: false, value: null };
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed === null) return { valid: false, value: null };
    return { valid: true, value: parsed };
  } catch {
    return { valid: true, value: trimmed };
  }
}

function ApprovalWorkspace({ gaa, refresh, onDenied }) {
  const [batch, setBatch] = useState('LN-02-HT');
  const [proposalId, setProposalId] = useState('');
  const [expectedVersion, setExpectedVersion] = useState(1);
  const [decision, setDecision] = useState('approve');
  const [editedValue, setEditedValue] = useState('');
  const [note, setNote] = useState('');
  const listReq = useAgenticRequest(onDenied, refresh);
  const actReq = useAgenticRequest(onDenied, refresh);
  const canScan = hasAgenticPerm(gaa.capabilities, { allOf: ['gaa.analytics'] });
  const canApprove = hasAgenticPerm(gaa.capabilities, { allOf: ['gaa.approve'] });

  const edited = parseEditedValue(editedValue);
  const canSubmitDecision = proposalId.trim().length > 0 && note.trim().length > 0
    && (decision !== 'edit_and_approve' || edited.valid);

  const submitDecision = e => {
    if (e) e.preventDefault();
    if (!canSubmitDecision) return;
    const payload = {
      proposal_id: proposalId.trim(),
      expected_version: expectedVersion,
      decision,
      note: note.trim(),
      ...(decision === 'edit_and_approve' ? { edited_value: edited.value } : {}),
    };
    actReq.run(signal => executeProjectAction('p6', 'decisions', payload, { signal }));
  };

  return (
    <>
      <Card className="agentic-card" title="Hàng chờ đề xuất, Quét bất thường & Lịch sử phê duyệt">
        <div className="agentic-form-row">
          <div className="agentic-field" style={{ maxWidth: 200 }}>
            <label htmlFor="p6-batch">Mã lô quét (Scan batch)</label>
            <Input id="p6-batch" value={batch} onChange={e => setBatch(e.target.value)} maxLength={64} />
          </div>
          <div className="agentic-field" style={{ maxWidth: 260 }}>
            <label htmlFor="p6-audit-pid">Proposal ID (bắt buộc cho Kiểm toán)</label>
            <Input id="p6-audit-pid" placeholder="Nhập Proposal ID để xem audit" value={proposalId} onChange={e => setProposalId(e.target.value)} maxLength={100} />
          </div>
          <Space wrap>
            <Button type="primary" loading={listReq.loading} onClick={() => listReq.run(signal => executeProjectAction('p6', 'proposals', {}, { signal }))}>
              Tải danh sách đề xuất
            </Button>
            {canScan && (
              <Button loading={listReq.loading} disabled={!batch.trim()}
                onClick={() => listReq.run(signal => executeProjectAction('p6', 'scans', { batch: batch.trim() }, { signal }))}>
                Quét bất thường (P6 Scan)
              </Button>
            )}
            <Button loading={listReq.loading} disabled={!proposalId.trim()}
              onClick={() => listReq.run(signal => executeProjectAction('p6', 'audit', buildP6AuditPayload(proposalId), { signal }))}>
              Xem lịch sử kiểm toán
            </Button>
          </Space>
        </div>
        <div style={{ marginTop: 12 }}>
          <RequestFeedback req={listReq} label="Đang tải dữ liệu phê duyệt P6…" />
        </div>
        <div style={{ marginTop: 12 }}>
          <EnvelopeSummary response={listReq.data} emptyText="Chọn Tải danh sách đề xuất, Quét bất thường hoặc nhập Proposal ID để xem lịch sử kiểm toán." />
        </div>
      </Card>

      <Card className="agentic-card" title="Quyết định phê duyệt (Cũ → Đề xuất → Sửa → Ghi chú → Quyết định)">
        {!canApprove ? (
          <Alert type="info" showIcon message="Chế độ chỉ đọc — cần quyền tường minh gaa.approve và thẩm quyền quản lý hiện hành để phê duyệt." />
        ) : (
          <form className="agentic-page" onSubmit={submitDecision}>
            <div className="agentic-form-row">
              <div className="agentic-field">
                <label htmlFor="p6-pid">Proposal ID</label>
                <Input id="p6-pid" value={proposalId} onChange={e => setProposalId(e.target.value)} maxLength={100} />
              </div>
              <div className="agentic-field" style={{ maxWidth: 160 }}>
                <label htmlFor="p6-ver">Expected Version</label>
                <InputNumber id="p6-ver" min={1} max={100000} precision={0} value={expectedVersion} onChange={v => setExpectedVersion(v ?? 1)} style={{ width: '100%' }} />
              </div>
              <div className="agentic-field">
                <label htmlFor="p6-dec">Hành động</label>
                <Select id="p6-dec" value={decision} onChange={setDecision} options={[
                  { value: 'approve', label: 'Phê duyệt (approve)' },
                  { value: 'edit_and_approve', label: 'Sửa và phê duyệt (edit_and_approve)' },
                  { value: 'reject', label: 'Từ chối (reject)' },
                ]} />
              </div>
            </div>
            {decision === 'edit_and_approve' && (
              <div className="agentic-field">
                <label htmlFor="p6-edit">Giá trị chỉnh sửa (bắt buộc, khác null — JSON hoặc text hợp lệ)</label>
                <Input.TextArea id="p6-edit" rows={2} value={editedValue} onChange={e => setEditedValue(e.target.value)} maxLength={2000} />
              </div>
            )}
            <div className="agentic-form-row">
              <div className="agentic-field">
                <label htmlFor="p6-note">Ghi chú phê duyệt (bắt buộc)</label>
                <Input id="p6-note" placeholder="Nêu căn cứ phê duyệt hoặc từ chối" value={note} onChange={e => setNote(e.target.value)} maxLength={500} />
              </div>
              <Button type="primary" htmlType="submit" loading={actReq.loading} disabled={!canSubmitDecision}>
                Gửi quyết định
              </Button>
            </div>
            <RequestFeedback req={actReq} label="Đang ghi quyết định phê duyệt…" />
            {actReq.data && <EnvelopeSummary response={actReq.data} />}
          </form>
        )}
      </Card>
    </>
  );
}

export default function ApprovalPage() {
  return (
    <AgenticShell
      title="Phê duyệt đề xuất hiệu chỉnh (P6)"
      subtitle="Mọi quyết định ghi nguyên tử vào bản hiệu chỉnh đã duyệt (reviewed overlay) và lịch sử kiểm toán — không ghi đè dữ liệu nguồn gốc."
      headingId="p6-heading"
      requiredPerm={{ allOf: ['gaa.view_proposed'] }}
      deniedTitle="Bạn chưa có quyền xem hàng chờ đề xuất (gaa.view_proposed)"
      notice={{
        title: 'Bản hiệu chỉnh đã duyệt (Reviewed Overlay)',
        description: 'Giai đoạn local/test không ghi đè bảng nghiệp vụ hoặc metadata tài liệu gốc. 0 ghi trước khi người có quyền gaa.approve xác nhận.',
      }}
    >
      {props => <ApprovalWorkspace {...props} />}
    </AgenticShell>
  );
}
