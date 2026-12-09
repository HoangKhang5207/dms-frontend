import axiosInstance from './axiosInstance';
import { apiRoot } from '../pages/Home/AgentAnalysis/agentResults';

function opts(signal, timeout = 60000, extra = {}) {
  return { baseURL: apiRoot(axiosInstance.defaults.baseURL), signal, timeout, ...extra };
}

export async function listBt3Batches(track, { signal } = {}) {
  const params = track ? { track } : {};
  return (await axiosInstance.get('/api/webdoc/projects/bt3/batches', opts(signal, 15000, { params }))).data;
}

export async function uploadBt3Batch(track, files, { signal } = {}) {
  const form = new FormData();
  form.append('track', track);
  for (const file of files) {
    form.append('files', file);
  }
  return (await axiosInstance.post(
    '/api/webdoc/projects/bt3/batches',
    form,
    opts(signal, 120000),
  )).data;
}

export async function runBt3Batch(batchId, { useLlm = false, signal } = {}) {
  return (await axiosInstance.post(
    `/api/webdoc/projects/bt3/batches/${encodeURIComponent(batchId)}/run`,
    { use_llm: useLlm },
    opts(signal, 185000),
  )).data;
}

export async function getBt3Batch(batchId, { signal } = {}) {
  return (await axiosInstance.get(
    `/api/webdoc/projects/bt3/batches/${encodeURIComponent(batchId)}`,
    opts(signal, 30000),
  )).data;
}

export async function fetchBt3PreviewBlobUrl(batchId, fileId, { variant = 'xu_ly', page = 1, signal } = {}) {
  const resp = await axiosInstance.get(
    `/api/webdoc/projects/bt3/batches/${encodeURIComponent(batchId)}/files/${encodeURIComponent(fileId)}/preview`,
    opts(signal, 60000, { params: { variant, page }, responseType: 'blob' }),
  );
  return URL.createObjectURL(resp.data);
}

export async function getBt3Form(batchId, soPhieu, { signal } = {}) {
  return (await axiosInstance.get(
    `/api/webdoc/projects/bt3/batches/${encodeURIComponent(batchId)}/forms/${encodeURIComponent(soPhieu)}`,
    opts(signal, 30000),
  )).data;
}

export async function patchBt3Form(batchId, soPhieu, { truong, ghiChu = '', expectedVersion, signal }) {
  return (await axiosInstance.patch(
    `/api/webdoc/projects/bt3/batches/${encodeURIComponent(batchId)}/forms/${encodeURIComponent(soPhieu)}`,
    { truong, ghi_chu: ghiChu, expected_version: expectedVersion },
    opts(signal, 30000),
  )).data;
}

export async function confirmBt3Form(batchId, soPhieu, { expectedVersion, signal } = {}) {
  return (await axiosInstance.post(
    `/api/webdoc/projects/bt3/batches/${encodeURIComponent(batchId)}/forms/${encodeURIComponent(soPhieu)}/confirm`,
    { expected_version: expectedVersion },
    opts(signal, 30000),
  )).data;
}

export async function batchApproveBt3(batchId, { note = '', signal } = {}) {
  return (await axiosInstance.post(
    `/api/webdoc/projects/bt3/batches/${encodeURIComponent(batchId)}/approve-batch`,
    { note },
    opts(signal, 60000),
  )).data;
}

export async function decideBt3Item(batchId, body, { signal } = {}) {
  return (await axiosInstance.post(
    `/api/webdoc/projects/bt3/batches/${encodeURIComponent(batchId)}/decide`,
    body,
    opts(signal, 60000),
  )).data;
}

export async function listApprovedEquipment(batchId, { signal } = {}) {
  const params = batchId ? { batchId } : {};
  return (await axiosInstance.get('/api/webdoc/projects/bt3/db/equipment', opts(signal, 30000, { params }))).data;
}

export async function listApprovedCustomers({ signal } = {}) {
  return (await axiosInstance.get('/api/webdoc/projects/bt3/db/customers', opts(signal, 30000))).data;
}

export async function getBt3Audit(batchId, { signal } = {}) {
  return (await axiosInstance.get(
    `/api/webdoc/projects/bt3/batches/${encodeURIComponent(batchId)}/audit`,
    opts(signal, 30000),
  )).data;
}

export async function getBt3DefaultMappings({ signal } = {}) {
  return (await axiosInstance.get('/api/webdoc/projects/bt3/config/mappings', opts(signal, 15000))).data;
}

export async function downloadBt3Excel(batchId, { approvedOnly = true, mappingOverride = null, signal } = {}) {
  const payload = { approved_only: approvedOnly };
  if (mappingOverride) payload.mapping_override = mappingOverride;
  const resp = await axiosInstance.post(
    `/api/webdoc/projects/bt3/batches/${encodeURIComponent(batchId)}/export`,
    payload,
    opts(signal, 120000, { responseType: 'blob' }),
  );
  return resp.data;
}

export async function downloadBt3ChangeLog(batchId, { signal } = {}) {
  const resp = await axiosInstance.get(
    `/api/webdoc/projects/bt3/batches/${encodeURIComponent(batchId)}/change-log`,
    opts(signal, 60000, { responseType: 'blob' }),
  );
  return resp.data;
}
