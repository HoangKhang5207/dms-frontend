import React, { lazy, Suspense } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';

// Import các component
import MainLayout from '../layouts/MainLayout';
import DashboardLayout from '../layouts/DashboardLayout/DashboardLayout'; // Layout mới
import ProtectedRoute from './ProtectedRoute';
import AnimatedPage from '../components/AnimatedPage/AnimatedPage';
import StatusPageShell from '../components/StatusPageShell/StatusPageShell';

// Import các trang
import HomePage from '../pages/HomePage/HomePage';
import LoginPage from '../pages/LoginPage/LoginPage';
import RegisterPage from '../pages/RegisterPage/RegisterPage';
import VerifyEmailMessagePage from '../pages/VerifyEmailMessagePage/VerifyEmailMessagePage';
import VerifyEmailPage from '../pages/VerifyEmailPage/VerifyEmailPage';
import ForgotPasswordPage from '../pages/ForgotPasswordPage/ForgotPasswordPage';
import ResetPasswordPage from '../pages/ResetPasswordPage/ResetPasswordPage';
import NoOrganizationPage from '../pages/Home/NoOrganizationPage';
import CreateOrganizationPage from '../pages/Home/CreateOrganizationPage';
import PendingOrganizationPage from '../pages/Home/PendingOrganizationPage';
import MainDashboard from '../pages/Home/MainDashboard';
import OrganizationPage from '../pages/Home/Organization/OrganizationPage';
import InfoTab from '../pages/Home/Organization/Tabs/InfoTab';
import DepartmentsTab from '../pages/Home/Organization/Tabs/DepartmentsTab';
import MembersTab from '../pages/Home/Organization/Tabs/MembersTab';
import AcceptInvitationPage from '../pages/AcceptInvitationPage/AcceptInvitationPage';
import DocumentManagementPage from '../pages/Home/DocumentManagement/DocumentManagementPage';
import CategoryView from '../pages/Home/DocumentManagement/CategoryView';
import DocumentView from '../pages/Home/DocumentManagement/DocumentView';
import SearchResultsPage from '../pages/Home/DocumentManagement/SearchResultsPage';
import HomeDispatcher from '../pages/Home/HomeDispatcher';

// Placeholders for pages to be implemented
const AgentAnalysisPage = lazy(() => import('../pages/Home/AgentAnalysis/AgentAnalysisPage'));
const AgenticPage = lazy(() => import('../pages/Home/Agentic/AgenticPage'));
const ExtractionPage = lazy(() => import('../pages/Home/Agentic/ExtractionPage'));
const RagPage = lazy(() => import('../pages/Home/Agentic/RagPage'));
const ReActPage = lazy(() => import('../pages/Home/Agentic/ReActPage'));
const WardReportPage = lazy(() => import('../pages/Home/Agentic/WardReportPage'));
const ConversationPage = lazy(() => import('../pages/Home/Agentic/ConversationPage'));
const ApprovalPage = lazy(() => import('../pages/Home/Agentic/ApprovalPage'));
const RoutingPage = lazy(() => import('../pages/Home/Agentic/RoutingPage'));
const EventsPage = lazy(() => import('../pages/Home/Agentic/EventsPage'));
const DebatePage = lazy(() => import('../pages/Home/Agentic/DebatePage'));
const OperationsPage = lazy(() => import('../pages/Home/Agentic/OperationsPage'));
const ContributionPage = lazy(() => import('../pages/Home/Agentic/ContributionPage'));
const Bt3WorkspacePage = lazy(() => import('../pages/Home/Agentic/Bt3/Bt3WorkspacePage'));

