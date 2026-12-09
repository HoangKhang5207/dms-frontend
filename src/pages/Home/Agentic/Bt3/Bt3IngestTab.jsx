import { useEffect, useState } from 'react';
import { Alert, Button, Card, Descriptions, Space, Spin, Table, Tag, Typography, Upload } from 'antd';
import { InboxOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { fetchBt3PreviewBlobUrl } from '../../../../api/bt3Api';

export default function Bt3IngestTab({
  track,
  batch,
  uploadInfo,
  busy,
  onUploadFiles,
  onRunBatch,
}) {
  const [pendingFiles, setPendingFiles] = useState([]);
  const [compareFile, setCompareFile] = useState(null);
  const [compareUrls, setCompareUrls] = useState({ goc: null, xuLy: null, loading: false });

  useEffect(() => {
    let active = true;
    let gocUrl = null;
    let xuLyUrl = null;
    if (!batch?.batch_id || !compareFile || track !== 'B') {
      setCompareUrls({ goc: null, xuLy: null, loading: false });
      return undefined;
    }
    setCompareUrls({ goc: null, xuLy: null, loading: true });
    Promise.all([
      fetchBt3PreviewBlobUrl(batch.batch_id, compareFile.file_id, { variant: 'goc' }),
      compareFile.has_derived
        ? fetchBt3PreviewBlobUrl(batch.batch_id, compareFile.file_id, { variant: 'xu_ly' })
        : Promise.resolve(null),
    ])
      .then(([g, x]) => {
        gocUrl = g;
        xuLyUrl = x;
        if (active) setCompareUrls({ goc: g, xuLy: x, loading: false });
      })
      .catch(() => {
        if (active) setCompareUrls({ goc: null, xuLy: null, loading: false });
      });
    return () => {
      active = false;
      if (gocUrl) URL.revokeObjectURL(gocUrl);
      if (xuLyUrl) URL.revokeObjectURL(xuLyUrl);
    };
  }, [batch?.batch_id, compareFile, track]);

  const files = batch?.files || [];
  const accept = track === 'A' ? '.pdf' : '.jpg,.jpeg,.png';

  const columnsA = [
    { title: 'Tên tệp', dataIndex: 'filename', key: 'filename' },
    { title: 'Số hiệu', dataIndex: 'drawing_no', key: 'drawing_no', render: v => v || '—' },
    { title: 'Phiên bản', dataIndex: 'revision', key: 'revision', render: v => v ? <Tag>{v}</Tag> : '—' },
    { title: 'Loại', dataIndex: 'doc_type', key: 'doc_type', render: v => v || '—' },
    {
      title: 'Lớp văn bản / Phiên bản',
      key: 'flags',
      render: (_, r) => (
        <Space wrap>
          {r.needs_ocr ? <Tag color="gold">Cần OCR</Tag> : <Tag color="green">Vector</Tag>}
          {r.superseded_by && <Tag color="red">Bị thay thế bởi {r.superseded_by}</Tag>}
        </Space>
      ),
    },
    { title: 'SHA-256', dataIndex: 'sha256', key: 'sha256', render: v => <code>{String(v || '').slice(0, 12)}</code> },
  ];

  const columnsB = [
    { title: 'Số phiếu', dataIndex: 'so_phieu', key: 'so_phieu' },
    { title: 'Tên tệp', dataIndex: 'filename', key: 'filename' },
    {
      title: 'Độ nét (Trước → Sau)',
      key: 'sharp',
      render: (_, r) => {
        const b = r.quality_before?.do_net;
        const a = r.quality_after?.do_net;
        return b !== undefined ? `${b} → ${a ?? '—'}` : '—';
      },
    },
    {
      title: 'Tương phản (Trước → Sau)',
      key: 'contrast',
      render: (_, r) => {
        const b = r.quality_before?.tuong_phan;
        const a = r.quality_after?.tuong_phan;
        return b !== undefined ? `${b} → ${a ?? '—'}` : '—';
      },
    },
    {
      title: 'Góc nghiêng',
      key: 'skew',
      render: (_, r) => (r.quality_before?.nghieng_do !== undefined ? `${r.quality_before.nghieng_do}°` : '—'),
    },
    {
      title: 'Chất lượng',
      key: 'below',
      render: (_, r) => (r.below_threshold ? <Tag color="red">Dưới ngưỡng (chuyển người)</Tag> : <Tag color="green">Đạt</Tag>),
    },
    {
      title: 'Các bước tiền xử lý',
      dataIndex: 'preprocess_steps',
      key: 'steps',
      render: v => (Array.isArray(v) && v.length ? v.join(', ') : '—'),
    },
    {
      title: 'So sánh ảnh',
      key: 'cmp',
      render: (_, r) => (
        <Button size="small" onClick={() => setCompareFile(r)}>
          Trước / Sau
        </Button>
      ),
    },
  ];

  const handleSubmitUpload = async () => {
    if (!pendingFiles.length) return;
    await onUploadFiles(pendingFiles);
    setPendingFiles([]);
  };

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Card
        size="small"
        title={track === 'A' ? 'Bài 1A: Nạp lô bản vẽ PDF vector' : 'Bài 1B & 2: Nạp lô ảnh phiếu & tiền xử lý nội bộ'}
      >
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <Upload.Dragger
            multiple
            accept={accept}
            beforeUpload={file => {
              setPendingFiles(prev => [...prev, file]);
              return false;
            }}
            fileList={pendingFiles.map((f, i) => ({ uid: `${i}-${f.name}`, name: f.name }))}
            onRemove={item => setPendingFiles(prev => prev.filter((_, idx) => `${idx}-${prev[idx]?.name}` !== item.uid))}
          >
            <p className="ant-upload-drag-icon"><InboxOutlined /></p>
            <p className="ant-upload-text">
              {track === 'A'
                ? 'Chọn nhiều tệp PDF bản vẽ (hỗ trợ nạp lại kiểm tra idempotent & phát hiện trùng SHA-256)'
                : 'Chọn nhiều ảnh phiếu JPG/PNG (OCR chạy 100% nội bộ, không gửi dữ liệu cá nhân ra đám mây)'}
            </p>
          </Upload.Dragger>
          <Space wrap>
            <Button type="primary" disabled={!pendingFiles.length || busy} loading={busy} onClick={handleSubmitUpload}>
              Nạp lô ({pendingFiles.length} tệp)
            </Button>
            {batch?.batch_id && (
              <Button icon={<PlayCircleOutlined />} type="default" disabled={busy} loading={busy} onClick={() => onRunBatch(batch.batch_id)}>
                Chạy dây chuyền xử lý lô
              </Button>
            )}
          </Space>
          {uploadInfo && (
            <Alert
              showIcon
              type={uploadInfo.existed ? 'warning' : 'success'}
              message={uploadInfo.existed
                ? `Lô đã tồn tại (${uploadInfo.batch_id}) — nạp lại idempotent, không tạo bản ghi mới.`
                : `Đã nạp lô mới ${uploadInfo.batch_id} (${uploadInfo.files?.length || 0} tệp, bỏ qua ${uploadInfo.skipped_duplicates || 0} tệp trùng mã băm).`}
            />
          )}
        </Space>
      </Card>

      {batch?.batch_id && (
        <Card size="small" title={`Danh sách tệp trong lô ${batch.batch_id} (${files.length} tệp)`}>
          <Table
            rowKey="file_id"
            size="small"
            pagination={false}
            scroll={{ x: 'max-content' }}
            dataSource={files}
            columns={track === 'A' ? columnsA : columnsB}
          />
        </Card>
      )}

      {track === 'B' && compareFile && (
        <Card size="small" title={`Bài 2 — So sánh ảnh trước / sau tiền xử lý: ${compareFile.so_phieu || compareFile.filename}`}>
          <Descriptions size="small" bordered column={{ xs: 1, sm: 3 }} style={{ marginBottom: 12 }}>
            <Descriptions.Item label="Độ nét (Laplacian)">
              {compareFile.quality_before?.do_net ?? '—'} → <strong>{compareFile.quality_after?.do_net ?? '—'}</strong>
            </Descriptions.Item>
            <Descriptions.Item label="Tương phản">
              {compareFile.quality_before?.tuong_phan ?? '—'} → <strong>{compareFile.quality_after?.tuong_phan ?? '—'}</strong>
            </Descriptions.Item>
            <Descriptions.Item label="Góc nghiêng gốc">
              {compareFile.quality_before?.nghieng_do ?? '—'}°
            </Descriptions.Item>
          </Descriptions>
          {compareUrls.loading ? (
            <Spin tip="Đang tải ảnh trước/sau…"><div style={{ height: 120 }} /></Spin>
          ) : (
            <div className="bt3-compare-grid">
              <div>
                <Typography.Text strong>Ảnh gốc (giữ nguyên)</Typography.Text>
                <div className="bt3-viewer-frame" style={{ marginTop: 6 }}>
                  {compareUrls.goc && <img src={compareUrls.goc} alt="Ảnh gốc" style={{ width: '100%' }} />}
                </div>
              </div>
              <div>
                <Typography.Text strong>Ảnh đã tiền xử lý (bản dẫn xuất)</Typography.Text>
                <div className="bt3-viewer-frame" style={{ marginTop: 6 }}>
                  {compareUrls.xuLy ? <img src={compareUrls.xuLy} alt="Ảnh đã xử lý" style={{ width: '100%' }} /> : <Alert type="info" message="Chạy dây chuyền xử lý để tạo ảnh dẫn xuất." />}
                </div>
              </div>
            </div>
          )}
        </Card>
      )}
    </Space>
  );
}
