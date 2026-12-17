# Nightshift investigations in Isomer Studio

Representative Nightshift investigations, and the Slack lifecycle message each one is sent as, in [Isomer Studio](https://github.com/elastic/isomer/tree/main/packages/isomer-studio).

`investigation_fixtures.ts` builds each fixture as the `Investigation` the investigation flyout reads. Most come from `nightshift/scripts/seed_nightshift_investigations.ts`. The rest add the flyout and Slack states those scenarios leave out: title pending, findings pending while a run continues, Alerting v2 and grouped alerts, every proposal status, and lists and text at their limits. Each fixture is named by trigger, state, and what sets it apart, and lists what it covers.

From this directory:

- `npx @elastic/isomer-studio --config isomer_studio.config.ts` opens the Studio. **Investigation fixtures** has a page per fixture with the message on every surface, and the investigation data under it.
- `npx @elastic/isomer-studio check --config isomer_studio.config.ts` renders the runtime's examples without a browser.

`investigation_fixtures.test.ts` checks that every fixture renders as a Slack message, and that together the fixtures reach every status, severity, subject type, hypothesis status, proposal status, chart type, axis and unit.
