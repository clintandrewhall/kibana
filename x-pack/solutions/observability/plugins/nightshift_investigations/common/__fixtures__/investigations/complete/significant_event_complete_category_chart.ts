/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import {
  timeChart,
  categoryChart,
  evidence,
  chartEvidence,
  hypothesis,
  proposal,
  ASSIGNEES,
} from '../builders';
import type { FixtureClock, FixtureSpec } from '../types';

export const significantEventCompleteCategoryChart = ({
  timeSeries,
  annotation,
}: FixtureClock): FixtureSpec => ({
  id: 'significant-event-complete-category-chart',
  name: 'Significant event · complete · category chart, high-impact command',
  description:
    'Elasticsearch disk pressure. The hypothesis evidence is a bar chart by node, not over time, and the only proposed action is a high-impact command.',
  covers: [
    'Chart: category x axis in percent',
    'Impact: line chart in percent',
    'Proposed actions: one high-impact action with an Elasticsearch request',
    'Header: two assignees',
  ],
  title: 'ILM policy gap fills Elasticsearch data nodes past the high watermark',
  severity: 'critical',
  assignees: [ASSIGNEES.sre, ASSIGNEES.platform],
  startedMinutesAgo: 157,
  durationMinutes: 7,
  summary:
    'Three of five data nodes crossed the 90% disk high watermark. Elasticsearch stopped allocating shards to them and bulk writes started to fail with `es_rejected_execution_exception`.',
  verdict:
    'A lifecycle migration left 40 daily log indices without an ILM policy, so they never rolled to the warm tier or got deleted. They hold 38% of hot-tier disk.',
  subjects: [
    {
      type: 'significant_event',
      id: 'evt-003',
      summary: 'Elasticsearch cluster — disk watermark write throttling',
      trigger_type: 'automatic',
    },
  ],
  hypotheses: [
    hypothesis(
      'Indices without an ILM policy after the lifecycle migration',
      0.95,
      'confirmed',
      'All oversized indices were created before the migration and have no lifecycle policy.',
      evidence(
        'Three data nodes are above the 90% high watermark.',
        categoryChart({
          title: 'Disk used per data node',
          xLabel: 'Node',
          yLabel: 'Disk used',
          unit: 'percent',
          seriesName: 'Disk used',
          values: {
            'es-data-0': 93,
            'es-data-1': 91,
            'es-data-2': 92,
            'es-data-3': 71,
            'es-data-4': 68,
          },
        })
      ),
      evidence(
        'The largest hot-tier indices have no lifecycle policy:\n\n| Index | Size | ILM policy |\n| --- | --- | --- |\n| `logs-2026.08.01` | 412GB | none |\n| `logs-2026.08.02` | 405GB | none |\n| `logs-2026.08.03` | 398GB | none |'
      )
    ),
    hypothesis(
      'Ingest volume spike',
      0.03,
      'dismissed',
      'Ingest rate is within 5% of the weekly baseline.'
    ),
  ],
  proposals: [
    proposal(
      'Attach the logs-default policy to the orphaned indices',
      'high',
      'high',
      'Moves them to the warm tier and frees hot-tier disk in about an hour.',
      { code: 'PUT logs-2026.08.*/_settings\n{ "index.lifecycle.name": "logs-default" }' }
    ),
  ],
  impact: {
    summary:
      'About 7% of log ingest has been rejected for the last 40 minutes, so logs from all 12 services writing to this cluster are incomplete. Search on existing data is unaffected.',
    evidence: chartEvidence(
      timeChart({
        title: 'Rejected bulk requests',
        yLabel: 'Rejected share',
        unit: 'percent',
        series: [
          timeSeries('Rejected', 150, [0, 0, 0.1, 0, 2.4, 6.8, 7.1, 7.3, 6.9, 7.2, 7.0, 7.1]),
        ],
        annotations: [annotation(185, 'es-data-2 crosses 90%')],
      })
    ),
  },
  notification: { phase: 'completed', automationName: 'Prod critical alerts' },
});
