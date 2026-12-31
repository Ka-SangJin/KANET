# KANET Verification

## Local verification

Run the following suites independently.

- node tools/verify-release.mjs unit
- node tools/verify-release.mjs ops
- node tools/verify-release.mjs pwa
- node tools/verify-release.mjs game

Run node tools/verify-release.mjs --summary
after all suites pass.

The summary requires matching source fingerprints.
Changing the source invalidates previous results.

## Operations scope

The ops suite exercises the actual metrics wrapper
using local fixture responses. It verifies latency
measurement, error classification, rate-limit event
logging and sensitive-data exclusion.

It does not send requests to Gemini or Upstash.
Fixture latency is not production API latency.

Real Redis verification remains explicitly opt-in
through tools/cloud-smoke.mjs.

## Continuous integration

GitHub Actions runs unit, operations, game and
offline browser tests as separate jobs.

No production API credentials are required.
Verification logs are retained as CI artifacts.

Local raw logs are excluded from Git.
Private artwork and environment files stay private.