set -eu
source scripts/env.sh
node test/server.cjs &
pid=$!
trap 'kill "$pid" || true' EXIT
if [ -n "${SEED_DIR:-}" ];then node functions/lib/seed.js "$SEED_DIR";fi
node --test test/*.test.cjs
if [ "${BROWSER_TEST:-}" = 1 ]; then node scripts/books-browser.cjs; node scripts/ownership-browser.cjs; node scripts/browser.cjs; node scripts/journey-browser.cjs;fi
if [ "${LIVE_TEST:-}" = 1 ]; then node scripts/scan.cjs; fi
