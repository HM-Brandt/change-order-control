// @vitest-environment node
/// <reference types="node" />
import { fileURLToPath } from 'node:url';
import { ESLint, type Linter } from 'eslint';
import { beforeAll, describe, expect, it } from 'vitest';

// D15 import boundaries (task 1.5), checked with the project's real eslint.config.js.
const root = fileURLToPath(new URL('../..', import.meta.url));

let eslint: ESLint;

// The first lint loads the flat config, the plugins and the TypeScript resolver, which can take
// longer than the default 5 s test timeout when the other suites run in parallel.
beforeAll(async () => {
  eslint = new ESLint({ cwd: root });
  await eslint.lintText('export {};\n', { filePath: `${root}src/lib/warmup.ts` });
}, 60_000);

async function lintAt(relativePath: string, code: string): Promise<Linter.LintMessage[]> {
  const [result] = await eslint.lintText(code, { filePath: `${root}${relativePath}` });
  return result.messages;
}

const ruleIds = (messages: Linter.LintMessage[]) => messages.map((message) => message.ruleId);

const boundaryRules = ['import/no-restricted-paths', 'no-restricted-imports'];

describe('D15 import boundaries', () => {
  it('fails when an atom imports an organism', async () => {
    const messages = await lintAt(
      'src/components/atoms/Probe/Probe.ts',
      "export * from '@/components/organisms';\n",
    );
    expect(ruleIds(messages)).toContain('import/no-restricted-paths');
  });

  it('fails when an organism imports data/', async () => {
    const messages = await lintAt(
      'src/components/organisms/Probe/Probe.ts',
      "export * from '@/data';\n",
    );
    const ids = ruleIds(messages);
    expect(ids.some((id) => id !== null && boundaryRules.includes(id))).toBe(true);
  });

  // Group 7: organisms may use React Hook Form, but not TanStack Query, the router or the data layers.
  it.each(['@tanstack/react-query', 'react-router', 'axios', '@/data', '@/api', '@/auth'])(
    'fails when an organism imports %s',
    async (pkg) => {
      const messages = await lintAt(
        'src/components/organisms/Probe/Probe.ts',
        `export * from '${pkg}';\n`,
      );
      expect(ruleIds(messages)).toContain('no-restricted-imports');
    },
  );

  it('passes when an organism imports react-hook-form and the molecules', async () => {
    const messages = await lintAt(
      'src/components/organisms/Probe/Probe.ts',
      "export { useFormContext } from 'react-hook-form';\nexport { TotalRow } from '@/components/molecules';\n",
    );
    const ids = ruleIds(messages);
    expect(ids.filter((id) => id !== null && boundaryRules.includes(id))).toEqual([]);
    expect(messages.filter((message) => message.fatal)).toEqual([]);
  });

  it('fails when an organism imports src/mocks directly', async () => {
    const messages = await lintAt(
      'src/components/organisms/Probe/Probe.ts',
      "export * from '@/mocks/fixtures/changeOrders';\n",
    );
    expect(ruleIds(messages)).toContain('import/no-restricted-paths');
  });

  // Group 8: layouts are templates without data (D15). They may use the router (<Outlet/>) and the
  // components below them, but not TanStack Query, Axios, the data layers or the outer layers.
  it.each(['@tanstack/react-query', 'axios', '@/data', '@/api', '@/auth'])(
    'fails when a layout imports %s',
    async (pkg) => {
      const messages = await lintAt(
        'src/components/layouts/Probe/Probe.ts',
        `export * from '${pkg}';\n`,
      );
      expect(ruleIds(messages)).toContain('no-restricted-imports');
    },
  );

  it.each([
    '@/pages/ChangeOrderListPage',
    '@/app/theme',
    '@/mocks/fixtures/changeOrders',
    '@/catalog/text',
  ])('fails when a layout imports %s', async (path) => {
    const messages = await lintAt(
      'src/components/layouts/Probe/Probe.ts',
      `export * from '${path}';\n`,
    );
    expect(ruleIds(messages)).toContain('import/no-restricted-paths');
  });

  it('passes when a layout imports react-router and the organisms', async () => {
    const messages = await lintAt(
      'src/components/layouts/Probe/Probe.ts',
      "export { Outlet } from 'react-router';\nexport { AppHeader } from '@/components/organisms';\n",
    );
    const ids = ruleIds(messages);
    expect(ids.filter((id) => id !== null && boundaryRules.includes(id))).toEqual([]);
    expect(messages.filter((message) => message.fatal)).toEqual([]);
  });

  it.each(['@tanstack/react-query', 'react-hook-form'])(
    'fails when an atom imports %s',
    async (pkg) => {
      const messages = await lintAt(
        'src/components/atoms/Probe/Probe.ts',
        `export * from '${pkg}';\n`,
      );
      expect(ruleIds(messages)).toContain('no-restricted-imports');
    },
  );

  it('passes when an atom imports lib/format', async () => {
    const messages = await lintAt(
      'src/components/atoms/Probe/Probe.ts',
      "export { formatDate } from '@/lib/format';\n",
    );
    const ids = ruleIds(messages);
    expect(ids.filter((id) => id !== null && boundaryRules.includes(id))).toEqual([]);
    // A parse or config error would also produce no boundary messages; make sure linting really ran.
    expect(messages.filter((message) => message.fatal)).toEqual([]);
  });
});
