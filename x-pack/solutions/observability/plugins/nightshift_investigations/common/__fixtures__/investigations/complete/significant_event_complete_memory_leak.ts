/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { timeChart, evidence, chartEvidence, hypothesis, proposal, GIB } from '../builders';
import type { FixtureClock, FixtureSpec } from '../types';

export const significantEventCompleteMemoryLeak = ({
  timeSeries,
  annotation,
}: FixtureClock): FixtureSpec => ({
  id: 'significant-event-complete-memory-leak',
  name: 'Significant event · complete · multi-paragraph summary, action executing',
  description:
    'A memory leak found from heap growth. The summary has several paragraphs, so the flyout shows "Show more". One proposed action is already executing.',
  covers: [
    'What happened: multi-paragraph summary ("Show more")',
    'Chart: line chart in bytes with two point annotations',
    'Hypothesis evidence: a Markdown table without a chart',
    'Impact: bar chart without annotations',
    'Proposed actions: 1 executing, 1 pending',
    'Header: no assignees',
  ],
  title: 'Transaction batching leaks references and OOM-kills payment-service',
  severity: 'critical',
  startedMinutesAgo: 104,
  durationMinutes: 9,
  summary:
    'payment-service pods restart about every 45 minutes after OOM kills. Heap grows linearly from about 512MB to 2GB between restarts.\n\nGrowth started when the transaction batching flag was enabled, and each restart drops the payments in flight on that pod.',
  verdict:
    'The transaction batching feature keeps committed transactions in an unbounded array. Heap grows with payment volume until the kernel OOM-kills the pod, which interrupts in-flight payments on each restart.',
  subjects: [
    {
      type: 'significant_event',
      id: 'evt-002',
      summary: 'Payment service — memory growth and OOM restarts',
      trigger_type: 'automatic',
    },
  ],
  hypotheses: [
    hypothesis(
      'Unbounded batch buffer retains committed transactions',
      0.9,
      'confirmed',
      'Heap growth rate matches payment throughput, and a heap dump shows millions of retained Transaction objects.',
      evidence(
        'Heap used climbs linearly between restarts and drops back to about 512MB after each OOM kill.',
        timeChart({
          title: 'payment-service heap used',
          yLabel: 'Heap used',
          unit: 'bytes',
          series: [
            timeSeries(
              'Heap used',
              95,
              [0.55, 0.9, 1.3, 1.7, 2.0, 0.52, 0.88, 1.25, 1.65, 1.98, 0.54, 0.9].map((gib) =>
                Math.round(gib * GIB)
              ),
              15
            ),
          ],
          annotations: [annotation(185, 'OOM kill'), annotation(110, 'OOM kill')],
        })
      ),
      evidence(
        'The heap dump from the last OOM kill is dominated by retained transactions:\n\n| Class | Instances | Retained |\n| --- | --- | --- |\n| `Transaction` | 2.1M | 1.4GB |\n| `BatchEntry` | 2.1M | 310MB |\n| `byte[]` | 0.9M | 120MB |'
      )
    ),
    hypothesis(
      'Container memory limit lowered in the last Helm release',
      0.05,
      'dismissed',
      'The limit has been 2Gi for three months.'
    ),
  ],
  proposals: [
    proposal(
      'Disable the transaction batching flag',
      'high',
      'medium',
      'Stops the leak at once. Pods recover after one restart.',
      { status: 'executing' }
    ),
    proposal(
      'Clear the batch buffer after each commit',
      'medium',
      'low',
      'Fixes the root cause so the flag can be enabled again.'
    ),
  ],
  impact: {
    summary:
      'Each payment-service OOM restart drops the payments in flight on that pod. Over the last three hours about 1.2% of payment attempts failed, in short bursts roughly every 45 minutes.',
    evidence: chartEvidence(
      timeChart({
        title: 'Failed payment attempts',
        type: 'bar',
        yLabel: 'Failures per 15 minutes',
        unit: 'number',
        series: [timeSeries('Failed payments', 95, [3, 4, 2, 5, 6, 212, 3, 4, 5, 6, 198, 4], 15)],
      })
    ),
  },
  notification: { phase: 'completed', automationName: 'Prod critical alerts' },
});
