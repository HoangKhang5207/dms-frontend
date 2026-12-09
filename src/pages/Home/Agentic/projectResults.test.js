import test from 'node:test';
import assert from 'node:assert/strict';

const module = await import('./projectResults.js').catch(() => ({}));
const valid = { metrics_status:'request_summaries_only', completeness:'unknown', native_collector_acceptance:'not_verified',
  window_seconds:3600, sample_count:0, p50_ms:null, p95_ms:null, error_count:0, error_rate:null,
  partial_count:0, denied_count:0, cost_usd:null, known_cost_count:0, measured_cost_count:0, estimated_cost_count:0 };

test('overview preserves empty and unknown measurements rather than fabricating zero', () => {
  assert.equal(typeof module.validateOverview, 'function');
  const value = module.validateOverview(valid);
  assert.equal(value.cost_usd, null);
  assert.equal(value.p95_ms, null);
  assert.equal(value.completeness, 'unknown');
});

test('overview rejects invalid metadata, nonfinite numbers and impossible sample counts', () => {
  assert.equal(typeof module.validateOverview, 'function');
  for (const patch of [{metrics_status:'complete'}, {completeness:'complete'}, {sample_count:-1},
    {error_count:1}, {error_rate:1.5}, {cost_usd:Infinity}, {known_cost_count:1},
    {measured_cost_count:1}, {window_seconds:0}, {p95_ms:'<img src=x>'}]) {
    assert.throws(() => module.validateOverview({...valid,...patch}));
  }
});

test('overview accepts bounded real samples and measured/estimated counts', () => {
  assert.equal(typeof module.validateOverview, 'function');
  const result = module.validateOverview({...valid,sample_count:3,p50_ms:12,p95_ms:90,error_count:1,error_rate:1/3,
    cost_usd:0.5,known_cost_count:2,measured_cost_count:1,estimated_cost_count:1});
  assert.equal(result.p95_ms,90);
  assert.equal(result.known_cost_count,2);
});

test('error rate uses a readable Vietnamese percentage and preserves missing values', () => {
  assert.equal(typeof module.formatRate, 'function');
  assert.equal(module.formatRate(1 / 3), '33,33%');
  assert.equal(module.formatRate(0), '0%');
  assert.equal(module.formatRate(null), 'Chưa có dữ liệu');
});

test('trace summaries and trace trees reject coordinates, phones, nested objects and bad status', () => {
  const ref = 'a'.repeat(64);
  const rows = module.validateTraceSummaries([
    { request_ref: ref, project: 'p4', action: 'reports', recorded_ms: 1765152000000, summary: { status: 'ok', duration_ms: 145, export_status: 'accepted' } },
  ]);
  assert.equal(rows.length, 1);
  assert.throws(() => module.validateTraceSummaries([{ request_ref: 'bad', project: 'p4', action: 'reports', recorded_ms: 1, summary: { status: 'ok', duration_ms: 1, export_status: 'disabled' } }]));

  const tree = module.validateTraceTree({
    request_ref: ref,
    spans: [
      { trace_id: 'b'.repeat(32), span_id: '1'.repeat(16), parent_span_id: '', project: 'p4', action: 'reports', kind: 'agent', name: 'p4.reports', status: 'ok', duration_ms: 210, recorded_ms: 1765152000000, metadata: { project: 'p4', status: 'ok' } },
      { trace_id: 'b'.repeat(32), span_id: '2'.repeat(16), parent_span_id: '1'.repeat(16), project: 'p4', action: 'reports', kind: 'tool', name: 'get_coordinates', status: 'ok', duration_ms: 40, recorded_ms: 1765152000000, metadata: { tool: 'get_coordinates', status: 'ok' } },
    ],
  });
  assert.equal(tree.spans.length, 2);
  // Reject unknown keys, nested objects (prevents React render crash), phone numbers, invalid status.
  assert.throws(() => module.validateTraceTree({
    request_ref: ref,
    spans: [{ trace_id: 'b'.repeat(32), span_id: '2'.repeat(16), parent_span_id: '', project: 'p4', action: 'reports', kind: 'tool', name: 'get_sewers', status: 'ok', duration_ms: 10, recorded_ms: 1, metadata: { x_vn2000: 2012345 } }],
  }));
  assert.throws(() => module.validateTraceTree({
    request_ref: ref,
    spans: [{ trace_id: 'b'.repeat(32), span_id: '2'.repeat(16), parent_span_id: '', project: 'p4', action: 'reports', kind: 'model', name: 'local.model', status: 'ok', duration_ms: 10, recorded_ms: 1, metadata: { model: { x_vn2000: 2012345 } } }],
  }));
  assert.throws(() => module.validateTraceTree({
    request_ref: ref,
    spans: [{ trace_id: 'b'.repeat(32), span_id: '2'.repeat(16), parent_span_id: '', project: 'p4', action: 'reports', kind: 'tool', name: '0912345678', status: 'ok', duration_ms: 10, recorded_ms: 1, metadata: {} }],
  }));
  assert.throws(() => module.validateTraceTree({
    request_ref: ref,
    spans: [{ trace_id: 'b'.repeat(32), span_id: '2'.repeat(16), parent_span_id: '', project: 'p4', action: 'reports', kind: 'tool', name: 'get_sewers', status: 'bogus', duration_ms: 10, recorded_ms: 1, metadata: {} }],
  }));
});

