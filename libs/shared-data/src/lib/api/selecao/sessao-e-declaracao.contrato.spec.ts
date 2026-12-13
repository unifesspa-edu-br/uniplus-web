import { expect, it } from 'vitest';
import type { components } from './schema';

type Banca = components['schemas']['DocumentoDaConfiguracaoBancas'];
const ausenciaDeFormaDaSessaoEmBanca: 'formaDaSessao' extends keyof Banca ? true : false = false;
const ausenciaDeDeclaracaoDeParticipacaoEmBanca: 'declaracaoDeParticipacao' extends keyof Banca
  ? true
  : false = false;

it('mantem a extensao local ate o contrato gerado incluir os campos', () => {
  expect([ausenciaDeFormaDaSessaoEmBanca, ausenciaDeDeclaracaoDeParticipacaoEmBanca]).toEqual([
    false,
    false,
  ]);
});
