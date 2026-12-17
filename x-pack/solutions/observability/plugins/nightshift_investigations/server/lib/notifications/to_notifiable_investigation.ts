/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type { Investigation as SharedInvestigation } from '@kbn/agentic-investigations-plugin/common';
import type { NotifiableInvestigation } from './notification_delivery';

/**
 * A lifecycle message's view of an investigation. Until Agent Builder titles it, the title is the
 * run's `title` input; its recommendations are the pending proposals.
 */
export const toNotifiableInvestigation = (
  {
    id,
    title,
    title_pending: titlePending,
    metadata,
    impact,
    hypotheses,
    proposals,
  }: SharedInvestigation,
  fallbackTitle: string | undefined
): NotifiableInvestigation => ({
  investigation_id: id,
  title: titlePending ? (fallbackTitle ?? '') : title,
  ...(metadata.severity && { severity: metadata.severity }),
  ...(metadata.summary && { summary: metadata.summary }),
  ...(metadata.verdict && { verdict: metadata.verdict }),
  ...(impact && {
    impact: {
      ...(impact.summary && { summary: impact.summary }),
      entities: impact.entities.map(({ id: entityId, name }) => ({ name: name ?? entityId })),
      ...(impact.evidence?.chart && { chart: impact.evidence.chart }),
    },
  }),
  ...(hypotheses?.hypotheses.length && {
    hypotheses: hypotheses.hypotheses.map(({ candidate, confidence, status, reason }) => ({
      candidate,
      confidence,
      status,
      ...(reason && { reason }),
    })),
  }),
  recommendations: proposals
    .filter(({ status }) => status === 'pending')
    .map(({ title: proposalTitle, impact: proposalImpact, confidence }) => ({
      title: proposalTitle,
      ...(proposalImpact && { impact: proposalImpact }),
      ...(confidence && { confidence }),
    })),
});
