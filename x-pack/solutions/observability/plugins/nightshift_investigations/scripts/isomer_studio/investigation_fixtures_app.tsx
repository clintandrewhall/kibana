/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import React, { useMemo } from 'react';
import type { StudioAppProps } from '@elastic/isomer-sdk';
import { createInvestigationFixtures } from '../../common/__fixtures__/investigations';
import type { InvestigationFixture } from '../../common/__fixtures__/investigations';
import { toFixtureComposition } from './fixture_composition';

// Studio bundles this page with only React shared, so it uses plain markup rather than EUI.
const styles = {
  page: { display: 'grid', gap: 24, padding: 24, maxWidth: 1400 },
  surfaces: {
    display: 'grid',
    gap: 24,
    gridTemplateColumns: 'repeat(auto-fit, minmax(480px, 1fr))',
  },
  surface: { display: 'grid', gap: 8, alignContent: 'start' },
  data: { maxHeight: 480, overflow: 'auto', fontSize: 12 },
} as const;

const FixtureIndex = ({
  fixtures,
  navigate,
}: {
  fixtures: InvestigationFixture[];
  navigate: StudioAppProps['navigate'];
}) => (
  <div style={styles.page}>
    <h1>Nightshift investigation fixtures</h1>
    <p>
      Representative investigations, as the investigation flyout reads them, and the Slack message
      each one is sent as. Together they reach every area the flyout renders.
    </p>
    <ul>
      {fixtures.map(({ id, name, description }) => (
        <li key={id}>
          <a
            href={`#${id}`}
            onClick={(event) => {
              event.preventDefault();
              navigate(id);
            }}
          >
            {name}
          </a>
          <div>{description}</div>
        </li>
      ))}
    </ul>
  </div>
);

const FixturePage = ({
  fixture,
  Surface,
  surfaces,
}: {
  fixture: InvestigationFixture;
} & Pick<StudioAppProps, 'Surface' | 'surfaces'>) => {
  const composition = useMemo(() => toFixtureComposition(fixture), [fixture]);
  const { name, description, covers, investigation, notification } = fixture;
  return (
    <div style={styles.page}>
      <header>
        <h1>{name}</h1>
        <p>{description}</p>
        <h2>Covers</h2>
        <ul>
          {covers.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </header>
      <div style={styles.surfaces}>
        {surfaces.map(({ id, label }) => (
          <section key={id} style={styles.surface}>
            <h2>{label}</h2>
            <Surface composition={composition} surface={id} heading={false} />
          </section>
        ))}
      </div>
      <details>
        <summary>Investigation, as the flyout reads it</summary>
        <pre style={styles.data}>{JSON.stringify({ investigation, notification }, null, 2)}</pre>
      </details>
    </div>
  );
};

/** A Studio page per fixture, rendered on every surface, and an index of them all. */
export const InvestigationFixturesApp = ({ path, navigate, Surface, surfaces }: StudioAppProps) => {
  const fixtures = useMemo(() => createInvestigationFixtures(), []);
  const fixture = fixtures.find(({ id }) => id === path);
  return fixture ? (
    <FixturePage fixture={fixture} Surface={Surface} surfaces={surfaces} />
  ) : (
    <FixtureIndex fixtures={fixtures} navigate={navigate} />
  );
};
