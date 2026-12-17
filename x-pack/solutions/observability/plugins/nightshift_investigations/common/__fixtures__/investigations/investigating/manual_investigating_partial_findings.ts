/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { timeChart,  chartEvidence, hypothesis, proposal } from '../builders';
import type { FixtureClock, FixtureSpec } from '../types';

export const manualInvestigatingPartialFindings = ({ timeSeries }: FixtureClock): FixtureSpec => ({
  id: 'manual-investigating-partial-findings',
  name: 'Manual question · investigating · impact recorded, action proposed',
  description:
    'Still running, but the agent has recorded the impact and proposed an action. That ends the loading state, so the flyout shows the findings while the typing dots continue.',
  covers: [
    'Overview: findings shown while in progress (impact ends the loading state)',
    'Impact: single-series line chart in ms, no annotations',
    'Hypotheses: tree stops at the hypotheses while running (no conclusion)',
    'Proposed actions: 1 pending while the run continues',
  ],
  title: 'Checkout latency rising on the EU cluster',
  severity: 'medium',
  inProgress: true,
  startedMinutesAgo: 12,
  summary:
    'Checkout P95 latency on the EU cluster has risen steadily for an hour. The US cluster is unaffected.',
  subjects: [
    {
      type: 'manual',
      id: 'manual-eu-checkout-latency',
      summary:
        'Checkout on the EU cluster has felt sluggish since this morning, and support has had a handful of tickets about slow payment confirmation pages, mostly from customers in Germany and the Netherlands. Can you check whether something changed in the EU deployment, and whether it is getting worse?',
      trigger_type: 'manual',
    },
  ],
  hypotheses: [
    hypothesis(
      'EU payment provider endpoint degraded',
      0.55,
      'investigating',
      'Outbound calls to the EU provider are slower than to the US one.'
    ),
    hypothesis(
      'EU node pool under-provisioned after autoscaler change',
      0.25,
      'investigating',
      'CPU on the EU pool is at 85%.'
    ),
  ],
  proposals: [
    proposal(
      'Scale the EU checkout node pool to 6 nodes',
      'low',
      'medium',
      'Rules out CPU pressure while the provider is checked.'
    ),
  ],
  impact: {
    summary:
      'EU shoppers wait about 1.8s longer to confirm a payment than an hour ago. No errors so far.',
    evidence: chartEvidence(
      timeChart({
        title: 'EU checkout P95 latency',
        yLabel: 'P95 latency',
        unit: 'ms',
        series: [
          timeSeries(
            'P95 latency',
            0,
            [620, 640, 700, 810, 980, 1150, 1390, 1600, 1840, 2050, 2240, 2410]
          ),
        ],
      })
    ),
  },
  notification: { phase: 'started' },
});