const AppRouter = () => {
    const location = useLocation();

    return (
        <AnimatePresence mode="wait">
            <Routes location={location} key={location.pathname}>
                {/* --- CÁC ROUTE PUBLIC --- */}
                <Route path="/" element={<MainLayout />}>
                    <Route index element={<AnimatedPage><HomePage /></AnimatedPage>} />
                    <Route path="login" element={<AnimatedPage><LoginPage /></AnimatedPage>} />
                    <Route path="register" element={<AnimatedPage><RegisterPage /></AnimatedPage>} />
                    <Route path="forgot-password" element={<AnimatedPage><ForgotPasswordPage /></AnimatedPage>} />
                </Route>
                <Route path="/verify-email-message" element={<AnimatedPage><StatusPageShell><VerifyEmailMessagePage /></StatusPageShell></AnimatedPage>} />
                <Route path="/verifired" element={<AnimatedPage><StatusPageShell><VerifyEmailPage /></StatusPageShell></AnimatedPage>} />
                <Route path="/reset-password" element={<AnimatedPage><StatusPageShell><ResetPasswordPage /></StatusPageShell></AnimatedPage>} />
                <Route path="/accepted-join" element={<AnimatedPage><StatusPageShell><AcceptInvitationPage /></StatusPageShell></AnimatedPage>} />

                {/* --- CÁC ROUTE CẦN BẢO VỆ (ĐÃ SỬA LẠI CẤU TRÚC) --- */}
                <Route element={<ProtectedRoute />}>
                    <Route path="/home" element={<DashboardLayout />}>
                        <Route index element={<HomeDispatcher />} />
                        <Route path="dashboard" element={<AnimatedPage><MainDashboard /></AnimatedPage>} />
                        <Route path="agent-analysis" element={<Suspense fallback={<p>Đang tải phân tích tài liệu…</p>}><AgentAnalysisPage /></Suspense>} />
                        <Route path="agentic" element={<Suspense fallback={<p>Đang tải Agentic AI…</p>}><AgenticPage /></Suspense>} />
                        <Route path="agentic/extraction" element={<Suspense fallback={<p>Đang tải trích xuất hồ sơ…</p>}><ExtractionPage /></Suspense>} />
                        <Route path="agentic/documents" element={<Suspense fallback={<p>Đang tải hỏi đáp tài liệu…</p>}><RagPage /></Suspense>} />
                        <Route path="agentic/react" element={<Suspense fallback={<p>Đang tải điều tra ReAct…</p>}><ReActPage /></Suspense>} />
                        <Route path="agentic/ward-report" element={<Suspense fallback={<p>Đang tải báo cáo phường…</p>}><WardReportPage /></Suspense>} />
                        <Route path="agentic/conversation" element={<Suspense fallback={<p>Đang tải hội thoại ký ức…</p>}><ConversationPage /></Suspense>} />
                        <Route path="agentic/approvals" element={<Suspense fallback={<p>Đang tải phê duyệt đề xuất…</p>}><ApprovalPage /></Suspense>} />
                        <Route path="agentic/routing-cost" element={<Suspense fallback={<p>Đang tải định tuyến chi phí…</p>}><RoutingPage /></Suspense>} />
                        <Route path="agentic/events" element={<Suspense fallback={<p>Đang tải hàng đợi sự kiện…</p>}><EventsPage /></Suspense>} />
                        <Route path="agentic/debate" element={<Suspense fallback={<p>Đang tải tranh luận & phản biện…</p>}><DebatePage /></Suspense>} />
                        <Route path="agentic/operations" element={<Suspense fallback={<p>Đang tải giám sát vận hành…</p>}><OperationsPage /></Suspense>} />
                        <Route path="agentic/contribution" element={<Suspense fallback={<p>Đang tải gói đóng góp…</p>}><ContributionPage /></Suspense>} />
                        <Route path="agentic/bt3" element={<Suspense fallback={<p>Đang tải bóc tách tài liệu → CSDL…</p>}><Bt3WorkspacePage /></Suspense>} />
                        <Route path="no-organization" element={<AnimatedPage><NoOrganizationPage /></AnimatedPage>} />
                        <Route path="create-organization" element={<AnimatedPage><CreateOrganizationPage /></AnimatedPage>} />
                        <Route path="pending-organization" element={<AnimatedPage><PendingOrganizationPage /></AnimatedPage>} />

                        {/* Các route quản lý tổ chức */}
                        <Route path="organization" element={<OrganizationPage />}>
                            <Route path="info" element={<AnimatedPage><InfoTab /></AnimatedPage>} />
                            <Route path="departments" element={<AnimatedPage><DepartmentsTab /></AnimatedPage>} />
                            <Route path="members" element={<AnimatedPage><MembersTab /></AnimatedPage>} />
                        </Route>

                        {/* Các Route mới cho Quản lý tài liệu */}
                        <Route path="document-management" element={<AnimatedPage><DocumentManagementPage /></AnimatedPage>} />
                        <Route path="document-management/search" element={<AnimatedPage><SearchResultsPage /></AnimatedPage>} />
                        <Route path="document-management/:departmentId" element={<AnimatedPage><CategoryView /></AnimatedPage>} />
                        <Route path="document-management/:departmentId/:categoryId" element={<AnimatedPage><DocumentView /></AnimatedPage>} />
                    </Route>
                </Route>
            </Routes>
        </AnimatePresence>
    );
};

export default AppRouter;
