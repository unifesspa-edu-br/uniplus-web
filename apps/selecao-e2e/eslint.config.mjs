import playwright from 'eslint-plugin-playwright';
import baseConfig from '../../eslint.config.mjs';

export default [
  playwright.configs['flat/recommended'],
  ...baseConfig,
  {
    files: ['**/*.ts', '**/*.js'],
    rules: {
      // Funções que conferem o resultado: sem declará-las, a regra acusa
      // "Test has no assertions" no teste que assere dentro delas.
      'playwright/expect-expect': [
        'warn',
        { assertFunctionNames: ['publicarComCiclo', 'conferirCicloDois'] },
      ],
    },
  },
];
