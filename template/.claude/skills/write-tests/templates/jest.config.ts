// TypeScript project. Needs: jest, ts-jest, @types/jest (versions aligned with each other).
// For faster runs you can swap ts-jest for @swc/jest (no type-checking in tests then; keep `tsc --noEmit` in CI).
// Note: Jest loads a .ts config through ts-node (add it as a devDependency), or rename to jest.config.js with a JSDoc type.
import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testPathIgnorePatterns: ['/node_modules/', '/dist/'],
  testMatch: ['**/*.spec.ts', '**/*.test.ts'],
  // NodeNext projects import './x.js' from TS sources; map back to the .ts file for Jest.
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
  clearMocks: true,
  restoreMocks: true,
  coverageProvider: 'v8',
  collectCoverageFrom: ['src/**/*.ts', '!src/**/*.d.ts', '!src/**/index.ts', '!src/main.ts'],
  coverageThreshold: {
    global: { lines: 80, branches: 80, functions: 80, statements: 80 },
  },
};

export default config;
