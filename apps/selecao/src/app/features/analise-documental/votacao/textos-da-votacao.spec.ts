import { SituacaoDaVotacaoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { avisoDoEncerramento, situacaoNaLista } from './textos-da-votacao';

const ABERTA = { codigo: SituacaoDaVotacaoCodigo.ABERTA, rotulo: 'Aberta' } as const;

describe('situação da votação na lista', () => {
  it.each([
    [1, true, 'Falta 1 voto. Você já votou.'],
    [2, false, 'Faltam 2 votos.'],
    [0, true, 'Mínimo de votos alcançado. Você já votou.'],
  ])('com %i por registrar e voto próprio %s', (faltam, euVotei, texto) => {
    expect(situacaoNaLista({ situacao: ABERTA, faltam, euVotei })).toBe(texto);
  });

  it('encerrada a votação, mostra o rótulo que a API manda', () => {
    const situacao = {
      codigo: SituacaoDaVotacaoCodigo.AGUARDA_PARECER,
      rotulo: 'Aguarda o parecer final',
    } as const;

    expect(situacaoNaLista({ situacao, faltam: 0, euVotei: true })).toBe('Aguarda o parecer final');
  });
});

describe('aviso do encerramento', () => {
  it.each([
    ['ausente', {}],
    ['nula', { novaVotacao: null }],
  ])('com a nova votação %s, diz só que foi encerrada', (_, nova) => {
    expect(avisoDoEncerramento({ numeroDaVotacao: 1, ...nova })).toBe('A votação foi encerrada.');
  });
});
