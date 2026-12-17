/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import {
  timeChart,
  evidence,
  chartEvidence,
  hypothesis,
  entity,
  proposal,
  viaAutomation,
  ASSIGNEES,
} from '../builders';
import type { FixtureClock, FixtureSpec } from '../types';

export const significantEventComplete = ({
  timeSeries,
  annotation,
}: FixtureClock): FixtureSpec => ({
  id: 'significant-event-complete',
  name: 'Significant event · complete · critical rollout regression',
  description:
    'The reference case: a finished investigation with every overview section filled in. The impact has a stacked bar chart and three affected services, each with its own chart.',
  covers: [
    'Header: critical severity, open status, one assignee',
    'Subject: significant event started by an automation (Trigger (automated))',
    'Impact: stacked bar chart with a point annotation',
    'Impact: entities with per-service chart evidence',
    'Hypotheses: 1 confirmed with 2 chart evidences, 2 dismissed',
    'Proposed actions: 2 pending, one with a command',
    'Slack: completed message with an automation name',
  ],
  title: 'api-gateway v2.8.1 auth middleware blocks the event loop',
  severity: 'critical',
  assignees: [ASSIGNEES.sre],
  startedMinutesAgo: 46,
  durationMinutes: 6,
  summary:
    'P95 latency on web-frontend rose from about 120ms to 890ms within ten minutes of the api-gateway v2.8.1 rollout. Every slow request passes through the new auth middleware, which does a synchronous session lookup against Postgres.',
  verdict:
    'The api-gateway v2.8.1 auth middleware runs a blocking database query on every request. Under normal browse load the Node.js event loop saturates, and latency spreads to every route that api-gateway fronts, including web-frontend login and browse.',
  subjects: [
    {
      type: 'significant_event',
      id: 'evt-001',
      summary: 'Web frontend — login and browse latency',
      trigger_type: 'automatic',
      via: viaAutomation('Prod critical alerts'),
    },
  ],
  hypotheses: [
    hypothesis(
      'Synchronous session lookup in the v2.8.1 auth middleware',
      0.93,
      'confirmed',
      'Latency starts with the rollout, and only routes behind the auth middleware slow down.',
      evidence(
        'P95 latency on web-frontend crosses **800ms** within ten minutes of the deploy.',
        timeChart({
          title: 'web-frontend P95 latency',
          yLabel: 'P95 latency',
          unit: 'ms',
          series: [
            timeSeries(
              'P95 latency',
              40,
              [118, 121, 119, 124, 122, 410, 760, 870, 890, 885, 892, 888]
            ),
          ],
          annotations: [annotation(70, 'api-gateway v2.8.1 rollout')],
        })
      ),
      evidence(
        'api-gateway logs show event loop lag warnings from `authMiddleware` from the rollout onwards.',
        timeChart({
          title: 'Event loop lag warnings on api-gateway',
          type: 'bar',
          yLabel: 'Warnings per 5 minutes',
          unit: 'number',
          series: [timeSeries('Warnings', 40, [0, 0, 0, 0, 0, 140, 310, 355, 362, 348, 371, 360])],
        })
      )
    ),
    hypothesis(
      'CDN cache miss storm after asset purge',
      0.03,
      'dismissed',
      'Static asset latency stayed flat. Only API routes slowed down.'
    ),
    hypothesis(
      'Postgres connection pool exhaustion',
      0.04,
      'dismissed',
      'Pool utilisation peaked at 60%. Blocked queries wait on the event loop, not on connections.'
    ),
  ],
  proposals: [
    proposal(
      'Roll back api-gateway to v2.8.0',
      'high',
      'low',
      'Restores the asynchronous session cache and removes the blocking lookup from the request path.',
      { code: 'kubectl rollout undo deployment/api-gateway -n edge' }
    ),
    proposal(
      'Move the session lookup behind the existing Redis cache',
      'medium',
      'low',
      'Keeps the new auth checks without a database round trip on each request.'
    ),
  ],
  impact: {
    summary:
      'Signed-in users saw login and page loads slow from about 0.1s to 0.9s for the 35 minutes since the rollout. About 18% of login attempts timed out, across all regions.',
    evidence: chartEvidence(
      timeChart({
        title: 'Login attempts by outcome',
        type: 'bar',
        yLabel: 'Attempts per 5 minutes',
        unit: 'number',
        stacked: true,
        series: [
          timeSeries(
            'Succeeded',
            40,
            [4210, 4180, 4250, 4190, 4230, 3620, 3450, 3480, 3440, 3470, 3460, 3450]
          ),
          timeSeries('Timed out', 40, [8, 11, 9, 7, 10, 610, 760, 770, 780, 765, 772, 768]),
        ],
        annotations: [annotation(70, 'api-gateway v2.8.1 rollout')],
      })
    ),
    entities: [
      entity(
        'web-frontend',
        'service',
        chartEvidence(
          timeChart({
            title: 'web-frontend · P95 latency',
            yLabel: 'P95 latency',
            unit: 'ms',
            series: [
              timeSeries('P95', 40, [120, 118, 125, 121, 122, 430, 770, 860, 890, 880, 886]),
            ],
          })
        )
      ),
      entity(
        'api-gateway',
        'service',
        chartEvidence(
          timeChart({
            title: 'api-gateway · P95 latency',
            yLabel: 'P95 latency',
            unit: 'ms',
            series: [timeSeries('P95', 40, [40, 42, 41, 39, 44, 380, 690, 740, 760, 755, 758])],
          })
        )
      ),
      entity('auth-service', 'service'),
    ],
  },
  notification: { phase: 'completed', automationName: 'Prod critical alerts' },
});
