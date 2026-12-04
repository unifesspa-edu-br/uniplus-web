import nx from '@nx/eslint-plugin';
import baseConfig from '../../eslint.config.mjs';

const fronteiraDeProducao = baseConfig.find(
  (config) => config.ignores && config.rules?.['@nx/enforce-module-boundaries'],
).rules['@nx/enforce-module-boundaries'];

export default [
  ...nx.configs['flat/angular'],
  ...nx.configs['flat/angular-template'],
  ...baseConfig,
  {
    files: [
      '**/versao-do-texto/versao-do-texto.component.ts',
      '**/editor-de-texto-formatado/**/*.ts',
    ],
    rules: {
      '@nx/enforce-module-boundaries': [
        fronteiraDeProducao[0],
        {
          ...fronteiraDeProducao[1],
          allow: [
            ...fronteiraDeProducao[1].allow,
            '^@uniplus/shared-ui/texto-formatado$',
            '^@uniplus/shared-ui/components$',
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.json'],
    rules: {
      '@nx/dependency-checks': [
        'error',
        {
          ignoredFiles: ['{projectRoot}/eslint.config.{js,cjs,mjs,ts,cts,mts}'],
        },
      ],
    },
    languageOptions: {
      parser: await import('jsonc-eslint-parser'),
    },
  },
  {
    files: ['**/*.ts'],
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: 'ui',
          style: 'camelCase',
        },
      ],
      '@angular-eslint/component-selector': [
        'error',
        {
          type: 'element',
          prefix: 'ui',
          style: 'kebab-case',
        },
      ],
    },
  },
  {
    // O seletor desta diretiva é de elemento e classe de propósito: o campo do DS (`.input`) ganha
    // o `title` sem que cada um dos campos dos editores precise declarar um atributo.
    files: ['**/valor-legivel.directive.ts'],
    rules: { '@angular-eslint/directive-selector': 'off' },
  },
  {
    files: ['**/texto-formatado/**/*.ts', '**/editor-de-texto-formatado/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'MemberExpression[property.name=/^(innerHTML|outerHTML|bypassSecurityTrust.*)$/], MemberExpression[property.value=/^(innerHTML|outerHTML|bypassSecurityTrust.*)$/]',
          message: 'Renderize o texto com elementos seguros.',
        },
        {
          selector: 'Property[key.name=/^(innerHTML|outerHTML|bypassSecurityTrust.*)$/]',
          message: 'Renderize o texto com elementos seguros.',
        },
      ],
    },
  },
  {
    files: ['**/texto-formatado/**/*.html', '**/editor-de-texto-formatado/**/*.html'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'BoundAttribute[name=/^(innerHTML|outerHTML)$/]',
          message: 'Renderize o texto com elementos seguros.',
        },
        {
          selector: 'TextAttribute[name=/^(innerHTML|outerHTML)$/]',
          message: 'Renderize o texto com elementos seguros.',
        },
      ],
    },
  },
  {
    files: ['**/texto-formatado/leitura/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['@angular/*'] }],
      'no-restricted-globals': ['error', 'document', 'window'],
    },
  },
  {
    files: ['**/*.html'],
    // Override or add rules here
    rules: {},
  },
];
