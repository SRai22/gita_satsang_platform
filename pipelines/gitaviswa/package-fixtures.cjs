const { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } = require('node:fs');
const { dirname, join, resolve } = require('node:path');
const { buildFixturePackage, validateFixturePackage } = require('./fixture-package.cjs');

function main([mode, path, ...extra]) {
  if ((mode !== 'build' && mode !== 'check') || extra.length) {
    throw new Error('Usage: node pipelines/gitaviswa/package-fixtures.cjs build|check [package-path]');
  }
  const output = path ? resolve(path) : resolve(__dirname, '../../.build/fixtures/gita.package.json');
  if (mode === 'check') {
    const saved = validateFixturePackage(JSON.parse(readFileSync(output, 'utf8')));
    return `Validated ${saved.manifest.passageCount} fixture verses (${saved.manifest.payloadSha256}) in ${output}`;
  }

  const { concepts, passages } = require('../../.build/knowledge-engine/src');
  const packageData = buildFixturePackage({
    edition: 'traditional',
    concepts,
    verses: passages.map((passage) => ({
      ...passage,
      ref: `${passage.chapter}.${passage.verse}`,
      canonical: true,
      sanskrit: passage.sanskrit.split('\n'),
    })),
  });

  mkdirSync(dirname(output), { recursive: true });
  const temporaryDirectory = mkdtempSync(join(dirname(output), '.gita-fixture-'));
  const temporaryPath = join(temporaryDirectory, 'package.json');
  try {
    writeFileSync(temporaryPath, `${JSON.stringify(packageData, null, 2)}\n`, { flag: 'wx' });
    renameSync(temporaryPath, output);
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
  return `Wrote ${packageData.manifest.passageCount} fixture verses (${packageData.manifest.payloadSha256}) to ${output}`;
}

if (require.main === module) {
  try {
    console.log(main(process.argv.slice(2)));
  } catch (error) {
    console.error(`Fixture package error: ${error.message}`);
    process.exitCode = 1;
  }
}

module.exports = { main };
