import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Card, Empty, Input, Segmented, Space, Spin, Statistic, Table, Tag, Typography } from 'antd';
import { CheckOutlined, SaveOutlined } from '@ant-design/icons';
import { confirmBt3Form, fetchBt3PreviewBlobUrl, getBt3Form, patchBt3Form } from '../../../../api/bt3Api';
import {
  BT3_FIELD_LABELS,
  BT3_STATUS_TAG,
  computeOverlayBox,
  formatReviewTime,
  summarizeTrackBMetrics,
} from './bt3Helpers';

export default function Bt3TrackBReviewTab({ batch, initialSoPhieu, onRefreshBatch }) {
  const forms = useMemo(() => batch?.forms || [], [batch?.forms]);
  const files = batch?.files || [];
  const [selectedSoPhieu, setSelectedSoPhieu] = useState(initialSoPhieu || forms[0]?.so_phieu || null);
  const [formDetail, setFormDetail] = useState(null);
  const [draftValues, setDraftValues] = useState({});
  const [note, setNote] = useState('');
  const [variant, setVariant] = useState('xu_ly');
  const [activeField, setActiveField] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (initialSoPhieu) {
      setSelectedSoPhieu(initialSoPhieu);
    } else if (!selectedSoPhieu && forms[0]?.so_phieu) {
      setSelectedSoPhieu(forms[0].so_phieu);
    }
  }, [initialSoPhieu, forms, selectedSoPhieu]);

  const loadForm = useCallback(async (sp) => {
    if (!batch?.batch_id || !sp) return;
    setBusy(true);
    setFeedback(null);
    try {
      const data = await getBt3Form(batch.batch_id, sp);
      setFormDetail(data);
      const nextDraft = {};
      for (const [k, v] of Object.entries(data.fields || {})) {
        nextDraft[k] = v.value ?? v.raw ?? '';
      }
      setDraftValues(nextDraft);
      setNote('');
    } catch (e) {
      setFeedback({ type: 'error', text: e?.response?.data?.message || e.message || 'Không tải được phiếu' });
    } finally {
      setBusy(false);
    }
  }, [batch?.batch_id]);

  useEffect(() => {
    if (selectedSoPhieu) loadForm(selectedSoPhieu);
  }, [selectedSoPhieu, loadForm]);

  useEffect(() => {
    let active = true;
    let url = null;
    if (!batch?.batch_id || !formDetail?.file_id) {
      setPreviewUrl(null);
      return undefined;
    }
    fetchBt3PreviewBlobUrl(batch.batch_id, formDetail.file_id, { variant })
      .then(u => {
        url = u;
        if (active) setPreviewUrl(u);
      })
      .catch(() => {
        if (active) setPreviewUrl(null);
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [batch?.batch_id, formDetail?.file_id, variant]);

  const handleSave = useCallback(async () => {
    if (!batch?.batch_id || !formDetail) return;
    setBusy(true);
    setFeedback(null);
    try {
      const updated = await patchBt3Form(batch.batch_id, formDetail.so_phieu, {
        truong: draftValues,
        ghiChu: note,
        expectedVersion: formDetail.version,
      });
      setFormDetail(updated);
      setFeedback({ type: 'success', text: `Đã lưu và kiểm tra lại CCCD cho phiếu ${updated.so_phieu}.` });
      if (onRefreshBatch) await onRefreshBatch();
    } catch (e) {
      setFeedback({ type: 'error', text: e?.response?.data?.message || e.message || 'Lỗi lưu sửa đổi' });
    } finally {
      setBusy(false);
    }
  }, [batch?.batch_id, formDetail, draftValues, note, onRefreshBatch]);

  const handleConfirm = useCallback(async () => {
    if (!batch?.batch_id || !formDetail) return;
    setBusy(true);
    setFeedback(null);
    try {
      await confirmBt3Form(batch.batch_id, formDetail.so_phieu, { expectedVersion: formDetail.version });
      setFeedback({ type: 'success', text: `Đã xác nhận phiếu ${formDetail.so_phieu} chuyển sang hàng chờ phê duyệt.` });
      await loadForm(formDetail.so_phieu);
      if (onRefreshBatch) await onRefreshBatch();
    } catch (e) {
      setFeedback({ type: 'error', text: e?.response?.data?.message || e.message || 'Lỗi xác nhận phiếu' });
    } finally {
      setBusy(false);
    }
  }, [batch?.batch_id, formDetail, loadForm, onRefreshBatch]);

  const moveForm = useCallback((delta) => {
    if (!forms.length || !selectedSoPhieu) return;
    const idx = forms.findIndex(f => f.so_phieu === selectedSoPhieu);
    const next = forms[(idx + delta + forms.length) % forms.length];
    if (next) setSelectedSoPhieu(next.so_phieu);
  }, [forms, selectedSoPhieu]);

  // Keyboard shortcuts for large batches (Bài 6B: Alt+S save, Alt+Enter confirm, Alt+N/P next/prev)
  useEffect(() => {
    const onKey = e => {
      if (!e.altKey) return;
      if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleConfirm();
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        moveForm(1);
      } else if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        moveForm(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleSave, handleConfirm, moveForm]);

  if (!batch?.batch_id || !forms.length) {
    return <Empty description="Hãy nạp và chạy một lô ảnh phiếu Track B trước." />;
  }

  const metrics = summarizeTrackBMetrics(forms);
  const fileMeta = files.find(f => f.file_id === formDetail?.file_id);
  const activeFieldObj = activeField && formDetail?.fields?.[activeField];
  const overlayStyle = variant === 'xu_ly' && activeFieldObj?.bbox
    ? computeOverlayBox(activeFieldObj.bbox, fileMeta?.page_width || 1240, fileMeta?.page_height || 1754)
    : null;

  const fieldRows = Object.entries(formDetail?.fields || {}).map(([key, val]) => ({
    key,
    label: BT3_FIELD_LABELS[key] || key,
    ...val,
  }));

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <div className="bt3-stat-row">
        <Card size="small"><Statistic title="Tổng phiếu" value={metrics.total} /></Card>
        <Card size="small"><Statistic title="Tự kiểm đạt" value={metrics.autoProposed} /></Card>
        <Card size="small"><Statistic title="Bắt buộc duyệt" value={metrics.mustReview} /></Card>
        <Card size="small"><Statistic title="Trùng CCCD" value={metrics.duplicates} /></Card>
        <Card size="small"><Statistic title="Thời gian đối chiếu TB" value={formatReviewTime(metrics.avgReviewSeconds)} /></Card>
      </div>

      <Card size="small" title="Chọn phiếu đối chiếu (Phím tắt: Alt+S Lưu · Alt+Enter Xác nhận · Alt+N Tiếp · Alt+P Trước)">
        <Space wrap>
          {forms.map(f => {
            const active = f.so_phieu === selectedSoPhieu;
            return (
              <Button
                key={f.so_phieu}
                size="small"
                type={active ? 'primary' : 'default'}
                danger={f.must_review && !['approved', 'edited_approved'].includes(f.status)}
                onClick={() => setSelectedSoPhieu(f.so_phieu)}
              >
                {f.so_phieu} {f.duplicate_of ? '(TRÙNG)' : ''}
              </Button>
            );
          })}
        </Space>
      </Card>

      {feedback && <Alert showIcon type={feedback.type} message={feedback.text} />}

      {formDetail && (
        <div className="bt3-split">
          <Card
            size="small"
            title={`Ảnh phiếu ${formDetail.so_phieu}`}
            extra={
              <Segmented
                size="small"
                value={variant}
                onChange={setVariant}
                options={[
                  { label: 'Đã xử lý (có tô vùng)', value: 'xu_ly' },
                  { label: 'Ảnh gốc', value: 'goc' },
                ]}
              />
            }
          >
            <div className="bt3-viewer-frame">
              {previewUrl ? (
                <div className="bt3-viewer-canvas">
                  <img src={previewUrl} alt={formDetail.so_phieu} />
                  {overlayStyle && <div className="bt3-bbox-overlay" style={overlayStyle} />}
                </div>
              ) : (
                <Spin tip="Đang tải ảnh phiếu…"><div style={{ height: 320 }} /></Spin>
              )}
            </div>
          </Card>

          <Card
            size="small"
            title={
              <Space>
                <span>Trường dữ liệu: {formDetail.so_phieu}</span>
                <Tag color={BT3_STATUS_TAG[formDetail.status]?.color || 'default'}>
                  {BT3_STATUS_TAG[formDetail.status]?.label || formDetail.status}
                </Tag>
                <Tag>Thời gian: {formatReviewTime(formDetail.review_seconds)}</Tag>
              </Space>
            }
          >
            <Space direction="vertical" style={{ width: '100%' }} size="small">
              {formDetail.reasons?.length > 0 && (
                <Alert
                  showIcon
                  type={formDetail.must_review ? 'error' : 'info'}
                  message={formDetail.must_review ? 'Phiếu bị chặn / bắt buộc người duyệt' : 'Các chỉnh sửa tự động an toàn'}
                  description={
                    <ul style={{ margin: 0, paddingLeft: 18 }}>
                      {formDetail.reasons.map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                  }
                />
              )}

              <Table
                rowKey="key"
                size="small"
                pagination={false}
                dataSource={fieldRows}
                onRow={record => ({ onClick: () => setActiveField(record.key), style: { cursor: 'pointer' } })}
                columns={[
                  { title: 'Trường', dataIndex: 'label', key: 'label', width: 130 },
                  {
                    title: 'Giá trị thô (OCR)',
                    dataIndex: 'raw',
                    key: 'raw',
                    render: v => <Typography.Text type="secondary">{v ?? '—'}</Typography.Text>,
                  },
                  {
                    title: 'Giá trị sau chuẩn hóa (sửa trực tiếp)',
                    key: 'edit',
                    render: (_, r) => (
                      <Input
                        size="small"
                        value={draftValues[r.key] ?? ''}
                        onFocus={() => setActiveField(r.key)}
                        onChange={e => setDraftValues(prev => ({ ...prev, [r.key]: e.target.value }))}
                      />
                    ),
                  },
                  {
                    title: 'Tin cậy / Cờ',
                    key: 'conf',
                    width: 130,
                    render: (_, r) => (
                      <Space wrap size={2}>
                        <Tag color={r.conf >= 0.8 ? 'green' : r.conf >= 0.6 ? 'gold' : 'red'}>
                          {Math.round((r.conf || 0) * 100)}%
                        </Tag>
                        {(r.flags || []).map(fl => <Tag key={fl} color="volcano">{fl}</Tag>)}
                      </Space>
                    ),
                  },
                ]}
              />

              <Input
                placeholder="Ghi chú sửa đổi của người đối chiếu (tùy chọn)"
                value={note}
                onChange={e => setNote(e.target.value)}
              />
              <Space wrap>
                <Button icon={<SaveOutlined />} loading={busy} onClick={handleSave}>
                  Lưu & kiểm CCCD (Alt+S)
                </Button>
                <Button type="primary" icon={<CheckOutlined />} loading={busy} onClick={handleConfirm}>
                  Xác nhận phiếu (Alt+Enter)
                </Button>
                <Button onClick={() => moveForm(-1)}>← Phiếu trước (Alt+P)</Button>
                <Button onClick={() => moveForm(1)}>Phiếu tiếp (Alt+N) →</Button>
              </Space>
            </Space>
          </Card>
        </div>
      )}
    </Space>
  );
}
