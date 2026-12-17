/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { evidence, hypothesis, proposal, ASSIGNEES } from '../builders';
import type { FixtureClock, FixtureSpec } from '../types';

export const significantEventCompleteActionsDecided = (_clock: FixtureClock): FixtureSpec => ({
  id: 'significant-event-complete-actions-decided',
  name: 'Significant event · complete · every action decided',
  description:
    'A certificate renewal failure found before it caused an outage. Every proposed action has been decided, one way or another, so none needs review and Slack lists no actions.',
  covers: [
    'Severity: low',
    'Proposed actions: succeeded, failed, no_action, expired, aborted, superseded (none pending)',
    'Hypothesis evidence: fenced code block, no chart',
    'Impact: text evidence with inline code, no chart',
  ],
  title: 'cert-manager lost DNS01 permissions after RBAC tightening',
  severity: 'low',
  assignees: [ASSIGNEES.platform],
  startedMinutesAgo: 1305,
  durationMinutes: 5,
  summary:
    'The internal wildcard certificate was 48 hours from expiry. Manual renewal has already restored coverage.',
  verdict:
    'An RBAC change removed cert-manager access to the DNS01 solver secret, so automated renewal failed without an alert.',
  subjects: [
    {
      type: 'significant_event',
      id: 'evt-005',
      summary: 'Ingress controller — TLS certificate near expiry',
      trigger_type: 'automatic',
    },
  ],
  hypotheses: [
    hypothesis(
      'RBAC change removed solver secret access',
      0.85,
      'confirmed',
      'cert-manager logs show forbidden errors since the RBAC change.',
      evidence(
        'cert-manager has failed every renewal attempt since the RBAC change with:\n\n```\nsecrets "dns01-solver" is forbidden: User "system:serviceaccount:cert-manager:cert-manager" cannot get resource "secrets"\n```'
      )
    ),
  ],
  proposals: [
    proposal(
      'Restore the cert-manager Role binding',
      'high',
      'medium',
      'Prevents the next renewal from failing.',
      { status: 'succeeded' }
    ),
    proposal(
      'Rotate the DNS01 solver credentials',
      'medium',
      'medium',
      'Rules out that the secret itself was changed.',
      { status: 'failed' }
    ),
    proposal(
      'Renew the wildcard certificate now',
      'high',
      'low',
      'Already renewed by hand, so nothing to do.',
      { status: 'no_action' }
    ),
    proposal(
      'Alert on renewal failures',
      'medium',
      'low',
      'Catches silent failures before expiry.',
      { status: 'expired' }
    ),
    proposal(
      'Pause cert-manager until the RBAC review',
      'low',
      'high',
      'Stops repeated forbidden errors in the audit log.',
      { status: 'aborted' }
    ),
    proposal(
      'Alert on renewal failures (draft)',
      'low',
      'low',
      'Replaced by the revised alert above.',
      { status: 'superseded' }
    ),
  ],
  impact: {
    summary:
      'No user-facing impact yet. Without the manual renewal, every internal HTTPS endpoint behind the ingress controller would have failed TLS in 48 hours.',
    evidence: evidence(
      'The `*.internal` wildcard certificate served by the ingress was 48 hours from expiry before the manual renewal. The last automated renewal succeeded 58 days ago.'
    ),
  },
  notification: { phase: 'completed' },
});
