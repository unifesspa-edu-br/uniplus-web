import { fileURLToPath } from 'node:url';
import { builtinRules } from 'eslint/use-at-your-own-risk';

const mensagem =
  'Prazo de espera com número solto: dê nome ao prazo e use a constante de @uniplus/shared-e2e ou do apoio do projeto.';

export default {
  basePath: fileURLToPath(new URL('../..', import.meta.url)),
  files: ['apps/*-e2e/**/*.backend.spec.ts'],
  plugins: {
    'prazos-da-api-real': {
      rules: { 'prazo-nomeado': builtinRules.get('no-restricted-syntax') },
    },
  },
  rules: {
    'prazos-da-api-real/prazo-nomeado': [
      'error',
      ...[
        'Property[computed=false]:matches([key.name="timeout"], [key.value="timeout"]) > Literal.value',
        'Property[computed=false]:matches([key.name="timeout"], [key.value="timeout"]) > BinaryExpression.value',
        'Property[computed=false]:matches([key.name="intervals"], [key.value="intervals"]) > ArrayExpression > Literal',
      ].map((selector) => ({ selector, message: mensagem })),
    ],
  },
};
