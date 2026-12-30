#!/usr/bin/env node
'use strict';

const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const repoRoot = path.join(__dirname, '..');
const knownFailuresPath = path.join(__dirname, 'oracledb-known-failures.json');
const shouldUpdate = process.argv.includes('--update');

function runOracleTests() {
  const reportDirectory = fs.mkdtempSync(
    path.join(os.tmpdir(), 'knex-oracle-')
  );
  const reportPath = path.join(reportDirectory, 'report.json');
  const mocha = spawnSync(
    process.execPath,
    [
      require.resolve('mocha/bin/mocha.js'),
      '--exit',
      '-t',
      '10000',
      '--config',
      'test/mocha-integration-config-test.js',
      '--reporter',
      'json',
      '--reporter-option',
      `output=${reportPath}`,
    ],
    {
      cwd: repoRoot,
      env: { ...process.env, DB: 'oracledb' },
      stdio: ['ignore', 'ignore', 'inherit'],
    }
  );
  if (!fs.existsSync(reportPath)) {
    throw new Error(
      `Mocha exited with ${mocha.status ?? mocha.signal} and wrote no report`
    );
  }
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  fs.rmSync(reportDirectory, { recursive: true });
  return report;
}

function printTitles(heading, titles) {
  if (titles.length) {
    console.log(`\n${heading}\n${titles.map((t) => `  - ${t}`).join('\n')}`);
  }
}

const { stats, passes, failures } = runOracleTests();
console.log(
  `${stats.passes} passing, ${stats.pending} pending, ${stats.failures} failing`
);

if (shouldUpdate) {
  const titles = [...new Set(failures.map((test) => test.fullTitle))].sort();
  fs.writeFileSync(knownFailuresPath, `${JSON.stringify(titles, null, 2)}\n`);
  console.log(`Recorded ${titles.length} known failures`);
  process.exit(0);
}

const knownFailures = new Set(
  JSON.parse(fs.readFileSync(knownFailuresPath, 'utf8'))
);
const newFailures = failures.filter(
  (test) => !knownFailures.has(test.fullTitle)
);
const fixedTitles = passes
  .map((test) => test.fullTitle)
  .filter((title) => knownFailures.has(title));

printTitles('Known failures that now pass, remove from the list:', fixedTitles);
printTitles(
  'New failures:',
  newFailures.map((test) => `${test.fullTitle}\n    ${test.err.message}`)
);

if (stats.passes === 0) {
  console.log('\nNo Oracle tests passed');
}
process.exit(newFailures.length || stats.passes === 0 ? 1 : 0);
