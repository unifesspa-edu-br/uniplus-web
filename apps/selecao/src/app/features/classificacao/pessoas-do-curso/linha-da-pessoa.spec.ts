import { describe, expect, it } from 'vitest';

import { linhaDaPessoa } from './linha-da-pessoa';
import { ELIMINADO_POR_FALTA, VAGA_REMANEJADA, pessoa } from './pessoas-do-calculo.testing';

describe('linhaDaPessoa', () => {
  it('mostra a nota sem o acréscimo só quando houve acréscimo', () => {
    const com = pessoa({ notaFinal: 644.57, notaSemAcrescimo: 560.5, acrescimoAplicado: true });

    expect(linhaDaPessoa(com, null)).toMatchObject({
      nota: '644,57',
      notaSemAcrescimo: '560,5',
    });
    expect(linhaDaPessoa(pessoa(), null).notaSemAcrescimo).toBeNull();
  });

  it('diz qual vaga foi remanejada e por qual modalidade foi ocupada', () => {
    expect(linhaDaPessoa(VAGA_REMANEJADA, null).vaga).toBe(
      'LB_PCD — Baixa renda, pessoa com deficiência (vaga remanejada, ocupada por ' +
        'LB_PPI — Baixa renda, pretos, pardos e indígenas)',
    );
  });

  it('dá ao eliminado as causas de cada edição, sem posição nem nota', () => {
    expect(linhaDaPessoa(ELIMINADO_POR_FALTA, null)).toMatchObject({
      posicao: 'Sem posição',
      nota: 'Sem nota',
      situacao: 'Eliminada',
      eliminacoes: ['ENEM 2026: Falta em dia de prova'],
    });
  });

  it('explica o zero da Redação que vem da ausência', () => {
    const causa = { codigo: 'MINIMA', rotulo: 'Mínima', descricao: 'Redação abaixo de 400' };
    const ausente = pessoa({
      causasDaEliminacao: [{ edicao: '2025', zeroPorAusencia: true, causas: [causa] }],
    });

    expect(linhaDaPessoa(ausente, null).eliminacoes).toEqual([
      'ENEM 2025: Redação abaixo de 400. O zero da Redação vem da ausência na prova',
    ]);
  });

  it('mostra só a colocação na modalidade escolhida no filtro', () => {
    const emEspera = pessoa({
      colocacoesNaListaDeEspera: [
        { modalidade: { codigo: 'AC', nome: 'Ampla concorrência' }, colocacao: 12 },
        { modalidade: { codigo: 'LB_PPI', nome: 'Baixa renda' }, colocacao: 3 },
      ],
    });

    expect(linhaDaPessoa(emEspera, null).colocacoes).toEqual(['12º em AC', '3º em LB_PPI']);
    expect(linhaDaPessoa(emEspera, 'LB_PPI').colocacoes).toEqual(['3º']);
  });

  it('não chama de não classificado quem a API não diz a situação', () => {
    const semPermissao = pessoa({ situacao: undefined, modalidades: undefined, vaga: undefined });

    expect(linhaDaPessoa(semPermissao, null)).toMatchObject({
      situacao: 'Eliminação: não',
      modalidades: [],
      vaga: null,
    });
  });
});
