# Contributing

Thanks for your interest. This repository is licensed under AGPL-3.0-only and
is also offered under a commercial licence (see `README.md`).

## Pull requests need a signed CLA

To offer contributions under the commercial licence as well as the AGPL, the
copyright holder needs the right to do so. Every outside pull request therefore
needs a signed Contributor License Agreement (CLA) that grants the copyright
holder the rights required to license your code under both. The CLA text and
the bot that collects signatures are not set up yet: a CLA will be requested on
your pull request, and it can be merged only after you sign.

## Before you open a pull request

- Read `CLAUDE.md` and `docs/architecture.md`; the lint rules enforce the
  folder layout and names.
- Run `npm run lint`, `npm run build` and `npm test`; all three must pass. No
  `eslint-disable`, no skipped test.
- Keep the change small and say what behaviour it changes. A change to the
  bridge messages is a change for every host, so describe it in the pull
  request.
- Do not put book text, file names or other reader data in logs (see
  `SECURITY.md`). Report a vulnerability privately, not in an issue.

## Third-party data

The reading maps in `test/fixtures/reading_map/` keep their own licences and are
generated outside this repository; do not edit them by hand (see `NOTICE.md`).
