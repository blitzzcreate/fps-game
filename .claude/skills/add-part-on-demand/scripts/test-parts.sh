#!/usr/bin/env bash
# Runs all of tests/parts.test.js in four shards at once (about 4 cores, 1 GB each).
# Bridges and bosses are split by first letter, so new ones are picked up by themselves.
# Fails if a test fails or if the shards together did not run every test: vitest exits 0 when a filter matches nothing.
set -u
cd "$(git rev-parse --show-toplevel)" || exit 1
out=$(mktemp -d); trap 'rm -rf "$out"' EXIT
names=(table a-c d-m n-z)
filters=('which part is wanted|playing with only' 'puts on stage( >)? [a-c]\w*$' 'puts on stage( >)? [d-m]\w*$' 'puts on stage( >)? [n-z]\w*$')
pids=(); for i in 0 1 2 3; do npx vitest run tests/parts.test.js -t "${filters[$i]}" --reporter=default --reporter=json --outputFile.json="$out/$i.json" >"$out/$i.log" 2>&1 & pids+=($!); done
bad=0; for i in 0 1 2 3; do wait "${pids[$i]}" || { bad=1; echo "== shard ${names[$i]} failed"; tail -60 "$out/$i.log"; }; done
node -e '
const fs = require("fs"), all = new Set(), ran = new Map();
for (const f of process.argv.slice(1)) for (const s of JSON.parse(fs.readFileSync(f)).testResults) for (const t of s.assertionResults) { all.add(t.fullName); if (t.status === "passed" || t.status === "failed") ran.set(t.fullName, t.status); }
const missed = [...all].filter((n) => !ran.has(n)), failed = [...ran].filter(([, s]) => s === "failed").map(([n]) => n);
console.log(`${ran.size - failed.length} passed, ${failed.length} failed, ${missed.length} not run, of ${all.size}`);
for (const n of failed) console.log("FAILED ", n); for (const n of missed) console.log("NOT RUN", n);
process.exit(!all.size || missed.length || failed.length ? 1 : 0);' "$out"/{0,1,2,3}.json || bad=1
exit $bad
