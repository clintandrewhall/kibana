/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

/**
 * Representative Nightshift investigations, as the investigation query API returns them: the
 * same `Investigation` the investigation flyout reads. Most come from the scenarios in
 * `nightshift/scripts/seed_nightshift_investigations.ts`. The rest fill the flyout and Slack
 * message states those scenarios leave out, so that together they reach every area the flyout
 * renders. Each fixture names its trigger, its state and what sets it apart.
 */

import type {
  EvidenceChart,
  EvidenceChartAnnotation,
  EvidenceChartSeries,
  Hypothesis,
  Investigation,
  InvestigationEvidence,
  InvestigationImpactEntityResponse,
  InvestigationMetadataStatus,
  InvestigationProposalSummary,
  InvestigationSeverity,
  InvestigationSubjectResponse,
} from '@kbn/agentic-investigations-plugin/common';
import { NIGHTSHIFT_AUTOMATION_LOCATOR_ID } from '@kbn/deeplinks-observability';
import type { ProposalConfidence, ProposalImpact, ProposalStatus } from '@kbn/proposals-common';
import { NIGHTSHIFT_INVESTIGATION_AGENT_ID } from '../../common/investigation_agent';
import type { NotificationPhase } from '../../server/lib/notifications/notification_routing';

/** The lifecycle message a fixture is shown in. */
export interface FixtureNotification {
  phase: NotificationPhase;
  automationName?: string;
  /** Why the run failed or timed out. */
  reason?: string;
  /** The run's `title` input, which a message uses until Agent Builder titles the investigation. */
  runTitle?: string;
  /** The "View Full Investigation" link. */
  url: string;
}

/** Where a fixture's run stands, which groups fixtures in the Studio nav. */
export type FixtureSection = 'Complete' | 'Investigating' | 'Ended without findings';

export interface InvestigationFixture {
  /** URL-safe and stable: a Studio page path. */
  id: string;
  section: FixtureSection;
  /** Trigger · state · what sets it apart. */
  name: string;
  /** What a reviewer should look for. */
  description: string;
  /** The flyout and Slack message areas, states and limits the fixture reaches. */
  covers: readonly string[];
  investigation: Investigation;
  notification: FixtureNotification;
}

const GIB = 1024 ** 3;

const FIXTURE_BASE_URL = 'https://kibana.example.com/app/observability/nightshift/investigations';

/** User profile uids, as `metadata.assignees` stores them. */
const ASSIGNEES = {
  sre: 'u_fixture_sre_on_call',
  payments: 'u_fixture_payments_lead',
  platform: 'u_fixture_platform_eng',
} as const;

type SubjectSpec = Omit<InvestigationSubjectResponse, 'created_at'>;
type ImpactSpec = Omit<NonNullable<Investigation['impact']>, 'created_at' | 'entities'> & {
  entities?: InvestigationImpactEntityResponse[];
};

interface ProposalSpec {
  title: string;
  comment: string;
  confidence: ProposalConfidence;
  impact: ProposalImpact;
  status?: ProposalStatus;
}

interface FixtureSpec {
  id: string;
  name: string;
  description: string;
  covers: readonly string[];
  title: string;
  /** Agent Builder has not titled the conversation yet. */
  titlePending?: boolean;
  status?: InvestigationMetadataStatus;
  severity?: InvestigationSeverity;
  summary?: string;
  verdict?: string;
  assignees?: readonly string[];
  inProgress?: boolean;
  subjects: SubjectSpec[];
  impact?: ImpactSpec;
  hypotheses?: Hypothesis[];
  proposals?: ProposalSpec[];
  /** When the run started and, for a finished one, how long it took. */
  startedMinutesAgo: number;
  durationMinutes?: number;
  notification: Omit<FixtureNotification, 'url' | 'runTitle'>;
}

