import axiosInstance from './axiosInstance';
import { apiRoot } from '../pages/Home/AgentAnalysis/agentResults';

function opts(signal, timeout = 30000) {
  return { baseURL: apiRoot(axiosInstance.defaults.baseURL), signal, timeout };
}

export async function getOperationsOverview({ windowSeconds = 3600, signal } = {}) {
  return (await axiosInstance.post(
    '/api/webdoc/projects/p11/overview/telemetry',
    { operation: 'overview', window_seconds: windowSeconds },
    opts(signal, 15000),
  )).data;
}

export async function getOperationsTraces({ windowSeconds = 3600, limit = 50, signal } = {}) {
  return (await axiosInstance.post(
    '/api/webdoc/projects/p11/traces/telemetry',
    { operation: 'traces', window_seconds: windowSeconds, limit },
    opts(signal, 15000),
  )).data;
}

export async function getOperationsTraceTree(requestRef, { signal } = {}) {
  return (await axiosInstance.post(
    '/api/webdoc/projects/p11/traces/operations',
    { operation: 'trace_tree', request_ref: requestRef },
    opts(signal, 15000),
  )).data;
}

export async function postOperationsCanary(body, { signal } = {}) {
  return (await axiosInstance.post(
    '/api/webdoc/projects/p11/canary/operations',
    body,
    opts(signal, 15000),
  )).data;
}

export async function postOperationsRollback(canaryId, reason = 'Manual rollback', { signal } = {}) {
  return (await axiosInstance.post(
    '/api/webdoc/projects/p11/rollback/operations',
    { operation: 'rollback', canary_id: canaryId, reason },
    opts(signal, 15000),
  )).data;
}

export async function postOperationsFaults(body, { signal } = {}) {
  return (await axiosInstance.post(
    '/api/webdoc/projects/p11/faults/operations',
    body,
    opts(signal, 15000),
  )).data;
}

export async function executeProjectAction(project, action, payload = {}, { signal, timeout = 185000 } = {}) {
  return (await axiosInstance.post(
    `/api/webdoc/projects/${project}/${action}`,
    { project, action, payload },
    opts(signal, timeout),
  )).data;
}
