/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type {
  EvidenceChartAnnotation,
  EvidenceChartSeries,
  Hypothesis,
  Investigation,
  InvestigationImpactEntityResponse,
  InvestigationMetadataStatus,
  InvestigationSeverity,
  InvestigationSubjectResponse,
} from '@kbn/agentic-investigations-plugin/common';
import type { ProposalConfidence, ProposalImpact, ProposalStatus } from '@kbn/proposals-common';
import type { NotificationPhase } from '../../schemas';

/** The Slack lifecycle message a fixture is sent as. */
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

/** Where a fixture's run stands. */
export type FixtureSection = 'Complete' | 'Investigating' | 'Ended without findings';

/** A representative investigation, with what it is meant to exercise. */
export interface InvestigationFixture {
  /** URL-safe and stable, such as a Studio page path. */
  id: string;
  section: FixtureSection;
  /** Trigger · state · what sets it apart. */
  name: string;
  /** What a reviewer should look for. */
  description: string;
  /** The flyout and Slack message areas, states and limits the fixture reaches. */
  covers: readonly string[];
  /** As the investigation query API returns it, and the investigation flyout reads it. */
  investigation: Investigation;
  notification: FixtureNotification;
}

/** Builders whose timestamps are relative to the fixtures' `now`. */
export interface FixtureClock {
  iso: (minutesAgo: number) => string;
  /** A time series whose last point is `endMinutesAgo` minutes ago, one point every `stepMinutes`. */
  timeSeries: (
    name: string,
    endMinutesAgo: number,
    values: number[],
    stepMinutes?: number
  ) => EvidenceChartSeries;
  /** A point annotation, or a range annotation when `endMinutesAgo` is set. */
  annotation: (
    minutesAgo: number,
    label: string,
    endMinutesAgo?: number
  ) => EvidenceChartAnnotation;
  /** An alert subject's snapshot, as the start route records it; `source` makes it a v2 alert. */
  alertSnapshot: (
    id: string,
    ruleName: string,
    reason: string,
    startMinutesAgo: number,
    source?: string
  ) => NonNullable<InvestigationSubjectResponse['snapshot']>;
}

export type SubjectSpec = Omit<InvestigationSubjectResponse, 'created_at'>;

export type ImpactSpec = Omit<NonNullable<Investigation['impact']>, 'created_at' | 'entities'> & {
  entities?: InvestigationImpactEntityResponse[];
};

export interface ProposalSpec {
  title: string;
  comment: string;
  confidence: ProposalConfidence;
  impact: ProposalImpact;
  /** Defaults to `pending`. */
  status?: ProposalStatus;
}

/** A fixture as written: what `toFixture` turns into an `InvestigationFixture`. */
export interface FixtureSpec {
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