/** Builds the fixtures with every timestamp relative to `now`, so "ago" times read naturally. */
export const createInvestigationFixtures = (now: number = Date.now()): InvestigationFixture[] => {
  const iso = (minutesAgo: number): string =>
    new Date(now - minutesAgo * 60_000).toISOString().replace(/\.\d{3}Z$/, 'Z');

  /** A time series whose last point is `endMinutesAgo` minutes ago, one point every `stepMinutes`. */
  const timeSeries = (
    name: string,
    endMinutesAgo: number,
    values: number[],
    stepMinutes = 5
  ): EvidenceChartSeries => ({
    name,
    points: values.map((y, index) => ({
      x: iso(endMinutesAgo + (values.length - 1 - index) * stepMinutes),
      y,
    })),
  });

  /** A point annotation, or a range annotation when `endMinutesAgo` is set. */
  const annotation = (
    minutesAgo: number,
    label: string,
    endMinutesAgo?: number
  ): EvidenceChartAnnotation => ({
    x: iso(minutesAgo),
    ...(endMinutesAgo !== undefined && { x_end: iso(endMinutesAgo) }),
    label,
  });

  const timeChart = ({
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

  const categoryChart = ({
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

  const evidence = (description: string, chart?: EvidenceChart): InvestigationEvidence => ({
    description,
    ...(chart && { chart }),
  });

  const chartEvidence = (chart: EvidenceChart): InvestigationEvidence => ({ chart });

  const hypothesis = (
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

  const entity = (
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

  const proposal = (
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

  /** An alert subject's snapshot, as the start route records it from the alert document. */
  const alertSnapshot = (
    id: string,
    ruleName: string,
    reason: string,
    startMinutesAgo: number,
    source?: string
  ): NonNullable<InvestigationSubjectResponse['snapshot']> => ({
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
  });

  const viaAutomation = (label: string): NonNullable<InvestigationSubjectResponse['via']> => ({
    label,
    locator: {
      id: NIGHTSHIFT_AUTOMATION_LOCATOR_ID,
      params: { automationId: 'fixture-automation' },
    },
  });

  const specs: FixtureSpec[] = [
    // ---- Complete investigations ---------------------------------------------------------------
    {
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
              series: [
                timeSeries('Warnings', 40, [0, 0, 0, 0, 0, 140, 310, 355, 362, 348, 371, 360]),
              ],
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
    },
    {
      id: 'significant-event-complete-memory-leak',
      name: 'Significant event · complete · multi-paragraph summary, action executing',
      description:
        'A memory leak found from heap growth. The summary has several paragraphs, so the flyout shows "Show more". One proposed action is already executing.',
      covers: [
        'What happened: multi-paragraph summary ("Show more")',
        'Chart: line chart in bytes with two point annotations',
        'Hypothesis evidence: a Markdown table without a chart',
        'Impact: bar chart without annotations',
        'Proposed actions: 1 executing, 1 pending',
        'Header: no assignees',
      ],
      title: 'Transaction batching leaks references and OOM-kills payment-service',
      severity: 'critical',
      startedMinutesAgo: 104,
      durationMinutes: 9,
      summary:
        'payment-service pods restart about every 45 minutes after OOM kills. Heap grows linearly from about 512MB to 2GB between restarts.\n\nGrowth started when the transaction batching flag was enabled, and each restart drops the payments in flight on that pod.',
      verdict:
        'The transaction batching feature keeps committed transactions in an unbounded array. Heap grows with payment volume until the kernel OOM-kills the pod, which interrupts in-flight payments on each restart.',
      subjects: [
        {
          type: 'significant_event',
          id: 'evt-002',
          summary: 'Payment service — memory growth and OOM restarts',
          trigger_type: 'automatic',
        },
      ],
      hypotheses: [
        hypothesis(
          'Unbounded batch buffer retains committed transactions',
          0.9,
          'confirmed',
          'Heap growth rate matches payment throughput, and a heap dump shows millions of retained Transaction objects.',
          evidence(
            'Heap used climbs linearly between restarts and drops back to about 512MB after each OOM kill.',
            timeChart({
              title: 'payment-service heap used',
              yLabel: 'Heap used',
              unit: 'bytes',
              series: [
                timeSeries(
                  'Heap used',
                  95,
                  [0.55, 0.9, 1.3, 1.7, 2.0, 0.52, 0.88, 1.25, 1.65, 1.98, 0.54, 0.9].map((gib) =>
                    Math.round(gib * GIB)
                  ),
                  15
                ),
              ],
              annotations: [annotation(185, 'OOM kill'), annotation(110, 'OOM kill')],
            })
          ),
          evidence(
            'The heap dump from the last OOM kill is dominated by retained transactions:\n\n| Class | Instances | Retained |\n| --- | --- | --- |\n| `Transaction` | 2.1M | 1.4GB |\n| `BatchEntry` | 2.1M | 310MB |\n| `byte[]` | 0.9M | 120MB |'
          )
        ),
        hypothesis(
          'Container memory limit lowered in the last Helm release',
          0.05,
          'dismissed',
          'The limit has been 2Gi for three months.'
        ),
      ],
      proposals: [
        proposal(
          'Disable the transaction batching flag',
          'high',
          'medium',
          'Stops the leak at once. Pods recover after one restart.',
          { status: 'executing' }
        ),
        proposal(
          'Clear the batch buffer after each commit',
          'medium',
          'low',
          'Fixes the root cause so the flag can be enabled again.'
        ),
      ],
      impact: {
        summary:
          'Each payment-service OOM restart drops the payments in flight on that pod. Over the last three hours about 1.2% of payment attempts failed, in short bursts roughly every 45 minutes.',
        evidence: chartEvidence(
          timeChart({
            title: 'Failed payment attempts',
            type: 'bar',
            yLabel: 'Failures per 15 minutes',
            unit: 'number',
            series: [
              timeSeries('Failed payments', 95, [3, 4, 2, 5, 6, 212, 3, 4, 5, 6, 198, 4], 15),
            ],
          })
        ),
      },
      notification: { phase: 'completed', automationName: 'Prod critical alerts' },
    },
    {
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
    },
    {
      id: 'significant-event-complete-open-hypothesis',
      name: 'Significant event · complete · one hypothesis left open, one action applied',
      description:
        'Kafka consumer lag. The root cause is confirmed but one hypothesis is still open when the run ends, so the flyout marks it unresolved. One of two actions has been applied.',
      covers: [
        'Hypotheses: confirmed, dismissed, and investigating (reads as unresolved once finished)',
        'Chart: range annotation (an outage window)',
        'Proposed actions: 1 succeeded, 1 pending ("1 of 2 actions closed")',
        'Slack: only the pending action is listed',
      ],
      title: 'order-processors stuck in deserialisation retries after schema registry blip',
      severity: 'high',
      assignees: [ASSIGNEES.platform],
      startedMinutesAgo: 38,
      durationMinutes: 8,
      summary:
        'Consumer lag for order-processors grew to about 2.4M messages on partitions 0-7. Throughput fell from about 15k/s to 3k/s after a two-minute schema registry outage.',
      verdict:
        'Consumers cached the registry failure and retry each message with exponential backoff. Throughput never recovers without a consumer restart.',
      subjects: [
        {
          type: 'significant_event',
          id: 'evt-006',
          summary: 'Order processing — Kafka consumer lag growth',
          trigger_type: 'automatic',
        },
      ],
      hypotheses: [
        hypothesis(
          'Consumers cache the schema registry failure',
          0.86,
          'confirmed',
          'Retry warnings start with the outage and continue after the registry recovered.',
          evidence(
            'Lag grows on all partitions after the outage and keeps growing after the registry recovered.',
            timeChart({
              title: 'order-processors consumer lag',
              yLabel: 'Messages behind',
              unit: 'number',
              series: [
                timeSeries(
                  'Lag',
                  30,
                  [1200, 1500, 1100, 180000, 520000, 910000, 1300000, 1700000, 2050000, 2400000]
                ),
              ],
              annotations: [annotation(62, 'Schema registry outage', 60)],
            })
          )
        ),
        hypothesis(
          'Broker partition leader imbalance',
          0.05,
          'dismissed',
          'Leaders are balanced across brokers.'
        ),
        hypothesis(
          'Downstream order DB slowness',
          0.1,
          'investigating',
          'DB latency rose slightly but may be a side effect.'
        ),
      ],
      proposals: [
        proposal(
          'Restart the order-processors consumer group',
          'medium',
          'medium',
          'Clears the cached failure and restores throughput.',
          { status: 'succeeded' }
        ),
        proposal(
          'Invalidate the schema cache when the registry recovers',
          'medium',
          'low',
          'Stops the next registry blip from stalling consumers.'
        ),
      ],
      impact: {
        summary:
          'order-processing confirms orders about 25 minutes late and the delay is still growing. No orders have been lost: they are all waiting in Kafka.',
        evidence: chartEvidence(
          timeChart({
            title: 'Orders processed per second',
            yLabel: 'Orders per second',
            unit: 'number',
            series: [
              timeSeries(
                'Throughput',
                30,
                [15100, 14900, 15200, 3100, 2900, 3000, 3200, 2950, 3050, 3000]
              ),
            ],
            annotations: [annotation(62, 'Schema registry outage', 60)],
          })
        ),
      },
      notification: { phase: 'completed' },
    },
    {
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
    },
    {
      id: 'manual-complete-text-impact',
      name: 'Manual question · complete · text-only impact, time tags',
      description:
        'Someone asked why cache latency rises every night. The impact is a table with no chart, and the summary carries the `<time>` tags the findings recorder writes.',
      covers: [
        'Subject: manual question (manual trigger)',
        'What happened: `<time>` tags (TimeAwareMarkdown in the flyout, plain text in Slack)',
        'Impact: text-only evidence (Markdown table)',
        'Hypothesis reason with **Tested:** and **Result:** sections (Slack keeps the result)',
        'Chart: range annotation on a line chart',
        'Severity: medium',
      ],
      title: 'Nightly batch saturates the cache-service connection pool',
      severity: 'medium',
      assignees: [ASSIGNEES.platform],
      startedMinutesAgo: 610,
      durationMinutes: 10,
      summary: `cache-service P99 latency rises from 2ms to 40ms every night between <time datetime="${iso(
        630
      )}">02:00</time> and <time datetime="${iso(610)}">02:20</time> UTC.`,
      verdict:
        'The nightly price-sync batch opens 400 connections to cache-service and exhausts its pool. Online traffic queues behind it for about 20 minutes.',
      subjects: [
        {
          type: 'manual',
          id: 'manual-cache-latency',
          summary: 'Why does cache latency rise every night at 02:00?',
          trigger_type: 'manual',
        },
      ],
      hypotheses: [
        hypothesis(
          'price-sync batch exhausts the connection pool',
          0.78,
          'confirmed',
          '**Tested:** compared connection counts with the batch schedule over the last 7 nights.\n**Result:** the pool hits its limit of 400 only while price-sync runs, and P99 latency follows.',
          evidence(
            'Open connections hit the pool limit of **400** while the batch runs, and P99 latency follows.',
            timeChart({
              title: 'cache-service open connections',
              yLabel: 'Connections',
              unit: 'number',
              series: [
                timeSeries('Open connections', 600, [42, 45, 44, 400, 400, 400, 400, 60, 41, 44]),
              ],
              annotations: [annotation(630, 'price-sync batch', 610)],
            })
          )
        ),
        hypothesis('Redis RDB snapshot at 02:00', 0.1, 'dismissed', 'Snapshots run at 04:00.'),
      ],
      proposals: [
        proposal(
          'Limit price-sync to 50 connections',
          'medium',
          'low',
          'Keeps headroom for online traffic.'
        ),
      ],
      impact: {
        summary:
          'For about 20 minutes each night, cart and pricing reads from cache-service slow from 2ms to 40ms P99. It is a low-traffic hour, so few shoppers notice, and there are no errors.',
        evidence: evidence(
          'P99 latency on cache-service during the batch window:\n\n| Window | P99 latency |\n| --- | --- |\n| 01:40–02:00 | 2ms |\n| 02:00–02:20 | 40ms |\n| 02:20–02:40 | 3ms |'
        ),
      },
      notification: { phase: 'completed' },
    },
    {
      id: 'universal-alert-complete-unresolved',
      name: 'Alerting v2 alert · complete · no confirmed hypothesis',
      description:
        'An Alerting v2 alert. The run ended without confirming a cause, so every hypothesis reads as unresolved or dismissed and there is no winner in the hypothesis tree.',
      covers: [
        'Subject: v2 (universal) alert, linked to its episode page',
        'Hypotheses: no confirmed one (Slack shows the leading open one instead)',
        'Hypothesis evidence: before/after settings table',
        'Impact: line chart with a deploy annotation',
      ],
      title: 'Catalog index lag returns empty search facets for new SKUs',
      severity: 'medium',
      startedMinutesAgo: 61,
      durationMinutes: 6,
      summary:
        'The empty-result share on search-api rose after the catalog-service deploy. Only SKUs published after the deploy are affected.',
      verdict:
        'New SKUs are probably invisible to search until the next index refresh, but the run could not confirm whether the deploy or the indexing backlog delays them.',
      subjects: [
        {
          type: 'alert',
          id: 'alert-v2-search-empty-results',
          summary: 'Search empty-result share above 3%',
          trigger_type: 'automatic',
          snapshot: alertSnapshot(
            'alert-v2-search-empty-results',
            'Search empty-result share above 3%',
            'Empty-result share on search-api is 4.4%, above the threshold of 3%.',
            61,
            'universal'
          ),
        },
      ],
      hypotheses: [
        hypothesis(
          'Refresh interval changed in the catalog-service deploy',
          0.62,
          'investigating',
          'Only products created after the deploy are missing.',
          evidence(
            'The catalog index settings changed with the deploy:\n\n| Setting | Before | After |\n| --- | --- | --- |\n| `index.refresh_interval` | `1s` | `15m` |'
          )
        ),
        hypothesis(
          'Indexing backlog in catalog-service',
          0.3,
          'investigating',
          'The indexing queue grew after the deploy, but drained within minutes.'
        ),
        hypothesis(
          'Search cache serving stale facets',
          0.05,
          'dismissed',
          'Cache hit rate on facet queries is unchanged.'
        ),
      ],
      proposals: [
        proposal(
          'Restore the 1s refresh interval',
          'medium',
          'low',
          'New SKUs become searchable again within seconds.',
          { code: 'PUT catalog/_settings\n{ "index.refresh_interval": "1s" }' }
        ),
      ],
      impact: {
        summary:
          'About 340 products published since the deploy do not show up in search for up to 15 minutes. Roughly 4% of searches return no results, up from 1%.',
        evidence: chartEvidence(
          timeChart({
            title: 'Searches with no results',
            yLabel: 'Empty-result share',
            unit: 'percent',
            series: [
              timeSeries(
                'Empty results',
                55,
                [1.0, 1.1, 0.9, 1.0, 3.2, 4.4, 5.1, 2.8, 4.1, 4.9, 2.9, 4.2]
              ),
            ],
            annotations: [annotation(90, 'catalog-service deploy')],
          })
        ),
      },
      notification: { phase: 'completed' },
    },
    {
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
    },
    {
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
              series: [
                timeSeries('401 share', 70, [4.1, 3.9, 4.2, 4.0, 8.6, 9.1, 8.8, 9.0, 8.7, 8.9]),
              ],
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
              timeSeries(
                'web-frontend',
                70,
                [0.02, 0.02, 0.03, 0.02, 1.4, 1.6, 1.5, 1.6, 1.5, 1.4]
              ),
              timeSeries('mobile-bff', 70, [0.03, 0.02, 0.02, 0.03, 1.1, 1.3, 1.2, 1.4, 1.3, 1.2]),
              timeSeries('partner-api', 70, [0.04, 0.05, 0.04, 0.04, 0.9, 2.1, 2.3, 2.2, 2.4, 2.2]),
              timeSeries(
                'admin-console',
                70,
                [0.02, 0.02, 0.02, 0.02, 0.6, 0.8, 0.7, 0.7, 0.8, 0.7]
              ),
              timeSeries(
                'internal-tools',
                70,
                [0.01, 0.01, 0.02, 0.01, 0.3, 0.4, 0.4, 0.3, 0.4, 0.4]
              ),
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
    },
    {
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
    },

    // ---- Investigations still running ----------------------------------------------------------
    {
      id: 'significant-event-just-started',
      name: 'Significant event · investigating · nothing recorded yet',
      description:
        'The agent started a minute ago and has written nothing. The flyout shows the live "Investigating" state and a summary skeleton. There is no severity yet.',
      covers: [
        'Header: live "Investigating" state, no severity tile, no assignees',
        'What happened: skeleton (in progress, no summary)',
        'Proposed actions: hidden while loading',
        'Slack: started message',
      ],
      title: 'DNS resolution failures in us-east-1 AZ-b',
      inProgress: true,
      startedMinutesAgo: 3,
      subjects: [
        {
          type: 'significant_event',
          id: 'evt-004',
          summary: 'DNS resolver — intermittent resolution failures',
          trigger_type: 'automatic',
          via: viaAutomation('Network health'),
        },
      ],
      notification: { phase: 'started', automationName: 'Network health' },
    },
    {
      id: 'slack-question-just-started',
      name: 'Slack question · investigating · title pending',
      description:
        'Someone asked a question in a Slack thread a minute ago. Agent Builder has not titled the conversation yet, so the flyout shows "New investigation". A later reply in the same thread has no trigger type, so the subject list hides it.',
      covers: [
        'Header: title pending, falls back to "New investigation"',
        'Subject: Slack thread with a permalink (manual trigger)',
        'Subject: a second Slack message without a trigger type (hidden)',
        'What happened: skeleton',
        'Slack: started message, titled from the run input',
      ],
      title: "Is order-processing slower since yesterday's deploy?",
      titlePending: true,
      inProgress: true,
      startedMinutesAgo: 1,
      subjects: [
        {
          type: 'slack_thread',
          id: 'slack:T0FIXTURE1:C0FIXTURE1:1790000000.000100',
          summary: "Is order-processing slower since yesterday's deploy?",
          trigger_type: 'manual',
          slack: {
            channel: 'C0FIXTURE1',
            thread_ts: '1790000000.000100',
            status_message_ts: '1790000001.000200',
            permalink: 'https://example.slack.com/archives/C0FIXTURE1/p1790000000000100',
          },
        },
        {
          type: 'slack_thread',
          id: 'slack:T0FIXTURE1:C0FIXTURE1:1790000000.000100:reply',
          summary: 'Also seeing it on the EU cluster.',
          slack: { channel: 'C0FIXTURE1', thread_ts: '1790000000.000100' },
        },
      ],
      notification: { phase: 'started' },
    },
    {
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
    },
    {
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
    },

    // ---- Runs that ended without findings ------------------------------------------------------
    {
      id: 'alert-run-failed',
      name: 'Alert · run failed · no findings',
      description:
        'The run ended before the agent recorded any findings. Investigations have no failed state, so the flyout shows an open investigation with only its trigger. The Slack message reports the failure.',
      covers: [
        'Overview: subject only, every finding section hidden',
        'Header: open, not running, no severity',
        'Slack: failed message with a reason',
      ],
      title: 'Kafka broker disk usage alert',
      startedMinutesAgo: 200,
      subjects: [
        {
          type: 'alert',
          id: 'alert-kafka-disk',
          summary: 'Kafka broker disk usage above 80%',
          trigger_type: 'automatic',
          snapshot: alertSnapshot(
            'alert-kafka-disk',
            'Kafka broker disk usage above 80%',
            'Disk usage on kafka-broker-2 is 84%, above the threshold of 80%.',
            205
          ),
        },
      ],
      notification: {
        phase: 'failed',
        reason:
          'The AI connector returned an error: rate limit exceeded. Try again in a few minutes.',
      },
    },
    {
      id: 'manual-question-closed-timed-out',
      name: 'Manual question · closed before findings · timed out',
      description:
        'A long manual question whose run timed out. Someone closed it before the agent recorded anything. In the flyout the long question is truncated with an expand control.',
      covers: [
        'Header: closed status with no findings',
        'Subject: long manual question (truncated, expandable)',
        'Slack: timed-out message with no reason (falls back to the outcome)',
      ],
      title: 'Web frontend 5xx spike',
      status: 'closed',
      startedMinutesAgo: 400,
      subjects: [
        {
          type: 'manual',
          id: 'manual-web-5xx',
          summary:
            'Why did web-frontend return 5xx at 09:10? It lasted about four minutes, mostly on the product detail pages, and it lined up roughly with a CDN config change and a deploy of the recommendations service, so it could be either, or neither. Please check both and anything else that changed around then.',
          trigger_type: 'manual',
        },
      ],
      notification: { phase: 'timed_out' },
    },
  ];

  return specs.map((spec) => toFixture(spec, iso));
};

const SECTIONS: Readonly<Record<NotificationPhase, FixtureSection>> = {
  started: 'Investigating',
  completed: 'Complete',
  failed: 'Ended without findings',
  timed_out: 'Ended without findings',
};

const toProposals = (
  specs: ProposalSpec[],
  investigationId: string,
  createdAt: string,
  decidedAt: string
): InvestigationProposalSummary[] =>
  specs.map(({ status = 'pending', ...proposalSpec }, index) => ({
    ...proposalSpec,
    id: `${investigationId}-proposal-${index + 1}`,
    status,
    created_at: createdAt,
    ...(status !== 'pending' && status !== 'executing' && { decided_at: decidedAt }),
  }));

const toFixture = (
  {
    id,
    name,
    description,
    covers,
    title,
    titlePending = false,
    status = 'open',
    severity,
    summary,
    verdict,
    assignees,
    inProgress = false,
    subjects,
    impact,
    hypotheses,
    proposals = [],
    startedMinutesAgo,
    durationMinutes = 0,
    notification,
  }: FixtureSpec,
  iso: (minutesAgo: number) => string
): InvestigationFixture => {
  const investigationId = `fixture-${id}`;
  const createdAt = iso(startedMinutesAgo);
  const updatedAt = iso(startedMinutesAgo - durationMinutes);
  const investigationProposals = toProposals(proposals, investigationId, updatedAt, updatedAt);
  return {
    id,
    section: SECTIONS[notification.phase],
    name,
    description,
    covers,
    investigation: {
      id: investigationId,
      title: titlePending ? '' : title,
      title_pending: titlePending,
      created_at: createdAt,
      updated_at: updatedAt,
      agent_id: NIGHTSHIFT_INVESTIGATION_AGENT_ID,
      metadata: {
        status,
        ...(severity && { severity }),
        ...(summary && { summary }),
        ...(verdict && { verdict }),
        ...(assignees && assignees.length > 0 && { assignees: [...assignees] }),
      },
      in_progress: inProgress,
      subjects: subjects.map((subject) => ({ ...subject, created_at: createdAt })),
      ...(impact && {
        impact: { entities: [], ...impact, created_at: updatedAt },
      }),
      ...(hypotheses && { hypotheses: { hypotheses, created_at: updatedAt } }),
      proposals: investigationProposals,
      pending_proposal_count: investigationProposals.filter(
        ({ status: proposalStatus }) => proposalStatus === 'pending'
      ).length,
    },
    notification: {
      ...notification,
      ...(titlePending && { runTitle: title }),
      url: `${FIXTURE_BASE_URL}/${investigationId}`,
    },
  };
};
