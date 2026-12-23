#!/usr/bin/env node
// Local mirror of the repo's GitHub Actions workflows — run the same gates
// BEFORE pushing (`npm run ci`) and read the real Actions results for the
// pushed HEAD AFTER (`npm run ci -- --watch`), so nothing can fail silently
// in the Actions tab.
//
// Mirrored:
//   deploy.yml                  → npm@10 ci parity (lockfile), tsc
//   publish-ink-engine.yml      → smoke suite, package vitest + build,
//                                 version/resolution + release:-title gate
//   ink_engine_flutter.yml      → dart format, flutter analyze --fatal-infos,
//                                 flutter test
//   publish-ink-engine-pub.yml  → pub.dev version gate, publish --dry-run
//
// Exit code is non-zero if any gate fails, so it can gate a commit hook.

import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const REPO = 'scmwinlinaung/pdf-editor';
const watch = process.argv.includes('--watch');
const onlyGh = process.argv.includes('--gh-only');

const results = [];
const sh = (cmd, cwd = '.') => spawnSync('bash', ['-lc', cmd], { encoding: 'utf8', cwd });
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const ok = (label) => results.push(['PASS', label]);
const fail = (label, detail) => {
  results.push(['FAIL', label]);
  if (detail) console.error(`\n  ${label}\n  ${String(detail).split('\n').slice(-14).join('\n')}\n`);
};
const skip = (label, why) => results.push([`SKIP`, `${label} — ${why}`]);
const warn = (label) => results.push(['WARN', label]);

function run(label, cmd, cwd) {
  const r = sh(cmd, cwd);
  if (r.status === 0) ok(label);
  else fail(label, (r.stdout || '') + (r.stderr || ''));
  return r.status === 0;
}

function highest(a, b) {
  return [a, b].sort((x, y) => {
    const pa = x.split('.').map(Number);
    const pb = y.split('.').map(Number);
    for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
    return 0;
  })[1];
}

// --- context ---------------------------------------------------------------

const head = git('rev-parse', 'HEAD');
const headTitle = git('log', '-1', '--pretty=%s');
let pushed = false;
try {
  pushed = git('branch', '-r', '--contains', head).includes('origin/main');
} catch { /* detached/no upstream */ }

console.log(`HEAD ${head.slice(0, 7)}${pushed ? ' (pushed)' : ' (NOT pushed)'} — "${headTitle}"\n`);

if (headTitle.startsWith('release:')) {
  warn('npm publish gate: HEAD is titled release:* — the publish workflow will SKIP this push');
}

if (!onlyGh) {
  // --- deploy.yml: lockfile must satisfy CI's npm 10 ci ----------------------
  // npm 11 (local) prunes bundled platform packages npm 10 (CI, Node 22)
  // requires — regenerate the lock with npm 10 if this fails.
  run('deploy: npm@10 ci parity (lockfile)', 'npx -y npm@10 ci --dry-run >/dev/null 2>&1');
  run('deploy: tsc --noEmit', 'npx tsc --noEmit');

  // --- publish-ink-engine.yml: smoke + package suite + build -----------------
  run('npm engine: root smoke suite', 'npm test');
  run('npm engine: package vitest', 'npm test', 'packages/ink-engine');
  run('npm engine: package build', 'npm run build', 'packages/ink-engine');

  {
    const local = JSON.parse(readFileSync('packages/ink-engine/package.json', 'utf8')).version;
    const r = sh('npm view @winlinaung/ink-engine version');
    if (r.status !== 0) skip('npm engine: registry compare', `npm view failed: ${r.stderr.trim()}`);
    else {
      const latest = r.stdout.trim();
      if (highest(local, latest) === latest && local !== latest) warn(`npm engine: local ${local} is BELOW registry ${latest} — CI would publish patch(${latest})`);
      else if (local === latest) warn(`npm engine: local ${local} == registry — CI bumps a patch on push`);
      else ok(`npm engine: local ${local} > registry ${latest} — CI publishes ${local} as-is`);
    }
  }

  // --- ink_engine_flutter.yml + publish-ink-engine-pub.yml -------------------
  run('dart engine: format (pana gate)', 'dart format --output=none --set-exit-if-changed .', 'packages/ink_engine');
  run('dart engine: analyze --fatal-infos', 'flutter analyze --fatal-infos', 'packages/ink_engine');
  run('dart engine: flutter test', 'flutter test', 'packages/ink_engine');

  {
    const pubspec = readFileSync('packages/ink_engine/pubspec.yaml', 'utf8');
    const local = pubspec.match(/^version:\s*(\S+)/m)?.[1];
    const r = sh(`curl -s https://pub.dev/api/packages/ink_engine`);
    const latest = JSON.parse(r.stdout || '{}')?.latest?.version;
    if (!latest) skip('dart engine: registry compare', 'pub.dev API unreachable');
    else if (local === latest) warn(`dart engine: pubspec ${local} == registry — bump pubspec.yaml to ship`);
    else ok(`dart engine: pubspec ${local} != registry ${latest} — CI (or manual) will publish`);
  }
}

// --- real GitHub Actions results for this HEAD ------------------------------

async function ghStatus() {
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/runs?head_sha=${head}&per_page=20`);
  if (!r.ok) {
    skip('GitHub Actions status', `API ${r.status} (rate limit? check the Actions tab)`);
    return false;
  }
  const runs = (await r.json()).workflow_runs ?? [];
  if (runs.length === 0) {
    if (pushed) warn('GitHub Actions: no runs (yet?) for this HEAD');
    else skip('GitHub Actions status', 'HEAD is not pushed — run this again after pushing');
    return false;
  }
  let allDone = true;
  let allOk = true;
  for (const run of runs) {
    const state = run.status === 'completed' ? run.conclusion : run.status;
    console.log(`  ${run.name} → ${state}`);
    if (run.status !== 'completed') allDone = false;
    if (run.conclusion === 'failure' || run.conclusion === 'timed_out' || run.conclusion === 'cancelled') allOk = false;
    if (run.conclusion === 'success' && /Publish/.test(run.name) && headTitle.startsWith('release:')) {
      warn(`${run.name} "succeeded" but release:* HEAD means the publish gate SKIPPED — verify the registry`);
    }
  }
  return allDone && allOk;
}

let ghOk = true;
if (watch) {
  const deadline = Date.now() + 20 * 60 * 1000;
  while (Date.now() < deadline) {
    console.log('\nGitHub Actions runs for this HEAD:');
    ghOk = await ghStatus();
    if (ghOk || !pushed) break;
    process.stdout.write('\n  runs still in progress — polling again in 20s (Ctrl-C to stop)…\n');
    await new Promise((res) => setTimeout(res, 20000));
  }
  if (!ghOk && Date.now() >= deadline) fail('GitHub Actions', 'runs did not settle within 20 minutes');
} else if (pushed) {
  console.log('GitHub Actions runs for this HEAD:');
  ghOk = await ghStatus();
}

// --- summary ----------------------------------------------------------------

console.log('\n' + '─'.repeat(62));
let failed = false;
for (const [kind, label] of results) {
  const mark = kind === 'PASS' ? '✓' : kind === 'WARN' ? '!' : kind === 'SKIP' ? '-' : '✗';
  console.log(`${mark} ${kind.padEnd(4)}  ${label}`);
  if (kind === 'FAIL') failed = true;
}
console.log('─'.repeat(62));
console.log(failed || !ghOk ? 'CI MIRROR: FAILING — do not push (or fix the runs above)' : 'CI MIRROR: all gates green');
process.exit(failed || !ghOk ? 1 : 0);
