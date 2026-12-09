import { useEffect, useMemo, useState } from 'react';
import { Alert, Card, Collapse, Empty, Select, Space, Spin, Table, Tag } from 'antd';
import { fetchBt3PreviewBlobUrl } from '../../../../api/bt3Api';
import { BT3_STATUS_TAG, computeOverlayBox } from './bt3Helpers';

export default function Bt3TrackAReviewTab({ batch, initialHighlight }) {
  const files = useMemo(() => batch?.files || [], [batch?.files]);
  const occurrences = batch?.occurrences || [];
  const relations = batch?.relations || [];
  const warnings = batch?.warnings || [];

  const [selectedFileId, setSelectedFileId] = useState(initialHighlight?.fileId || files[0]?.file_id || null);
  const [highlight, setHighlight] = useState(initialHighlight || null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  useEffect(() => {
    if (initialHighlight?.fileId) {
      setSelectedFileId(initialHighlight.fileId);
      setHighlight(initialHighlight);
    } else if (!selectedFileId && files[0]?.file_id) {
      setSelectedFileId(files[0].file_id);
    }
  }, [initialHighlight, files, selectedFileId]);

  useEffect(() => {
    let active = true;
    let url = null;
    if (!batch?.batch_id || !selectedFileId) {
      setPreviewUrl(null);
      return undefined;
    }
    setLoadingPreview(true);
    fetchBt3PreviewBlobUrl(batch.batch_id, selectedFileId, { variant: 'goc', page: highlight?.page || 1 })
      .then(u => {
        url = u;
        if (active) {
          setPreviewUrl(u);
          setLoadingPreview(false);
        }
      })
      .catch(() => {
        if (active) {
          setPreviewUrl(null);
          setLoadingPreview(false);
        }
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [batch?.batch_id, selectedFileId, highlight?.page]);

  if (!batch?.batch_id) return <Empty description="Hãy nạp và chạy một lô bản vẽ PDF Track A trước." />;

  const activeFile = files.find(f => f.file_id === selectedFileId);
  const overlayStyle = highlight && highlight.fileId === selectedFileId
    ? computeOverlayBox(highlight.bbox, highlight.pageWidth || activeFile?.page_width, highlight.pageHeight || activeFile?.page_height)
    : null;

  const checkWarnings = warnings.filter(w => w.kind === 'check');
  const mergeDecisions = warnings.filter(w => w.kind === 'merge_decision');

  const occColumns = [
    { title: 'Công trình', dataIndex: 'cong_trinh', key: 'ct', width: 70 },
    { title: 'Mã chuẩn', dataIndex: 'ma_chuan', key: 'ma', render: v => <code>{v || 'Chưa có'}</code> },
    { title: 'Bản vẽ / KH', key: 'src', render: (_, r) => `${r.so_hieu}: ${r.ky_hieu}` },
    { title: 'Tên chuẩn', dataIndex: 'ten_chuan', key: 'ten' },
    { title: 'Thông số', dataIndex: 'thong_so_chuan', key: 'ts' },
    {
      title: 'SL toàn trạm',
      key: 'qty',
      render: (_, r) => (
        <div>
          <strong>{r.so_luong_toan_tram}</strong> {r.don_vi}
          {r.phep_tinh && <div style={{ fontSize: 11, color: '#666' }}>{r.phep_tinh}</div>}
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'st',
      render: (_, r) => {
        const meta = BT3_STATUS_TAG[r.status] || { color: 'default', label: r.status };
        return (
          <Space direction="vertical" size={2}>
            <Tag color={meta.color}>{meta.label}</Tag>
            {r.can_duyet && <Tag color="volcano">Cần duyệt</Tag>}
          </Space>
        );
      },
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <div className="bt3-split">
        <Card
          size="small"
          title="Bản vẽ nguồn (bấm dòng bảng bên phải để tô đúng vùng nguồn)"
          extra={
            <Select
              size="small"
              style={{ minWidth: 220 }}
              value={selectedFileId}
              onChange={id => {
                setSelectedFileId(id);
                setHighlight(null);
              }}
              options={files.map(f => ({
                value: f.file_id,
                label: `${f.drawing_no || f.filename}${f.revision ? ` (rev ${f.revision})` : ''}${f.superseded_by ? ' [THAY THẾ]' : ''}`,
              }))}
            />
          }
        >
          {loadingPreview ? (
            <Spin tip="Đang kết xuất trang bản vẽ…"><div style={{ height: 320 }} /></Spin>
          ) : previewUrl ? (
            <div className="bt3-viewer-frame">
              <div className="bt3-viewer-canvas">
                <img src={previewUrl} alt={activeFile?.filename || 'Bản vẽ PDF'} />
                {overlayStyle && <div className="bt3-bbox-overlay" style={overlayStyle} aria-label="Vùng nguồn đang chọn" />}
              </div>
            </div>
          ) : (
            <Empty description="Không có ảnh xem trước bản vẽ." />
          )}
          {highlight?.label && (
            <Alert style={{ marginTop: 8 }} type="info" showIcon message={`Đang tô nguồn: ${highlight.label}`} />
          )}
        </Card>

        <Card size="small" title={`Bài 3A, 5A, 6A — Bảng thiết bị toàn trạm (${occurrences.length} dòng)`}>
          <Table
            rowKey="id"
            size="small"
            pagination={{ pageSize: 12 }}
            scroll={{ x: 'max-content' }}
            dataSource={occurrences}
            columns={occColumns}
            onRow={record => ({
              style: { cursor: 'pointer' },
              onClick: () => {
                setSelectedFileId(record.file_id);
                setHighlight({
                  fileId: record.file_id,
                  page: record.trang || 1,
                  bbox: record.bbox,
                  pageWidth: record.page_width,
                  pageHeight: record.page_height,
                  label: `${record.so_hieu} · ${record.ky_hieu} · ${record.ma_chuan} (${record.phep_tinh || record.so_luong_toan_tram})`,
                });
              },
            })}
          />
        </Card>
      </div>

      <Collapse
        defaultActiveKey={['checks', 'graph', 'merges']}
        items={[
          {
            key: 'checks',
            label: `Bài 4 — Kiểm tra chéo liên bản vẽ (${checkWarnings.length} mục)`,
            children: (
              <Space direction="vertical" style={{ width: '100%' }}>
                {checkWarnings.map(w => (
                  <Alert
                    key={w.id}
                    showIcon
                    type={w.severity === 'mau_thuan' ? 'error' : w.severity === 'thieu' ? 'warning' : w.severity === 'thong_tin' ? 'info' : 'success'}
                    message={`[${w.cong_trinh}] ${w.code} — ${w.severity}`}
                    description={w.description}
                  />
                ))}
              </Space>
            ),
          },
          {
            key: 'graph',
            label: `Bài 4 — Đồ thị quan hệ tổng thể → cụm → chi tiết → điện (${relations.length} cạnh)`,
            children: (
              <div>
                {relations.map(e => (
                  <div key={e.id} className="bt3-graph-edge">
                    <strong>{e.tu}</strong> → <strong>{e.den}</strong>{' '}
                    <Tag color="blue">{e.loai}</Tag>
                    {e.ky_hieu && <Tag>{e.ky_hieu}</Tag>}
                    {e.he_so !== null && e.he_so !== undefined && <Tag color="purple">Hệ số ×{e.he_so}</Tag>}
                  </div>
                ))}
              </div>
            ),
          },
          {
            key: 'merges',
            label: `Bài 5A — Quyết định gộp / không gộp mã chuẩn có giải thích (${mergeDecisions.length} cặp)`,
            children: (
              <Table
                rowKey="id"
                size="small"
                pagination={false}
                dataSource={mergeDecisions}
                columns={[
                  { title: 'Loại', dataIndex: 'code', key: 'code', width: 120 },
                  {
                    title: 'Cặp thiết bị',
                    key: 'pair',
                    render: (_, r) => `${r.details?.a || ''} ↔ ${r.details?.b || ''}`,
                  },
                  {
                    title: 'Quyết định',
                    dataIndex: 'severity',
                    key: 'sev',
                    render: v => (v === 'merged' ? <Tag color="green">GỘP</Tag> : <Tag color="orange">KHÔNG GỘP</Tag>),
                  },
                  { title: 'Giải thích', dataIndex: 'description', key: 'desc' },
                ]}
              />
            ),
          },
        ]}
      />
    </Space>
  );
}
