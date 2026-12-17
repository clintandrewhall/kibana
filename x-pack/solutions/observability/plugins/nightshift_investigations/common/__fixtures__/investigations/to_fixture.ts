/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type { InvestigationProposalSummary } from '@kbn/agentic-investigations-plugin/common';
import { NIGHTSHIFT_INVESTIGATION_AGENT_ID } from '../../investigation_agent';
import type { NotificationPhase } from '../../schemas';
import type {
  FixtureClock,
  FixtureSection,
  FixtureSpec,
  InvestigationFixture,
  ProposalSpec,
} from './types';

const FIXTURE_BASE_URL = 'https://kibana.example.com/app/observability/nightshift/investigations';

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

/** Fills in what a fixture spec leaves to defaults: ids, timestamps, and the pending count. */
export const toFixture = (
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
  { iso }: Pick<FixtureClock, 'iso'>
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
      ...(impact && { impact: { entities: [], ...impact, created_at: updatedAt } }),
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
