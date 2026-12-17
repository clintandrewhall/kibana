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

export const significantEventCompleteLimits = ({
  timeSeries,
  annotation,
}: FixtureClock): FixtureSpec => ({
  id: 'significant-event-complete-limits',
  name: 'Significant event · complete · every list and length at its limit',
  description:
    'A stress case: a title too long for a Slack header, an impact summary over 500 characters, 8 affected entities of every type, a 5-series chart with 5 annotations, 7 hypotheses and 5 open actions. Use it to check truncation, "Show more" and "+N more".',
  covers: [
    'Header: title longer than 200 characters (Slack clamps it)',
    'Impact: summary over 500 characters ("Show more")',
    'Impact: 8 entities of type service, host, user and other ("Show more (3)", Slack "+3 more")',
    'Chart: 5 series (legend), 5 annotations, unit seconds',
    'Hypotheses: 7, 4 confirmed (tree "+N more"; Slack shows 3)',
    'Proposed actions: 5 open, high/medium/low confidence, critical impact (tree folds after 3)',
    'Conclusion: a Markdown list',
    'Slack: the impact lead repeats the summary lead, so it moves into the details',
  ],
  title:
    'Stale JWKS cache in api-gateway rejects valid tokens after the identity provider rotated its signing keys, failing logins for web-frontend, mobile-bff and partner-api across every region until each pod restarts and refetches the key set',
  severity: 'high',
  assignees: [ASSIGNEES.sre, ASSIGNEES.platform, ASSIGNEES.payments],
  startedMinutesAgo: 75,
  durationMinutes: 5,
  summary:
    '401 responses on api-gateway auth routes doubled during the identity provider key rotation. web-frontend, mobile-bff and partner-api login failures rose at the same time.',
  verdict:
    '- api-gateway caches the IdP JWKS for 24 hours and does not refresh it on an unknown key ID.\n- Tokens signed with the new key fail until each pod restarts.\n- Pods that restarted after the rotation accept them.',
  subjects: [
    {
      type: 'significant_event',
      id: 'evt-009',
      summary: 'Auth API — elevated 401 rate',
      trigger_type: 'automatic',
      via: viaAutomation('Auth platform watch'),
    },
  ],
  hypotheses: [
    hypothesis(
      'JWKS cache does not refresh on unknown kid',
      0.88,
      'confirmed',
      'All rejected tokens carry the new key ID, and pods restarted after the rotation accept them.',
      evidence(
        '401 share on api-gateway doubles during the rotation window. Every rejected token carries the new `kid`.',
        timeChart({
          title: '401 share on api-gateway',
          yLabel: '401 share',
          unit: 'percent',
          series: [timeSeries('401 share', 70, [4.1, 3.9, 4.2, 4.0, 8.6, 9.1, 8.8, 9.0, 8.7, 8.9])],
          annotations: [annotation(95, 'IdP key rotation')],
        })
      )
    ),
    hypothesis(
      'Key rotation was announced without overlap',
      0.7,
      'confirmed',
      'The IdP retired the old key immediately instead of keeping it for 24 hours.'
    ),
    hypothesis(
      'mobile-bff pins the old key in its own cache',
      0.66,
      'confirmed',
      'mobile-bff logs `kid not found` from the rotation onwards.'
    ),
    hypothesis(
      'partner-api validates against a mirrored JWKS',
      0.6,
      'confirmed',
      'The mirror updates every 12 hours.'
    ),
    hypothesis(
      'Token refresh storm overloads the IdP',
      0.2,
      'investigating',
      'IdP latency rose, but may be a result rather than a cause.'
    ),
    hypothesis(
      'Clock skew between pods and the IdP',
      0.04,
      'dismissed',
      'NTP offset is under 50ms on all nodes.'
    ),
    hypothesis(
      'Expired client secrets',
      0.02,
      'dismissed',
      'Client secrets were rotated three weeks ago and are valid.'
    ),
  ],
  proposals: [
    proposal(
      'Restart api-gateway pods',
      'high',
      'critical',
      'Forces a JWKS refresh and clears the 401 spike.',
      { code: 'kubectl rollout restart deployment/api-gateway -n edge' }
    ),
    proposal(
      'Refresh JWKS on unknown kid',
      'medium',
      'low',
      'Prevents the same failure on the next rotation.'
    ),
    proposal(
      'Ask the IdP team to keep retired keys for 24 hours',
      'medium',
      'low',
      'Gives every cache a full refresh cycle.'
    ),
    proposal(
      'Shorten the partner-api JWKS mirror interval to 5 minutes',
      'low',
      'medium',
      'Limits how long the mirror lags behind a rotation.'
    ),
    proposal(
      'Alert on a rise in kid-not-found errors',
      'low',
      'low',
      'Catches the next rotation problem within minutes.'
    ),
  ],
  impact: {
    summary:
      '401 responses on api-gateway auth routes doubled during the identity provider key rotation. About one in five logins has failed since the key rotation 30 minutes ago, on web-frontend, mobile-bff and partner-api alike, in every region. Users who were already signed in are unaffected until their token is refreshed, which happens every 15 minutes for web sessions and every hour for mobile sessions, so the share of affected users keeps growing. Partner integrations that sign in once per batch run fail the whole run and retry on their own schedule, which for some partners is daily.',
    evidence: chartEvidence(
      timeChart({
        title: 'Token validation time by client',
        yLabel: 'P95 validation time',
        unit: 's',
        series: [
          timeSeries('web-frontend', 70, [0.02, 0.02, 0.03, 0.02, 1.4, 1.6, 1.5, 1.6, 1.5, 1.4]),
          timeSeries('mobile-bff', 70, [0.03, 0.02, 0.02, 0.03, 1.1, 1.3, 1.2, 1.4, 1.3, 1.2]),
          timeSeries('partner-api', 70, [0.04, 0.05, 0.04, 0.04, 0.9, 2.1, 2.3, 2.2, 2.4, 2.2]),
          timeSeries('admin-console', 70, [0.02, 0.02, 0.02, 0.02, 0.6, 0.8, 0.7, 0.7, 0.8, 0.7]),
          timeSeries('internal-tools', 70, [0.01, 0.01, 0.02, 0.01, 0.3, 0.4, 0.4, 0.3, 0.4, 0.4]),
        ],
        annotations: [
          annotation(95, 'IdP key rotation'),
          annotation(90, 'First kid-not-found error'),
          annotation(85, 'api-gateway pod 3 restarted'),
          annotation(80, 'Alert fired'),
          annotation(78, 'Investigation started', 75),
        ],
      })
    ),
    entities: [
      entity('web-frontend', 'service'),
      entity('mobile-bff', 'service'),
      entity('partner-api', 'service'),
      entity('api-gateway', 'service'),
      entity('gke-edge-pool-7f2c', 'host'),
      entity('svc-partner-acme', 'user'),
      entity('identity-provider', 'external'),
      entity('admin-console', 'service'),
    ],
  },
  notification: { phase: 'completed', automationName: 'Auth platform watch' },
});
