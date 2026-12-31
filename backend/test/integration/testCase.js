// One test case: an ID, what is tested, and the expected result. The steps return the actual result.
// integration_check.command collects the results into one table.
import assert from 'node:assert/strict';
import { appendFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { test } from 'node:test';

export const testCase = (id, title, expected, steps) => test(`${id} ${title}`, async () => {
  let actual;
  let problem;
  try {
    actual = await steps();
  } catch (error) {
    problem = error;
    actual = `Stopped: ${String(error?.message ?? error).split('\n')[0]}`;
  }
  const passed = !problem && isDeepStrictEqual(actual, expected);
  if (process.env.CASES_FILE) appendFileSync(process.env.CASES_FILE, `${JSON.stringify({ id, title, expected, actual: actual ?? null, passed })}\n`);
  if (problem) throw problem;
  assert.deepStrictEqual(actual, expected);
});
