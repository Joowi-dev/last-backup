import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// El README documenta los scripts de npm; este test evita que ambos se desincronicen.
const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
const readme = readFileSync('README.md', 'utf8');

const documented = [...readme.matchAll(/`npm run ([\w:]+)`/g)].map((m) => m[1]);

describe('scripts de npm', () => {
  it('el README documenta al menos un script', () => {
    expect(documented.length).toBeGreaterThan(0);
  });

  it('cada script del README existe en package.json', () => {
    for (const name of documented) {
      expect(pkg.scripts, `falta el script "${name}"`).toHaveProperty(name as string);
    }
  });

  it('check ejecuta typecheck, lint, format:check, test y build', () => {
    expect(pkg.scripts.check).toBe(
      'npm run typecheck && npm run lint && npm run format:check && npm run test && npm run build',
    );
  });
});
