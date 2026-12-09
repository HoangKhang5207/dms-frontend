import { useEffect, useState } from 'react';
import { Button, Card, Select, Space } from 'antd';
import { executeProjectAction } from '../../../api/agenticApi';
import AgenticShell, { EnvelopeSummary, RequestFeedback } from './AgenticShell';
import { useAgenticRequest } from './useAgenticRequest';

const ARTIFACT_OPTIONS = [
  { value: 'manifest', label: 'Manifest & Benchmark (mặc định)' },
  { value: 'readme', label: 'README.md' },
  { value: 'tutorial_vi', label: 'Hướng dẫn Tiếng Việt (tutorial.vi.md)' },
  { value: 'tutorial_en', label: 'English Tutorial (tutorial.en.md)' },
  { value: 'draft', label: 'Bản nháp PR (PR_DRAFT.md — chỉ đọc)' },
];

function ContributionWorkspace({ refresh, onDenied }) {
  const [artifact, setArtifact] = useState('manifest');
  const req = useAgenticRequest(onDenied, refresh);
  const { run } = req;

  useEffect(() => {
    const payload = artifact === 'manifest' ? {} : { artifact };
    run(signal => executeProjectAction('p12', 'artifacts', payload, { signal }));
  }, [artifact, run]);

  return (
    <>
      <Card className="agentic-card" title="Thông tin gói DoubleFilterRetriever (chỉ đọc — nội bộ)"
        extra={
          <Space wrap>
            <Select aria-label="Chọn tài liệu gói P12" value={artifact} options={ARTIFACT_OPTIONS} onChange={setArtifact} style={{ minWidth: 220 }} />
            <Button onClick={() => run(signal => executeProjectAction('p12', 'artifacts', artifact === 'manifest' ? {} : { artifact }, { signal }))} disabled={req.loading}>
              Tải lại
            </Button>
          </Space>
        }>
        <RequestFeedback req={req} label="Đang tải tài liệu gói P12…" />
        {req.data && <EnvelopeSummary response={req.data} />}
      </Card>
    </>
  );
}

export default function ContributionPage() {
  return (
    <AgenticShell
      title="Gói đóng góp mã nguồn mở (P12)"
      subtitle="Hiển thị tài liệu, giấy phép và kết quả benchmark giả lập seed 42 của gói langgraph-double-filter-retriever trong nội bộ."
      headingId="p12-heading"
      requiredPerm={{ allOf: ['gaa.search'] }}
      deniedTitle="Bạn chưa có quyền xem tài liệu P12 (gaa.search)"
      notice={{
        title: 'Chưa cấp quyền công bố công khai (NOT_AUTHORIZED)',
        description: 'Màn hình này chỉ đọc thông tin gói nội bộ và không cung cấp nút mở Pull Request hay xuất bản ra ngoài.',
      }}
    >
      {props => <ContributionWorkspace {...props} />}
    </AgenticShell>
  );
}
