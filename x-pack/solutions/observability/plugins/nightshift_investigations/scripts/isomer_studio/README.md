# Nightshift investigations in Isomer Studio

The [investigation fixtures](../../common/__fixtures__/investigations/README.md), and the Slack lifecycle message each one is sent as, in [Isomer Studio](https://github.com/elastic/isomer/tree/main/packages/isomer-studio).

From this directory:

- `npx @elastic/isomer-studio --config isomer_studio.config.ts` opens the Studio. **Investigation fixtures** has a page per fixture with the message on every surface, and the investigation data under it.
- `npx @elastic/isomer-studio check --config isomer_studio.config.ts` renders the runtime's examples without a browser.

`fixture_composition.ts` turns a fixture into the message composition, as `send_investigation_notifications` would.
