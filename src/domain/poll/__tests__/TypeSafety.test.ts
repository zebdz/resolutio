/** Compile the poll API's negative client contracts alongside its valid usages.
 * Runtime tests alone cannot detect primitive aliases or swapped identifier types.
 * A full TypeScript check can exceed the unit-test timeout under CPU contention. */
import { expect, it } from 'vitest';
import ts from 'typescript';
import path from 'node:path';

it('rejects unchecked and interchangeable domain values at compile time', () => {
  const files = [
    'type-contracts.ts',
    'question-type-contracts.ts',
    'ballot-entity-type-contracts.ts',
    'result-type-contracts.ts',
    'application-type-contracts.ts',
  ].map((file) => path.resolve('src/domain/poll/__tests__', file));
  const config = ts.readConfigFile(
    path.resolve('tsconfig.json'),
    ts.sys.readFile
  );
  const { fileNames, options, errors } = ts.parseJsonConfigFileContent(
    { ...config.config, files, include: [] },
    ts.sys,
    path.resolve()
  );
  const program = ts.createProgram({
    rootNames: fileNames,
    options: { ...options, noEmit: true, incremental: false, types: ['node'] },
    configFileParsingDiagnostics: config.error
      ? [config.error, ...errors]
      : errors,
  });
  expect(
    ts
      .getPreEmitDiagnostics(program)
      .map(
        (d) =>
          `${d.file?.fileName ?? ''}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`
      )
  ).toEqual([]);
}, 30_000);
