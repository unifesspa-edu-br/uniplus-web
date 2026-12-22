import { describe, expect, it } from 'vitest';
import { TipoDeCampoCodigo } from '@uniplus/shared-data/selecao';

import { campoColetado, comCampoColetado } from '../formulario/inscricao-do-candidato.testing';
import { mudouDesdeAPartida, partidaDoRecurso } from './partida-do-recurso';
import {
  ACEITE,
  CLASSIFICACAO,
  FORMULARIO_DO_RECURSO,
  JUSTIFICATIVA,
  TERMO,
  recursoGravado,
} from './recurso.testing';

const COM_MUNICIPIO = comCampoColetado(
  FORMULARIO_DO_RECURSO,
  campoColetado('MUNICIPIO_DA_PROVA', 'Município da prova', TipoDeCampoCodigo.MUNICIPIO),
);

describe('partidaDoRecurso', () => {
  it('sem recurso gravado, parte vazia', () => {
    expect(partidaDoRecurso(FORMULARIO_DO_RECURSO, null, [])).toMatchObject({
      inicial: { respostas: {}, grupos: {} },
      termosAceitos: [],
    });
  });

  it('o município gravado com nome vira o código, e o nome fica à parte', () => {
    const gravado = { codigo: '1504208', rotulo: 'Marabá' };
    const recurso = recursoGravado(1, { respostas: { MUNICIPIO_DA_PROVA: gravado } });

    const partida = partidaDoRecurso(COM_MUNICIPIO, recurso, []);

    expect(partida.inicial.respostas).toEqual({ MUNICIPIO_DA_PROVA: '1504208' });
    expect(partida.municipiosGravados).toEqual({ MUNICIPIO_DA_PROVA: gravado });
    expect(partida.municipiosSemNome).toEqual([]);
  });

  it('o município gravado só com o código entra entre os que faltam nomear', () => {
    const recurso = recursoGravado(1, { respostas: { MUNICIPIO_DA_PROVA: '1504208' } });

    expect(partidaDoRecurso(COM_MUNICIPIO, recurso, []).municipiosSemNome).toEqual(['1504208']);
  });

  it('só os aceites deste formulário voltam marcados', () => {
    const deOutro = { ...ACEITE, formularioCodigo: 'INSCRICAO', codigo: 'OUTRO' };
    const recurso = recursoGravado(1, { aceites: [ACEITE, deOutro] });

    expect(partidaDoRecurso(FORMULARIO_DO_RECURSO, recurso, []).termosAceitos).toEqual([
      TERMO.codigo,
    ]);
  });
});

describe('mudouDesdeAPartida', () => {
  const partida = partidaDoRecurso(FORMULARIO_DO_RECURSO, recursoGravado(1), []);
  const igual = {
    simulacao: { ...partida.inicial, paginasConcluidas: ['QUALQUER'] },
    termosAceitos: partida.termosAceitos,
    decisoesMarcadas: partida.decisoesMarcadas,
  };

  it('andar pelas seções não é mudança', () => {
    expect(mudouDesdeAPartida(partida, igual)).toBe(false);
  });

  it.each([
    ['o texto', { simulacao: { respostas: { [JUSTIFICATIVA]: 'Outro texto.' } } }],
    ['o aceite', { termosAceitos: [] }],
    ['a decisão marcada', { decisoesMarcadas: [CLASSIFICACAO.decisao] }],
  ])('%s diferente é mudança', (_, mudanca) => {
    expect(mudouDesdeAPartida(partida, { ...igual, ...mudanca })).toBe(true);
  });
});
