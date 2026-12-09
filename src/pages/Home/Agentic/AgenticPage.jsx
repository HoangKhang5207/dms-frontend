import { useNavigate } from 'react-router-dom';
import { Button, Card, Empty, Tag, Typography } from 'antd';
import AgenticShell from './AgenticShell';
import { AGENTIC_ROUTES, hasAgenticPerm } from './projectResults';

export default function AgenticPage() {
  const navigate = useNavigate();
  return (
    <AgenticShell
      title="Không gian Agentic AI"
      subtitle="Tổng hợp 12 năng lực Agentic AI tích hợp theo quyền hiện hành của tài khoản DMS."
      headingId="agentic-hub-heading"
      requiredPerm={{ anyOf: ['gaa.search', 'gaa.analytics', 'gaa.view_proposed', 'gaa.ops'] }}
      deniedTitle="Bạn chưa được cấp quyền sử dụng các chức năng Agentic AI"
    >
      {({ gaa }) => {
        const items = AGENTIC_ROUTES.filter(r => r.key !== 'agentic-hub' && hasAgenticPerm(gaa.capabilities, r.perm));
        if (items.length === 0) return <Empty description="Không có chức năng Agentic AI khả dụng trong phạm vi quyền hiện tại." />;
        return (
          <div className="agentic-grid">
            {items.map(item => (
              <Card key={item.key} className="agentic-card">
                <div className="agentic-hub-card">
                  <div>
                    <Tag color="blue" style={{ marginBottom: 8 }}>{item.project}</Tag>
                    <Typography.Title level={4} style={{ marginTop: 0, color: '#071b66' }}>{item.title}</Typography.Title>
                    <p className="agentic-note">{item.desc}</p>
                  </div>
                  <Button type="primary" block onClick={() => navigate(item.path)}>Mở chức năng</Button>
                </div>
              </Card>
            ))}
          </div>
        );
      }}
    </AgenticShell>
  );
}
