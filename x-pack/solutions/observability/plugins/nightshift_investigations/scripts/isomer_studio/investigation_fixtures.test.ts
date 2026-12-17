/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import {
  EVIDENCE_CHART_TYPES,
  EVIDENCE_CHART_X_AXIS_TYPES,
  EVIDENCE_CHART_Y_AXIS_UNITS,
  HYPOTHESIS_STATUSES,
  INVESTIGATION_SEVERITIES,
  INVESTIGATION_SUBJECT_TYPES,
} from '@kbn/agentic-investigations-plugin/common';
import type {
  EvidenceChart,
  InvestigationEvidence,
} from '@kbn/agentic-investigations-plugin/common';
import { renderInvestigationSlackMessage } from '../../server/lib/notifications/investigation_slack_composition';
import { testIsomerRuntime } from '../../server/lib/notifications/notification_routing.mock';
import { toNotifiableInvestigation } from '../../server/lib/notifications/to_notifiable_investigation';
import { createInvestigationFixtures } from './investigation_fixtures';

const fixtures = createInvestigationFixtures(Date.parse('2026-12-15T02:00:00Z'));

const chartsOf = (evidence: InvestigationEvidence | undefined): EvidenceChart[] =>
  evidence?.chart ? [evidence.chart] : [];

const allCharts = fixtures.flatMap(({ investigation: { impact, hypotheses } }) => [
  ...chartsOf(impact?.evidence),
  ...(impact?.entities ?? []).flatMap(({ evidence }) => chartsOf(evidence)),
  ...(hypotheses?.hypotheses ?? []).flatMap(({ evidence = [] }) => evidence.flatMap(chartsOf)),
]);

const collect = <T>(values: Array<T | undefined>): Set<T | undefined> => new Set(values);

describe('investigation fixtures', () => {
  it.each(fixtures.map((fixture) => [fixture.id, fixture] as const))(
    '%s renders as a Slack message',
    (_id, { investigation, notification: { phase, automationName, reason, runTitle, url } }) => {
      const { blocks } = renderInvestigationSlackMessage({
        runtime: testIsomerRuntime,
        investigation: toNotifiableInvestigation(investigation, runTitle),
        url,
        automationName,
        phase,
        reason,
      });
      expect(blocks.length).toBeGreaterThan(0);
    }
  );

  // Together the fixtures must reach every value the flyout and the Slack message branch on.
  it.each([
    [
      'metadata status',
      ['open', 'closed'] as const,
      collect(fixtures.map(({ investigation }) => investigation.metadata.status)),
    ],
    [
      'severity, and none',
      [...INVESTIGATION_SEVERITIES, undefined],
      collect(fixtures.map(({ investigation }) => investigation.metadata.severity)),
    ],
    [
      'subject type',
      INVESTIGATION_SUBJECT_TYPES,
      collect(
        fixtures.flatMap(({ investigation }) => investigation.subjects.map(({ type }) => type))
      ),
    ],
    [
      'hypothesis status',
      HYPOTHESIS_STATUSES,
      collect(
        fixtures.flatMap(
          ({ investigation }) =>
            investigation.hypotheses?.hypotheses.map(({ status }) => status) ?? []
        )
      ),
    ],
    [
      'proposal status',
      [
        'pending',
        'executing',
        'succeeded',
        'failed',
        'expired',
        'aborted',
        'no_action',
        'superseded',
      ] as const,
      collect(
        fixtures.flatMap(({ investigation }) => investigation.proposals.map(({ status }) => status))
      ),
    ],
    [
      'notification phase',
      ['started', 'completed', 'failed', 'timed_out'] as const,
      collect(fixtures.map(({ notification }) => notification.phase)),
    ],
    ['chart type', EVIDENCE_CHART_TYPES, collect(allCharts.map(({ type }) => type))],
    [
      'chart x axis',
      EVIDENCE_CHART_X_AXIS_TYPES,
      collect(allCharts.map(({ x_axis: xAxis }) => xAxis.type)),
    ],
    [
      'chart unit',
      EVIDENCE_CHART_Y_AXIS_UNITS,
      collect(allCharts.map(({ y_axis: yAxis }) => yAxis.unit)),
    ],
    [
      'in progress',
      [true, false],
      collect(fixtures.map(({ investigation }) => investigation.in_progress)),
    ],
    [
      'title pending',
      [true, false],
      collect(fixtures.map(({ investigation }) => investigation.title_pending)),
    ],
  ] as const)('cover every %s', (_label, expected, actual) => {
    expect([...expected].filter((value) => !actual.has(value as never))).toEqual([]);
  });
});
