/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { hypothesis } from '../builders';
import type { FixtureClock, FixtureSpec } from '../types';

export const alertInvestigatingFindingsPending = ({
  alertSnapshot,
}: FixtureClock): FixtureSpec => ({
  id: 'alert-investigating-findings-pending',
  name: 'Alert · investigating · summary written, findings pending',
  description:
    'The agent has written what happened and is testing two hypotheses, but has no impact or conclusion yet. The title is still pending, so the flyout uses the alert rule name.',
  covers: [
    'Header: title pending, falls back to the alert rule name',
    'Overview: "more coming" loading section under the summary',
    'Hypotheses: tree card with typing dots (all investigating)',
    'Proposed actions: hidden while findings are pending',
  ],
  title: 'inventory-db connection errors',
  titlePending: true,
  severity: 'high',
  inProgress: true,
  startedMinutesAgo: 6,
  summary:
    'inventory-api started returning 503s four minutes ago. Its logs show `too many connections` errors from inventory-db.',
  subjects: [
    {
      type: 'alert',
      id: 'alert-inventory-db-errors',
      summary: 'inventory-db connection errors above 50/min',
      trigger_type: 'automatic',
      snapshot: alertSnapshot(
        'alert-inventory-db-errors',
        'inventory-db connection errors above 50/min',
        'inventory-db reported 312 connection errors in the last minute, above the threshold of 50.',
        7
      ),
    },
  ],
  hypotheses: [
    hypothesis(
      'A connection leak in the inventory-api release from this morning',
      0.45,
      'investigating',
      'Connection count started climbing after the release.'
    ),
    hypothesis(
      'max_connections lowered by the database maintenance window',
      0.3,
      'investigating',
      'A parameter group change was applied last night.'
    ),
  ],
  notification: { phase: 'started' },
});
