import { useEffect, useState } from 'react';
import { Alert, Button, Card, Empty, Space, Spin, Table, Tag, Typography } from 'antd';
import { getOperationsTraces, getOperationsTraceTree } from '../../../api/agenticApi';
import { formatViNumber } from '../AgentAnalysis/agentResults';
import { agenticErrorMessage, formatTimestamp, validateTraceSummaries, validateTraceTree } from './projectResults';

const KIND_COLOR = { agent: 'blue', model: 'geekblue', tool: 'cyan', sandbox: 'purple' };

export default function OperationsTracesTab({ windowSeconds, refresh, onDenied }) {
  const [rev, setRev] = useState(0);
  const [listState, setListState] = useState({ loading: true, rows: [], error: null });
  const [selectedRef, setSelectedRef] = useState(null);
  const [treeState, setTreeState] = useState({ loading: false, tree: null, error: null });

  useEffect(() => {
    const controller = new AbortController();
    setListState({ loading: true, rows: [], error: null });
    getOperationsTraces({ windowSeconds, limit: 50, signal: controller.signal })
      .then(validateTraceSummaries)
      .then(rows => { if (!controller.signal.aborted) setListState({ loading: false, rows, error: null }); })
      .catch(error => {
        if (controller.signal.aborted) return;
        const msg = agenticErrorMessage(error);
        if (error.response?.status === 403) { setListState({ loading: false, rows: [], error: null }); onDenied(msg); refresh(); }
        else setListState({ loading: false, rows: [], error: msg });
      });
    return () => controller.abort();
  }, [windowSeconds, rev, refresh, onDenied]);

  useEffect(() => {
    if (!selectedRef) { setTreeState({ loading: false, tree: null, error: null }); return undefined; }
    const controller = new AbortController();
    setTreeState({ loading: true, tree: null, error: null });
    getOperationsTraceTree(selectedRef, { signal: controller.signal })
      .then(validateTraceTree)
      .then(tree => { if (!controller.signal.aborted) setTreeState({ loading: false, tree, error: null }); })
      .catch(error => {
        if (controller.signal.aborted) return;
        const msg = agenticErrorMessage(error);
        if (error.response?.status === 403) { setTreeState({ loading: false, tree: null, error: null }); onDenied(msg); refresh(); }
        else setTreeState({ loading: false, tree: null, error: msg });
      });
    return () => controller.abort();
  }, [selectedRef, refresh, onDenied]);

  const columns = [
    { title: 'Mã tham chiếu', dataIndex: 'request_ref', key: 'ref', render: v => <code>{v.slice(0, 12)}…</code> },
    { title: 'Dự án / Tác vụ', key: 'op', render: (_, r) => `${r.project}.${r.action}` },
    { title: 'Trạng thái', key: 'st', render: (_, r) => <Tag color={r.summary.status === 'ok' ? 'green' : 'volcano'}>{r.summary.status}</Tag> },
    { title: 'Thời gian', key: 'dur', render: (_, r) => `${formatViNumber(r.summary.duration_ms)} ms` },
    { title: 'Ghi nhận', dataIndex: 'recorded_ms', key: 'ts', render: formatTimestamp },
    {
      title: 'Cây Span', key: 'act',
      render: (_, r) => <Button size="small" onClick={() => setSelectedRef(r.request_ref)}>Xem spans</Button>,
    },
  ];

  return (
    <div className="agentic-page">
      <div className="agentic-header">
        <p className="agentic-note">Mỗi dòng là tóm tắt siêu dữ liệu đã lọc; chọn &ldquo;Xem spans&rdquo; để mở cây agent → model / tool / sandbox (không chứa tọa độ hay SĐT).</p>
        <Button onClick={() => setRev(n => n + 1)} disabled={listState.loading}>Tải lại truy vết</Button>
      </div>
      {listState.error && <Alert type="error" showIcon message={listState.error} />}
      <div className="agentic-table-wrap">
        <Table rowKey="request_ref" size="small" loading={listState.loading} dataSource={listState.rows} columns={columns}
          pagination={{ pageSize: 10 }} locale={{ emptyText: <Empty description="Chưa có bản ghi truy vết trong cửa sổ này." /> }} />
      </div>
      {selectedRef && (
        <Card className="agentic-card" title={`Cây Span — ${selectedRef.slice(0, 16)}…`}
          extra={<Button size="small" onClick={() => setSelectedRef(null)}>Đóng</Button>}>
          {treeState.loading && <Spin size="small" />}
          {treeState.error && <Alert type="error" showIcon message={treeState.error} />}
          {treeState.tree && (
            treeState.tree.spans.length === 0
              ? <Empty description="Chưa có span chi tiết (bật cờ GAA_P11_OPERATIONS_ENABLED để thu thập model/tool/sandbox spans)." />
              : <Space direction="vertical" style={{ width: '100%' }}>
                {treeState.tree.spans.map(span => (
                  <div key={span.span_id} className={`agentic-span-row${span.parent_span_id ? ' is-child' : ''}`}>
                    <Tag color={KIND_COLOR[span.kind] || 'default'}>{span.kind}</Tag>
                    <Typography.Text strong>{span.name}</Typography.Text>
                    <Tag color={span.status === 'ok' ? 'green' : 'red'}>{span.status}</Tag>
                    <span>{formatViNumber(span.duration_ms)} ms</span>
                    {span.metadata?.model && <Tag color="blue">{span.metadata.model}</Tag>}
                    {span.metadata?.release_id && <Tag color="cyan">{span.metadata.release_id}</Tag>}
                  </div>
                ))}
              </Space>
          )}
        </Card>
      )}
    </div>
  );
}
