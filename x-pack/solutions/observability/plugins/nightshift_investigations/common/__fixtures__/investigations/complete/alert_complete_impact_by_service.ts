/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import {
  timeChart,
  evidence,
  hypothesis,
  entity,
  proposal,
  viaAutomation,
  ASSIGNEES,
} from '../builders';
import type { FixtureClock, FixtureSpec } from '../types';

export const alertCompleteImpactByService = ({
  timeSeries,
  alertSnapshot,
}: FixtureClock): FixtureSpec => ({
  id: 'alert-complete-impact-by-service',
  name: 'Alerts · complete · impact by service, no overall chart',
  description:
    'Two classic alerts started by the same automation, grouped into one subject row. The impact has no overall evidence: each affected service carries its own, one as a chart and one as a table.',
  covers: [
    'Subjects: 2 classic alerts grouped as "2 alerts" with a shared automation',
    'Impact: entities only, with chart evidence on one and table evidence on the other',
    'Hypotheses: a single confirmed hypothesis',
    'Proposed actions: 1 pending, medium confidence',
    'Slack: per-service charts with no overall impact chart',
  ],
  title: 'Checkout error rate alert traced to payment-service restarts',
  severity: 'high',
  assignees: [ASSIGNEES.payments],
  startedMinutesAgo: 104,
  durationMinutes: 4,
  summary:
    'The checkout error rate alert fired three times in two hours. Every spike lines up with a payment-service pod restart.',
  verdict:
    'The alert is a downstream symptom of the payment-service memory leak. Checkout itself is healthy between restarts.',
  subjects: [
    {
      type: 'alert',
      id: 'alert-checkout-error-rate',
      summary: 'Checkout error rate above 5% for 10 minutes',
      trigger_type: 'automatic',
      via: viaAutomation('Checkout alerts'),
      snapshot: alertSnapshot(
        'alert-checkout-error-rate',
        'Checkout error rate above 5%',
        'Checkout error rate is 8.1%, above the threshold of 5% for the last 10 minutes.',
        104
      ),
    },
    {
      type: 'alert',
      id: 'alert-payment-latency',
      summary: 'Payment API latency above 2s',
      trigger_type: 'automatic',
      via: viaAutomation('Checkout alerts'),
      snapshot: alertSnapshot(
        'alert-payment-latency',
        'Payment API latency above 2s',
        'Payment API P95 latency is 3.4s, above the threshold of 2s.',
        102
      ),
    },
  ],
  hypotheses: [
    hypothesis(
      'payment-service restarts cause checkout failures',
      0.84,
      'confirmed',
      'Error spikes and pod restarts share the same timestamps.',
      evidence(
        'payment-service pods were `OOMKilled` at each checkout error spike.',
        timeChart({
          title: 'payment-service pod restarts',
          type: 'bar',
          yLabel: 'Restarts per 10 minutes',
          unit: 'number',
          series: [timeSeries('Restarts', 100, [0, 3, 0, 0, 0, 3, 0, 0, 3, 0, 0, 0], 10)],
        })
      )
    ),
  ],
  proposals: [
    proposal(
      'Group this alert with the payment-service investigation',
      'medium',
      'low',
      'Avoids duplicate pages for one root cause.'
    ),
  ],
  impact: {
    summary:
      'Checkout fails for about 8% of shoppers for roughly ten minutes after each payment-service restart, three times in the last two hours. Checkout is healthy in between.',
    entities: [
      entity(
        'web-frontend',
        'service',
        evidence(
          'Shoppers get a payment error on the last step; their carts are kept, so most retry.',
          timeChart({
            title: 'Checkout error rate',
            yLabel: 'Error rate',
            unit: 'percent',
            series: [
              timeSeries(
                'Error rate',
                100,
                [0.4, 8.1, 3.2, 0.5, 0.4, 7.9, 2.9, 0.4, 8.3, 3.0, 0.5, 0.4],
                10
              ),
            ],
          })
        )
      ),
      entity(
        'payment-service',
        'service',
        evidence(
          'Payment calls from checkout fail while each pod restarts:\n\n| Restart | Failed calls | Duration |\n| --- | --- | --- |\n| 1 | 212 | 9 min |\n| 2 | 198 | 11 min |\n| 3 | 205 | 10 min |'
        )
      ),
    ],
  },
  notification: { phase: 'completed', automationName: 'Checkout alerts' },
});
