import { describe, expect, it } from 'vitest';
import { orientacaoDoAviso } from './orientacao-do-aviso-de-edicao';
import type { AvisoDeEdicao } from './tipos-das-edicoes-nao-salvas';

describe('orientação das alterações não mantidas', () => {
  it('explica quando a segunda opção deixou de ser permitida', () => {
    const aviso: AvisoDeEdicao = {
      formularioCodigo: null,
      codigo: 'ofertaCursoSegundaOpcaoId',
      rotulo: '2ª opção',
      motivo: 'segunda-opcao-indisponivel',
      tipo: 'curso',
    };
    expect(orientacaoDoAviso(aviso)).toBe('Agora é possível escolher só um curso.');
  });

  it.each([
    ['resposta', 'A pergunta mudou. Responda novamente.'],
    ['termo', 'O termo mudou. Leia o novo texto e escolha se aceita.'],
    ['grupo', 'O grupo mudou. Confira e preencha novamente.'],
    ['curso', 'Esta opção de curso não está mais disponível. Escolha outra opção disponível.'],
  ] as const)('orienta o candidato sobre %s', (tipo, texto) => {
    const aviso: AvisoDeEdicao = {
      formularioCodigo: 'INSCRICAO',
      codigo: 'X',
      rotulo: 'X',
      motivo: 'mudou',
      tipo,
    };
    expect(orientacaoDoAviso(aviso)).toBe(texto);
  });
});
