import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Empty, Input, Modal, Space, Table, Tabs, Tag, Typography } from 'antd';
import { CheckCircleOutlined, EyeOutlined } from '@ant-design/icons';
import {
  batchApproveBt3,
  decideBt3Item,
  getBt3Audit,
  listApprovedCustomers,
  listApprovedEquipment,
} from '../../../../api/bt3Api';
import { BT3_STATUS_TAG, canAccessTrackB, canApproveBt3 } from './bt3Helpers';

export default function Bt3ApprovalDbTab({
  track,
  batch,
  capabilities,
  onRefreshBatch,
  onOpenSource,
}) {
  const [equipmentDb, setEquipmentDb] = useState([]);
  const [customersDb, setCustomersDb] = useState([]);
  const [auditItems, setAuditItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [decisionModal, setDecisionModal] = useState(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [editDraft, setEditDraft] = useState({});

  const approver = canApproveBt3(capabilities);
  const canB = canAccessTrackB(capabilities);

  const loadDbAndAudit = useCallback(async () => {
    try {
      const eq = await listApprovedEquipment(track === 'A' ? batch?.batch_id : undefined);
      setEquipmentDb(eq.items || []);
    } catch {
      setEquipmentDb([]);
    }
    if (canB) {
      try {
        const kh = await listApprovedCustomers();
        setCustomersDb(kh.items || []);
      } catch {
        setCustomersDb([]);
      }
    }
    if (batch?.batch_id) {
      try {
        const au = await getBt3Audit(batch.batch_id);
        setAuditItems(au.items || []);
      } catch {
        setAuditItems([]);
      }
    }
  }, [batch?.batch_id, track, canB]);

  useEffect(() => {
    loadDbAndAudit();
  }, [loadDbAndAudit]);

  const handleBatchApprove = async () => {
    if (!batch?.batch_id) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await batchApproveBt3(batch.batch_id, { note: 'Duyệt hàng loạt mục tự kiểm đạt' });
      setFeedback({ type: 'success', text: `Đã duyệt hàng loạt ${res.approved_count} mục đạt và ghi vào CSDL + lịch sử WebDoc.` });
      await onRefreshBatch();
      await loadDbAndAudit();
    } catch (e) {
      setFeedback({ type: 'error', text: e?.response?.data?.message || e.message || 'Không thể duyệt hàng loạt' });
    } finally {
      setBusy(false);
    }
  };

  const submitDecision = async (decision) => {
    if (!batch?.batch_id || !decisionModal) return;
    setBusy(true);
    setFeedback(null);
    try {
      const body = track === 'A'
        ? {
            occurrence_id: decisionModal.id,
            expected_version: decisionModal.version,
            decision,
            ...(decision === 'edit_and_approve' ? { edited_values: editDraft } : {}),
            note: decisionNote,
          }
        : {
            so_phieu: decisionModal.so_phieu,
            expected_version: decisionModal.version,
            decision,
            note: decisionNote,
          };
      await decideBt3Item(batch.batch_id, body);
      setFeedback({ type: 'success', text: `Đã cập nhật quyết định (${decision}) và ghi lịch sử khai thác WebDoc.` });
      setDecisionModal(null);
      setDecisionNote('');
      await onRefreshBatch();
      await loadDbAndAudit();
    } catch (e) {
      setFeedback({ type: 'error', text: e?.response?.data?.message || e.message || 'Không thể phê duyệt mục này' });
    } finally {
      setBusy(false);
    }
  };

  const queueItems = track === 'A' ? (batch?.occurrences || []) : (batch?.forms || []);
  const cleanCount = track === 'A'
    ? queueItems.filter(o => o.status === 'proposed' && !o.can_duyet && o.ma_chuan).length
    : queueItems.filter(f => ['pending_review', 'confirmed'].includes(f.status) && !f.must_review).length;

  const queueColsA = [
    { title: 'Công trình', dataIndex: 'cong_trinh', key: 'ct', width: 80 },
    { title: 'Mã chuẩn', dataIndex: 'ma_chuan', key: 'ma', render: v => <code>{v || '—'}</code> },
    { title: 'Tên & Thông số', key: 'info', render: (_, r) => `${r.ten_chuan} — ${r.thong_so_chuan}` },
    { title: 'SL', key: 'qty', render: (_, r) => `${r.so_luong_toan_tram} ${r.don_vi}` },
    {
      title: 'Cảnh báo',
      key: 'warn',
      render: (_, r) => (r.can_duyet ? <Tag color="red">Duyệt từng mục</Tag> : <Tag color="green">Tự kiểm đạt</Tag>),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'st',
      render: v => <Tag color={BT3_STATUS_TAG[v]?.color || 'default'}>{BT3_STATUS_TAG[v]?.label || v}</Tag>,
    },
    {
      title: 'Thao tác',
      key: 'act',
      render: (_, r) => (
        <Button
          size="small"
          disabled={!approver || ['approved', 'edited_approved', 'rejected'].includes(r.status)}
          onClick={() => {
            setDecisionModal(r);
            setDecisionNote('');
            setEditDraft({
              ma_chuan: r.ma_chuan || '',
              ten_chuan: r.ten_chuan || '',
              thong_so_chuan: r.thong_so_chuan || '',
              so_luong_toan_tram: r.so_luong_toan_tram ?? 0,
            });
          }}
        >
          Duyệt / Từ chối
        </Button>
      ),
    },
  ];

  const queueColsB = [
    { title: 'Số phiếu', dataIndex: 'so_phieu', key: 'sp' },
    { title: 'Phường', dataIndex: 'phuong', key: 'p' },
    {
      title: 'Cảnh báo / Lý do',
      key: 'r',
      render: (_, r) => (
        <Space wrap size={4}>
          {r.must_review ? <Tag color="red">Bắt buộc duyệt từng phiếu</Tag> : <Tag color="green">Tự kiểm đạt</Tag>}
          {r.duplicate_of && <Tag color="purple">Trùng {r.duplicate_of}</Tag>}
        </Space>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'st',
      render: v => <Tag color={BT3_STATUS_TAG[v]?.color || 'default'}>{BT3_STATUS_TAG[v]?.label || v}</Tag>,
    },
    {
      title: 'Thao tác',
      key: 'act',
      render: (_, r) => (
        <Button
          size="small"
          disabled={!approver || ['approved', 'edited_approved', 'rejected'].includes(r.status)}
          onClick={() => {
            setDecisionModal(r);
            setDecisionNote('');
            setEditDraft({
              ma_chuan: r.ma_chuan || '',
              ten_chuan: r.ten_chuan || '',
              thong_so_chuan: r.thong_so_chuan || '',
              so_luong_toan_tram: r.so_luong_toan_tram ?? 0,
            });
          }}
        >
          Duyệt / Từ chối
        </Button>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      {feedback && <Alert showIcon type={feedback.type} message={feedback.text} />}
      {!approver && (
        <Alert
          type="info"
          showIcon
          message="Chỉ Quản lý tổ chức / Quản trị viên có quyền gaa.approve mới có thể phê duyệt và ghi vào CSDL chính thức."
        />
      )}

      <Card
        size="small"
        title="Bài 7 — Hàng chờ phê duyệt (0 bản ghi vào CSDL khi chưa duyệt)"
        extra={
          <Button
            type="primary"
            icon={<CheckCircleOutlined />}
            disabled={!approver || cleanCount === 0 || busy}
            loading={busy}
            onClick={handleBatchApprove}
          >
            Duyệt hàng loạt mục đạt ({cleanCount})
          </Button>
        }
      >
        {batch?.batch_id ? (
          <Table
            rowKey={track === 'A' ? 'id' : 'so_phieu'}
            size="small"
            pagination={{ pageSize: 12 }}
            scroll={{ x: 'max-content' }}
            dataSource={queueItems}
            columns={track === 'A' ? queueColsA : queueColsB}
          />
        ) : (
          <Empty description="Chưa chọn lô để phê duyệt." />
        )}
      </Card>

      <Card size="small" title="CSDL đã duyệt & Lịch sử khai thác (bấm 'Mở nguồn' để mở đúng bản vẽ / ảnh gốc)">
        <Tabs
          items={[
            {
              key: 'eq',
              label: `CSDL Thiết bị chuẩn (${equipmentDb.length})`,
              children: (
                <Table
                  rowKey="id"
                  size="small"
                  scroll={{ x: 'max-content' }}
                  dataSource={equipmentDb}
                  columns={[
                    { title: 'Công trình', dataIndex: 'cong_trinh', key: 'ct', width: 80 },
                    { title: 'Mã chuẩn', dataIndex: 'ma_chuan', key: 'ma', render: v => <code>{v}</code> },
                    { title: 'Tên thiết bị', dataIndex: 'ten', key: 'ten' },
                    { title: 'Thông số', dataIndex: 'thong_so', key: 'ts' },
                    { title: 'SL', key: 'q', render: (_, r) => `${r.so_luong} ${r.don_vi}` },
                    { title: 'Nguồn', dataIndex: 'nguon', key: 'src' },
                    { title: 'Người duyệt', dataIndex: 'approved_by', key: 'ab' },
                    {
                      title: 'Truy nguồn',
                      key: 'open',
                      render: (_, r) => (
                        <Button
                          size="small"
                          icon={<EyeOutlined />}
                          onClick={() => onOpenSource({
                            track: 'A',
                            batchId: r.batch_id,
                            fileId: r.source_file_id,
                            page: r.source_page,
                            bbox: r.source_bbox,
                            pageWidth: r.page_width,
                            pageHeight: r.page_height,
                            label: `${r.ma_chuan} (${r.nguon})`,
                          })}
                        >
                          Mở bản vẽ nguồn
                        </Button>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'kh',
              label: `CSDL Khách hàng đã duyệt (${customersDb.length})`,
              children: canB ? (
                <Table
                  rowKey="id"
                  size="small"
                  scroll={{ x: 'max-content' }}
                  dataSource={customersDb}
                  columns={[
                    { title: 'Số CCCD', dataIndex: 'so_cccd', key: 'cccd', render: v => <code>{v}</code> },
                    { title: 'Họ và tên', dataIndex: 'ho_ten', key: 'ht' },
                    { title: 'Ngày sinh', dataIndex: 'ngay_sinh', key: 'ns' },
                    { title: 'SĐT', dataIndex: 'so_dien_thoai', key: 'sdt' },
                    { title: 'Phường', dataIndex: 'phuong', key: 'p' },
                    { title: 'Phiếu nguồn', dataIndex: 'source_so_phieu', key: 'sp' },
                    { title: 'Người duyệt', dataIndex: 'approved_by', key: 'ab' },
                    {
                      title: 'Truy nguồn',
                      key: 'open',
                      render: (_, r) => (
                        <Button
                          size="small"
                          icon={<EyeOutlined />}
                          onClick={() => onOpenSource({
                            track: 'B',
                            batchId: r.source_batch_id,
                            soPhieu: r.source_so_phieu,
                          })}
                        >
                          Mở ảnh phiếu
                        </Button>
                      ),
                    },
                  ]}
                />
              ) : (
                <Alert type="warning" showIcon message="Cần quyền gaa.table.khach_hang để xem CSDL khách hàng." />
              ),
            },
            {
              key: 'audit',
              label: `Lịch sử sửa đổi & phê duyệt (${auditItems.length})`,
              children: (
                <Table
                  rowKey="id"
                  size="small"
                  scroll={{ x: 'max-content' }}
                  dataSource={auditItems}
                  columns={[
                    { title: 'Bước', dataIndex: 'stage', key: 'stage', width: 90, render: v => <Tag>{v}</Tag> },
                    { title: 'Đối tượng', dataIndex: 'item_key', key: 'item' },
                    { title: 'Trường', dataIndex: 'field_name', key: 'fld' },
                    { title: 'Trước', dataIndex: 'old_value', key: 'old' },
                    { title: 'Sau', dataIndex: 'new_value', key: 'new' },
                    { title: 'Quy tắc / Lý do', dataIndex: 'rule_or_reason', key: 'rsn' },
                    { title: 'Người thực hiện', dataIndex: 'actor', key: 'act' },
                    { title: 'Thời điểm', dataIndex: 'created_at', key: 'ts' },
                  ]}
                />
              ),
            },
          ]}
        />
      </Card>

      <Modal
        open={Boolean(decisionModal)}
        title={track === 'A' ? `Phê duyệt thiết bị ${decisionModal?.ma_chuan || ''}` : `Phê duyệt phiếu ${decisionModal?.so_phieu || ''}`}
        onCancel={() => setDecisionModal(null)}
        footer={[
          <Button key="cancel" onClick={() => setDecisionModal(null)}>Đóng</Button>,
          <Button key="reject" danger loading={busy} onClick={() => submitDecision('reject')}>Từ chối</Button>,
          ...(track === 'A' ? [
            <Button key="edit" loading={busy} onClick={() => submitDecision('edit_and_approve')}>Sửa & Phê duyệt</Button>,
          ] : []),
          <Button key="approve" type="primary" loading={busy} onClick={() => submitDecision('approve')}>Phê duyệt & Ghi CSDL</Button>,
        ]}
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          <Typography.Paragraph>
            {track === 'A'
              ? `${decisionModal?.ten_chuan} (${decisionModal?.thong_so_chuan}) — SL: ${decisionModal?.so_luong_toan_tram} ${decisionModal?.don_vi}`
              : `Phiếu ${decisionModal?.so_phieu} — Phường ${decisionModal?.phuong || '—'}`}
          </Typography.Paragraph>
          {track === 'A' && (
            <Space direction="vertical" style={{ width: '100%' }} size="small">
              <Input
                addonBefore="Mã chuẩn"
                value={editDraft.ma_chuan ?? ''}
                onChange={e => setEditDraft(prev => ({ ...prev, ma_chuan: e.target.value }))}
              />
              <Input
                addonBefore="Tên chuẩn"
                value={editDraft.ten_chuan ?? ''}
                onChange={e => setEditDraft(prev => ({ ...prev, ten_chuan: e.target.value }))}
              />
              <Input
                addonBefore="Thông số"
                value={editDraft.thong_so_chuan ?? ''}
                onChange={e => setEditDraft(prev => ({ ...prev, thong_so_chuan: e.target.value }))}
              />
              <Input
                addonBefore="SL toàn trạm"
                type="number"
                value={editDraft.so_luong_toan_tram ?? ''}
                onChange={e => setEditDraft(prev => ({ ...prev, so_luong_toan_tram: Number(e.target.value) }))}
              />
            </Space>
          )}
          <Input.TextArea
            rows={3}
            placeholder="Ghi chú quyết định phê duyệt (lưu vào lịch sử khai thác WebDoc)"
            value={decisionNote}
            onChange={e => setDecisionNote(e.target.value)}
          />
        </Space>
      </Modal>
    </Space>
  );
}
