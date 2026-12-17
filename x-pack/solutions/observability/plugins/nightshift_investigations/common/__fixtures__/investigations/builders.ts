/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type {
  EvidenceChart,
  EvidenceChartAnnotation,
  EvidenceChartSeries,
  Hypothesis,
  InvestigationEvidence,
  InvestigationImpactEntityResponse,
  InvestigationSubjectResponse,
} from '@kbn/agentic-investigations-plugin/common';
import { NIGHTSHIFT_AUTOMATION_LOCATOR_ID } from '@kbn/deeplinks-observability';
import type { ProposalConfidence, ProposalImpact, ProposalStatus } from '@kbn/proposals-common';
import type { FixtureClock, ProposalSpec } from './types';

export const GIB = 1024 ** 3;

/** User profile uids, as `metadata.assignees` stores them. */
export const ASSIGNEES = {
  sre: 'u_fixture_sre_on_call',
  payments: 'u_fixture_payments_lead',
  platform: 'u_fixture_platform_eng',
} as const;

/** The builders whose timestamps count back from `now`. */
export const createFixtureClock = (now: number): FixtureClock => {
  const iso = (minutesAgo: number): string =>
    new Date(now - minutesAgo * 60_000).toISOString().replace(/\.\d{3}Z$/, 'Z');

  return {
    iso,
    timeSeries: (name, endMinutesAgo, values, stepMinutes = 5) => ({
      name,
      points: values.map((y, index) => ({
        x: iso(endMinutesAgo + (values.length - 1 - index) * stepMinutes),
        y,
      })),
    }),
    annotation: (minutesAgo, label, endMinutesAgo) => ({
      x: iso(minutesAgo),
      ...(endMinutesAgo !== undefined && { x_end: iso(endMinutesAgo) }),
      label,
    }),
    alertSnapshot: (id, ruleName, reason, startMinutesAgo, source) => ({
      id,
      rule_id: `fixture-rule-${id}`,
      rule_name: ruleName,
      rule_type_id: 'observability.rules.custom_threshold',
      rule_category: 'Custom threshold',
      reason,
      status: 'active',
      start: iso(startMinutesAgo),
      timestamp: iso(startMinutesAgo),
      url: `/app/observability/alerts/${id}`,
      ...(source && { source }),
    }),
  };
};

export const timeChart = ({
  title,
  type = 'line',
  yLabel,
  unit,
  stacked,
  series,
  annotations,
}: {
  title: string;
  type?: EvidenceChart['type'];
  yLabel: string;
  unit?: EvidenceChart['y_axis']['unit'];
  stacked?: boolean;
  series: EvidenceChartSeries[];
  annotations?: EvidenceChartAnnotation[];
}): EvidenceChart => ({
  type,
  title,
  x_axis: { type: 'time' },
  y_axis: { label: yLabel, ...(unit && { unit }) },
  ...(stacked && { stacked }),
  series,
  ...(annotations && { annotations }),
});

export const categoryChart = ({
  title,
  xLabel,
  yLabel,
  unit,
  seriesName,
  values,
}: {
  title: string;
  xLabel: string;
  yLabel: string;
  unit?: EvidenceChart['y_axis']['unit'];
  seriesName: string;
  values: Record<string, number>;
}): EvidenceChart => ({
  type: 'bar',
  title,
  x_axis: { type: 'category', label: xLabel },
  y_axis: { label: yLabel, ...(unit && { unit }) },
  series: [{ name: seriesName, points: Object.entries(values).map(([x, y]) => ({ x, y })) }],
});

export const evidence = (description: string, chart?: EvidenceChart): InvestigationEvidence => ({
  description,
  ...(chart && { chart }),
});

/** Chart-only evidence, for when the surrounding text already says what the chart shows. */
export const chartEvidence = (chart: EvidenceChart): InvestigationEvidence => ({ chart });

export const hypothesis = (
  candidate: string,
  confidence: number,
  status: Hypothesis['status'],
  reason: string,
  ...evidences: InvestigationEvidence[]
): Hypothesis => ({
  candidate,
  confidence,
  status,
  reason,
  ...(evidences.length > 0 && { evidence: evidences }),
});

/** An impacted entity. The agent's `set_impact` tool defaults the id to the name. */
export const entity = (
  name: string,
  type: string,
  entityEvidence?: InvestigationEvidence
): InvestigationImpactEntityResponse => ({
  id: name,
  name,
  type,
  stream_name: `logs.${name}`,
  feature_id: name,
  ...(entityEvidence && { evidence: entityEvidence }),
});

/** A proposed action. Its comment is the description, then the command in a fenced block. */
export const proposal = (
  title: string,
  confidence: ProposalConfidence,
  impact: ProposalImpact,
  description: string,
  { code, status }: { code?: string; status?: ProposalStatus } = {}
): ProposalSpec => ({
  title,
  confidence,
  impact,
  status,
  comment: code ? `${description}\n\n\`\`\`\n${code}\n\`\`\`` : description,
});

/** The automation a subject was started through, linking to its page. */
export const viaAutomation = (label: string): NonNullable<InvestigationSubjectResponse['via']> => ({
  label,
  locator: {
    id: NIGHTSHIFT_AUTOMATION_LOCATOR_ID,
    params: { automationId: 'fixture-automation' },
  },
});
