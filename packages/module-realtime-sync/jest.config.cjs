module.exports = {
  testEnvironment: 'node',
  transform: {
    '^.+\\.(t|j)sx?$': ['ts-jest', { tsconfig: { esModuleInterop: true, module: 'commonjs', target: 'es2019' } }],
  },
  testMatch: ['**/realtimeSync.integration.spec.ts'],
  moduleFileExtensions: ['ts', 'js', 'json'],
};
