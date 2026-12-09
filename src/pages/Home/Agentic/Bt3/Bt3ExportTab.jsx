import { useEffect, useState } from 'react';
import { Alert, Button, Card, Empty, Input, Space, Switch, Typography } from 'antd';
import { DownloadOutlined, FileExcelOutlined } from '@ant-design/icons';
import { downloadBt3ChangeLog, downloadBt3Excel, getBt3DefaultMappings } from '../../../../api/bt3Api';
import { parseMappingJson } from './bt3Helpers';

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function Bt3ExportTab({ track, batch }) {
  const [approvedOnly, setApprovedOnly] = useState(true);
  const [mappingText, setMappingText] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    let active = true;
    getBt3DefaultMappings()
      .then(data => {
        if (active && data?.[track]) {
          setMappingText(JSON.stringify(data[track], null, 2));
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [track]);

  if (!batch?.batch_id) {
    return <Empty description="Hãy chọn một lô đã xử lý để xuất Excel theo mẫu." />;
  }

  const handleExportExcel = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const mappingOverride = parseMappingJson(mappingText);
      const blob = await downloadBt3Excel(batch.batch_id, { approvedOnly, mappingOverride });
      const filename = track === 'A' ? `Mau_A_${batch.batch_id}.xlsx` : `Mau_B_${batch.batch_id}.xlsx`;
      triggerDownload(blob, filename);
      setFeedback({ type: 'success', text: `Đã xuất thành công ${filename} (giữ nguyên định dạng và ô gộp của mẫu).` });
    } catch (e) {
      setFeedback({
        type: 'error',
        text: e?.response?.status === 409
          ? 'Chưa có bản ghi nào được phê duyệt trong lô này. Hãy duyệt trước hoặc bật chế độ xem trước QA.'
          : (e?.response?.data?.message || e.message || 'Lỗi xuất Excel'),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleExportLog = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const blob = await downloadBt3ChangeLog(batch.batch_id);
      triggerDownload(blob, `Nhat_ky_sua_doi_${batch.batch_id}.xlsx`);
      setFeedback({ type: 'success', text: 'Đã tải xuống Nhật ký sửa đổi (Excel).' });
    } catch (e) {
      setFeedback({ type: 'error', text: e?.response?.data?.message || e.message || 'Không tải được nhật ký sửa đổi' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      {feedback && <Alert showIcon type={feedback.type} message={feedback.text} />}
      <Card
        size="small"
        title={track === 'A'
          ? 'Bài 8A — Xuất Mẫu A (Mau_A_CSDL_thiet_bi.xlsx: CSDL_ThietBi từ dòng 6 + CanhBao)'
          : 'Bài 8B — Xuất Mẫu B (Mau_B_tong_hop_dang_ky.xlsx: Phieu theo ô cố định + DanhSach)'}
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Space align="center">
            <Switch checked={approvedOnly} onChange={setApprovedOnly} />
            <Typography.Text strong>
              {approvedOnly
                ? 'Chỉ xuất bản ghi đã duyệt (mặc định chuẩn đề bài)'
                : 'Chế độ xem trước / QA đối chiếu đáp án (xuất cả mục chưa duyệt kèm trạng thái)'}
            </Typography.Text>
          </Space>

          <div>
            <Typography.Text strong>
              Cấu hình ánh xạ ô Excel (JSON) — sửa trực tiếp 1 ô bất kỳ và bấm Xuất lại mà KHÔNG cần sửa mã nguồn:
            </Typography.Text>
            <Input.TextArea
              rows={12}
              style={{ fontFamily: 'monospace', marginTop: 6 }}
              value={mappingText}
              onChange={e => setMappingText(e.target.value)}
            />
          </div>

          <Space wrap>
            <Button type="primary" icon={<FileExcelOutlined />} loading={busy} onClick={handleExportExcel}>
              {track === 'A' ? 'Xuất Excel Mẫu A' : 'Xuất Excel Mẫu B'}
            </Button>
            <Button icon={<DownloadOutlined />} loading={busy} onClick={handleExportLog}>
              Tải Nhật ký sửa đổi (Excel)
            </Button>
          </Space>
        </Space>
      </Card>
    </Space>
  );
}
