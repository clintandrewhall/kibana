/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import {  hypothesis } from '../builders';
import type { FixtureClock, FixtureSpec } from '../types';

export const significantEventClosedNoAction = (_clock: FixtureClock): FixtureSpec => ({
  id: 'significant-event-closed-no-action',
  name: 'Significant event · closed · nothing to do',
  description:
    'A dip that turned out to be planned maintenance. It was closed with no proposed actions and an impact that is a single sentence.',
  covers: [
    'Header: closed status, low severity',
    'Impact: summary only, no evidence or entities',
    'Hypotheses: one confirmed without evidence',
    'Proposed actions: none (empty state)',
  ],
  title: 'Cache hit-rate dip was a planned node replacement',
  status: 'closed',
  severity: 'low',
  startedMinutesAgo: 113,
  durationMinutes: 3,
  summary:
    'Redis cache hit rate dipped for about eight minutes. Throughput and error rates stayed flat.',
  verdict:
    'The dip matches a planned node drain. The hit rate recovered once the replacement node warmed up. No action is needed.',
  subjects: [
    {
      type: 'significant_event',
      id: 'evt-007',
      summary: 'Cache layer — brief hit-rate dip (dismissed)',
      trigger_type: 'automatic',
    },
  ],
  hypotheses: [
    hypothesis(
      'Planned node drain',
      0.9,
      'confirmed',
      'The maintenance calendar lists the drain at this time.'
    ),
  ],
  impact: {
    summary: 'No user-facing impact. Throughput, latency, and error rates stayed flat.',
  },
  notification: { phase: 'completed' },
});