test('canary, release, fault and alert validators enforce bounds and reject sensitive alert text', () => {
  assert.equal(module.validateReleaseList([{ release_id: 'rel-1', role: 'writer', model: 'qwen2.5:7b', prompt_version: 'v1', prompt_suffix: '', status: 'stable', created_ms: 1 }]).length, 1);
  assert.equal(module.validateCanaryList([{ canary_id: 'cnr-1', release_id: 'rel-2', role: 'writer', percent: 10, min_samples: 5, window_seconds: 300, max_error_rate: 0.2, status: 'running', window_samples: 2, window_errors: 0, window_error_rate: 0 }]).length, 1);
  assert.throws(() => module.validateCanaryList([{ canary_id: 'cnr-1', release_id: 'rel-2', role: 'writer', percent: 99, min_samples: 5, window_seconds: 300, max_error_rate: 0.2, status: 'running' }]));
  assert.equal(module.validateFaults([{ tool_name: 'get_sewers', delay_ms: 2500, fail: false, expires_ms: 2000000000000 }]).length, 1);
  assert.throws(() => module.validateFaults([{ tool_name: 'get_sewers', delay_ms: 99999, fail: false, expires_ms: 1 }]));
  assert.equal(module.validateAlerts([{ alert_key: 'slow_tool:get_sewers:1', rule: 'slow_tool', subject: 'get_sewers', severity: 'warning', message: 'Slow tool', recorded_ms: 1 }]).length, 1);
  assert.throws(() => module.validateAlerts([{ alert_key: 'a', rule: 'slow_tool', subject: 'get_sewers', severity: 'warning', message: 'Contact 0912345678', recorded_ms: 1 }]));
  assert.throws(() => module.validateAlerts([{ alert_key: 'a', rule: 'slow_tool', subject: null, severity: 'warning', message: 'ok', recorded_ms: 1 }]));
});

test('project envelope validator enforces 15-digit safe integers, DENY-wins perms and 409 conflict message', () => {
  const ok = module.validateProjectEnvelope({ status: 'ok', data: { items: [] }, usage: { input_tokens: 10, output_tokens: 5 } });
  assert.equal(ok.status, 'ok');
  assert.throws(() => module.validateProjectEnvelope({ status: 'ok', data: {}, token: 'secret' }));
  assert.throws(() => module.validateProjectEnvelope({ status: 'ok', data: { n: Infinity } }));
  assert.throws(() => module.validateProjectEnvelope({ status: 'ok', data: { n: 1000000000000000 } }));
  assert.equal(module.hasAgenticPerm({ perms: ['gaa.search'], denied_perms: ['gaa.search'] }, { allOf: ['gaa.search'] }), false);
  assert.equal(module.hasAgenticPerm({ perms: ['gaa.search'] }, { anyOf: ['gaa.search', 'gaa.analytics'] }), true);
  assert.equal(module.hasAgenticPerm(null, { anyOf: ['gaa.ops'] }), false);
  assert.match(module.agenticErrorMessage({ response: { status: 409 } }), /409/);
});

test('cross-stack request payload builders match strict Java and Python P2-P10 contracts', () => {
  assert.deepEqual(module.buildP2AskPayload('Mực nước HS-03?', ['101', '102']), { question: 'Mực nước HS-03?', document_ids: ['101', '102'] });
  assert.throws(() => module.buildP2AskPayload('Mực nước?', []));

  assert.deepEqual(module.buildP3RunPayload('Kiểm tra ngập Hạc Thành'), { question: 'Kiểm tra ngập Hạc Thành' });
  assert.throws(() => module.buildP3RunPayload('a'.repeat(1001)));

  assert.deepEqual(module.buildP5ForgetPayload(3, 'length_unit'), { expected_epoch: 3, keys: ['length_unit'] });
  assert.deepEqual(module.buildP5ForgetPayload(4, '*'), { expected_epoch: 4, keys: ['area', 'report_cycle', 'length_unit', 'include_segment_count'] });
  assert.throws(() => module.buildP5ForgetPayload(null, 'length_unit'));

  assert.deepEqual(module.buildP6AuditPayload('prop-1'), { proposal_id: 'prop-1' });
  assert.throws(() => module.buildP6AuditPayload(''));

  assert.deepEqual(module.buildP7PricingPayload('qwen2.5:7b', 1000, 256), { model: 'qwen2.5:7b', input_tokens: 1000, output_tokens: 256 });
  assert.throws(() => module.buildP7PricingPayload('', 1, 1));

  const uid = '550e8400-e29b-41d4-a716-446655440000';
  assert.deepEqual(module.buildP8ReplayPayload(uid, 2), { event_id: uid, expected_version: 2 });
  assert.throws(() => module.buildP8ReplayPayload('not-a-uuid', 1));
  assert.throws(() => module.buildP8ReplayPayload(uid, 0));

  assert.deepEqual(module.buildP9DebatePayload('Hạc Thành', 200, 'single'), { ward: 'Hạc Thành', budget_million: 200, mode: 'single' });
  assert.deepEqual(module.buildP9ComparePayload('Hạc Thành', 200), { ward: 'Hạc Thành', budget_million: 200 });
  assert.deepEqual(module.buildP10MetricsPayload('job-123'), { operation: 'read', job_id: 'job-123' });
  assert.throws(() => module.buildP10MetricsPayload(''));
});
