import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Segmented, Select, Space, Tabs, Tag } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import AgenticShell from '../AgenticShell';
import { getBt3Batch, listBt3Batches, runBt3Batch, uploadBt3Batch } from '../../../../api/bt3Api';
import { canAccessTrackB } from './bt3Helpers';
import Bt3IngestTab from './Bt3IngestTab';
import Bt3TrackAReviewTab from './Bt3TrackAReviewTab';
import Bt3TrackBReviewTab from './Bt3TrackBReviewTab';
import Bt3ApprovalDbTab from './Bt3ApprovalDbTab';
import Bt3ExportTab from './Bt3ExportTab';
import './Bt3Workspace.css';

function Bt3WorkspaceInner({ gaa }) {
  const allowTrackB = canAccessTrackB(gaa.capabilities);
  const [track, setTrack] = useState('A');
  const [activeTab, setActiveTab] = useState('ingest');
  const [batches, setBatches] = useState([]);
  const [selectedBatchId, setSelectedBatchId] = useState(null);
  const [batchDetail, setBatchDetail] = useState(null);
  const [uploadInfo, setUploadInfo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [sourceJump, setSourceJump] = useState(null);

  const loadBatches = useCallback(async (targetTrack) => {
    setError(null);
    try {
      const res = await listBt3Batches(targetTrack);
      const list = res.items || [];
      setBatches(list);
      if (list.length > 0) {
        setSelectedBatchId(prev => (list.some(b => b.batch_id === prev) ? prev : list[0].batch_id));
      } else {
        setSelectedBatchId(null);
        setBatchDetail(null);
      }
    } catch (e) {
      setError(e?.response?.data?.message || e.message || 'Không tải được danh sách lô BT3.');
    }
  }, []);

  const loadDetail = useCallback(async (batchId) => {
    if (!batchId) {
      setBatchDetail(null);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const detail = await getBt3Batch(batchId);
      setBatchDetail(detail);
    } catch (e) {
      setError(e?.response?.data?.message || e.message || 'Không tải được chi tiết lô.');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    loadBatches(track);
    setUploadInfo(null);
  }, [track, loadBatches]);

  useEffect(() => {
    if (selectedBatchId) loadDetail(selectedBatchId);
  }, [selectedBatchId, loadDetail]);

  const handleUploadFiles = async (files) => {
    setBusy(true);
    setError(null);
    try {
      const res = await uploadBt3Batch(track, files);
      setUploadInfo(res);
      await loadBatches(track);
      setSelectedBatchId(res.batch_id);
      await loadDetail(res.batch_id);
    } catch (e) {
      setError(e?.response?.data?.message || e.message || 'Nạp lô thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunBatch = async (batchId) => {
    setBusy(true);
    setError(null);
    try {
      const detail = await runBt3Batch(batchId);
      setBatchDetail(detail);
      await loadBatches(track);
      setActiveTab('review');
    } catch (e) {
      setError(e?.response?.data?.message || e.message || 'Chạy xử lý lô thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenSource = async (target) => {
    setSourceJump(target);
    if (target.track !== track) {
      setTrack(target.track);
    }
    if (target.batchId && target.batchId !== selectedBatchId) {
      setSelectedBatchId(target.batchId);
      await loadDetail(target.batchId);
    }
    setActiveTab('review');
  };

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Card size="small">
        <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
          <Space wrap>
            <Segmented
              value={track}
              onChange={val => {
                setTrack(val);
                setActiveTab('ingest');
              }}
              options={[
                { label: 'Track A — Bản vẽ kỹ thuật PDF', value: 'A' },
                { label: 'Track B — Ảnh phiếu đăng ký (PII nội bộ)', value: 'B', disabled: !allowTrackB },
              ]}
            />
            {!allowTrackB && <Tag color="orange">Track B cần quyền gaa.table.khach_hang</Tag>}
          </Space>
          <Space wrap>
            <Select
              style={{ minWidth: 260 }}
              placeholder="Chọn lô xử lý"
              value={selectedBatchId}
              onChange={setSelectedBatchId}
              options={batches.map(b => ({
                value: b.batch_id,
                label: `${b.batch_id} (${b.status})`,
              }))}
            />
            <Button icon={<ReloadOutlined />} loading={busy} onClick={() => selectedBatchId ? loadDetail(selectedBatchId) : loadBatches(track)}>
              Tải lại
            </Button>
          </Space>
        </Space>
      </Card>

      {error && <Alert showIcon type="error" message={error} />}

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'ingest',
            label: track === 'A' ? '1. Nạp lô PDF (Bài 1A)' : '1. Nạp lô & Tiền xử lý ảnh (Bài 1B, 2)',
            children: (
              <Bt3IngestTab
                track={track}
                batch={batchDetail}
                uploadInfo={uploadInfo}
                busy={busy}
                onUploadFiles={handleUploadFiles}
                onRunBatch={handleRunBatch}
              />
            ),
          },
          {
            key: 'review',
            label: track === 'A' ? '2. Đối chiếu bản vẽ, Đồ thị & Mã chuẩn (Bài 3A–6A)' : '2. Đối chiếu song song & Kiểm tra CCCD (Bài 3B–6B)',
            children: track === 'A' ? (
              <Bt3TrackAReviewTab batch={batchDetail} initialHighlight={sourceJump?.track === 'A' ? sourceJump : null} />
            ) : (
              <Bt3TrackBReviewTab
                batch={batchDetail}
                initialSoPhieu={sourceJump?.track === 'B' ? sourceJump.soPhieu : null}
                onRefreshBatch={() => loadDetail(selectedBatchId)}
              />
            ),
          },
          {
            key: 'approval',
            label: '3. Phê duyệt & CSDL đã duyệt (Bài 7)',
            children: (
              <Bt3ApprovalDbTab
                track={track}
                batch={batchDetail}
                capabilities={gaa.capabilities}
                onRefreshBatch={() => loadDetail(selectedBatchId)}
                onOpenSource={handleOpenSource}
              />
            ),
          },
          {
            key: 'export',
            label: '4. Xuất Excel theo mẫu (Bài 8)',
            children: <Bt3ExportTab track={track} batch={batchDetail} />,
          },
        ]}
      />
    </Space>
  );
}

export default function Bt3WorkspacePage() {
  return (
    <AgenticShell
      title="Bóc tách tài liệu → CSDL có kiểm duyệt (Bài tập 3)"
      subtitle="Xử lý theo lô bản vẽ kỹ thuật PDF vector (Track A) và ảnh phiếu đăng ký cấp nước nội bộ (Track B): Nạp lô → Tiền xử lý → Trích xuất → Liên kết → Chuẩn hóa → Đối chiếu song song → Phê duyệt → Xuất Excel theo mẫu."
      headingId="agentic-bt3-heading"
      requiredPerm={{ anyOf: ['gaa.search', 'gaa.view_proposed', 'gaa.table.khach_hang'] }}
      deniedTitle="Bạn chưa được cấp quyền truy cập phân hệ Bóc tách tài liệu → CSDL"
      notice={{
        title: 'Nguyên tắc an toàn & dữ liệu cá nhân',
        description: 'PDF vector đọc lớp văn bản trực tiếp (không OCR). OCR ảnh phiếu Track B chạy 100% nội bộ, không gửi dữ liệu cá nhân ra đám mây. 0 bản ghi vào CSDL khi chưa có người có thẩm quyền phê duyệt.',
      }}
    >
      {({ gaa }) => <Bt3WorkspaceInner gaa={gaa} />}
    </AgenticShell>
  );
}
