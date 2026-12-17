// JavaScript project.
// ESM ("type": "module"): run with  node --experimental-vm-modules node_modules/jest/bin/jest.js
// and set `transform: {}` (already below) so Jest doesn't try to Babel-transform native ESM.
/** @type {import('jest').Config} */
const config = {
  testEnvironment: 'node',
  transform: {},
  testPathIgnorePatterns: ['/node_modules/', '/dist/'],
  testMatch: ['**/*.spec.js', '**/*.test.js'],
  clearMocks: true,
  restoreMocks: true,
  coverageProvider: 'v8',
  collectCoverageFrom: ['src/**/*.js', '!src/**/index.js', '!src/server.js'],
  coverageThreshold: {
    global: { lines: 80, branches: 80, functions: 80, statements: 80 },
  },
};

export default config;
