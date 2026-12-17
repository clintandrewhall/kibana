/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { timeChart, evidence, chartEvidence, hypothesis, proposal, ASSIGNEES } from '../builders';
import type { FixtureClock, FixtureSpec } from '../types';

export const significantEventCompleteOpenHypothesis = ({
  timeSeries,
  annotation,
}: FixtureClock): FixtureSpec => ({
  id: 'significant-event-complete-open-hypothesis',
  name: 'Significant event · complete · one hypothesis left open, one action applied',
  description:
    'Kafka consumer lag. The root cause is confirmed but one hypothesis is still open when the run ends, so the flyout marks it unresolved. One of two actions has been applied.',
  covers: [
    'Hypotheses: confirmed, dismissed, and investigating (reads as unresolved once finished)',
    'Chart: range annotation (an outage window)',
    'Proposed actions: 1 succeeded, 1 pending ("1 of 2 actions closed")',
    'Slack: only the pending action is listed',
  ],
  title: 'order-processors stuck in deserialisation retries after schema registry blip',
  severity: 'high',
  assignees: [ASSIGNEES.platform],
  startedMinutesAgo: 38,
  durationMinutes: 8,
  summary:
    'Consumer lag for order-processors grew to about 2.4M messages on partitions 0-7. Throughput fell from about 15k/s to 3k/s after a two-minute schema registry outage.',
  verdict:
    'Consumers cached the registry failure and retry each message with exponential backoff. Throughput never recovers without a consumer restart.',
  subjects: [
    {
      type: 'significant_event',
      id: 'evt-006',
      summary: 'Order processing — Kafka consumer lag growth',
      trigger_type: 'automatic',
    },
  ],
  hypotheses: [
    hypothesis(
      'Consumers cache the schema registry failure',
      0.86,
      'confirmed',
      'Retry warnings start with the outage and continue after the registry recovered.',
      evidence(
        'Lag grows on all partitions after the outage and keeps growing after the registry recovered.',
        timeChart({
          title: 'order-processors consumer lag',
          yLabel: 'Messages behind',
          unit: 'number',
          series: [
            timeSeries(
              'Lag',
              30,
              [1200, 1500, 1100, 180000, 520000, 910000, 1300000, 1700000, 2050000, 2400000]
            ),
          ],
          annotations: [annotation(62, 'Schema registry outage', 60)],
        })
      )
    ),
    hypothesis(
      'Broker partition leader imbalance',
      0.05,
      'dismissed',
      'Leaders are balanced across brokers.'
    ),
    hypothesis(
      'Downstream order DB slowness',
      0.1,
      'investigating',
      'DB latency rose slightly but may be a side effect.'
    ),
  ],
  proposals: [
    proposal(
      'Restart the order-processors consumer group',
      'medium',
      'medium',
      'Clears the cached failure and restores throughput.',
      { status: 'succeeded' }
    ),
    proposal(
      'Invalidate the schema cache when the registry recovers',
      'medium',
      'low',
      'Stops the next registry blip from stalling consumers.'
    ),
  ],
  impact: {
    summary:
      'order-processing confirms orders about 25 minutes late and the delay is still growing. No orders have been lost: they are all waiting in Kafka.',
    evidence: chartEvidence(
      timeChart({
        title: 'Orders processed per second',
        yLabel: 'Orders per second',
        unit: 'number',
        series: [
          timeSeries(
            'Throughput',
            30,
            [15100, 14900, 15200, 3100, 2900, 3000, 3200, 2950, 3050, 3000]
          ),
        ],
        annotations: [annotation(62, 'Schema registry outage', 60)],
      })
    ),
  },
  notification: { phase: 'completed' },
});
