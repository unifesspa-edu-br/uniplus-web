import { describe, expect, it } from 'vitest';

import { NOME_DO_PASSO_DA_FORMULA } from '../../processo-seletivo.data';

import {
  componente,
  montarEliminacao,
  prepararClassificacaoLocal,
  store,
} from '../eliminacao/eliminacao.testing';
import { aceitarGravacao, recusarGravacao } from './recusa-da-gravacao.testing';

const CAUSAS = ['Primeira.', 'Segunda.', 'Outra.'].map((message, indice) => ({
  field: indice < 2 ? 'escalaNotaFinal' : 'desconhecido',
  code: message,
  message,
}));
const CAUSA_DO_CORTE = {
  field: 'regrasEliminacao[0].areaCodigo',
  code: 'uniplus.selecao.configuracao_classificacao.corte_em_area_repetido',
  message: 'A mesma área tem mais de um corte.',
};

const naFormula = (campo: string, recusa: string) =>
  `${campo}, no passo ${NOME_DO_PASSO_DA_FORMULA}: ${recusa}`;

describe('recusa da escala da nota final na gravação da classificação', () => {
  montarEliminacao();

  it('a recusa da escala da nota final vai ao campo do passo Fórmula e ao resumo da Eliminação com o nome do passo, e a gravação certa a apaga', async () => {
    prepararClassificacaoLocal();
    store.patchObjectSection('classificacao', { escalaNotaFinal: '0' });
    const codigo = 'uniplus.selecao.configuracao_classificacao.escala_nota_final_invalida';

    const recusada = componente.persistir();
    recusarGravacao({
      title: 'Escala inválida.',
      code: codigo,
      errors: [
        { field: 'escalaNotaFinal', code: codigo, message: 'A escala deve ser maior que zero.' },
      ],
    });

    const resultado = await recusada;
    const esperada = 'A escala deve ser maior que zero.';
    expect(resultado.messages).toEqual([
      naFormula('Escala da nota final', `${esperada} (código ${codigo})`),
    ]);
    expect(store.classificacao.recusaDaEscalaDaNotaFinal()).toBe(esperada);

    store.patchObjectSection('classificacao', { escalaNotaFinal: '100' });
    const aceita = componente.persistir();
    aceitarGravacao();
    await aceita;
    expect(store.classificacao.recusaDaEscalaDaNotaFinal()).toBeNull();
  });

  it('o reenvio limpa a recusa anterior e mostra a causa do corte', async () => {
    prepararClassificacaoLocal();
    store.classificacao.recusaDaEscalaDaNotaFinal.set('Recusa anterior da escala.');

    const gravacao = componente.persistir();
    recusarGravacao({
      title: 'Campos inválidos.',
      code: 'uniplus.selecao.validacao',
      errors: [CAUSA_DO_CORTE],
    });

    const resultado = await gravacao;
    expect(store.classificacao.recusaDaEscalaDaNotaFinal()).toBeNull();
    expect(resultado.messages).toEqual([
      `Regra de eliminação 1: ${CAUSA_DO_CORTE.message} (código ${CAUSA_DO_CORTE.code})`,
    ]);
  });

  it('guarda as duas causas da escala no campo e leva ao resumo da Eliminação as três, sem o título', async () => {
    prepararClassificacaoLocal();
    const gravacao = componente.persistir();
    recusarGravacao({ title: 'Título.', code: 'validacao', errors: CAUSAS });
    const resultado = await gravacao;
    expect(store.classificacao.recusaDaEscalaDaNotaFinal()).toBe('Primeira. Segunda.');
    expect(resultado.messages).toEqual([
      naFormula('Escala da nota final', 'Primeira. (código Primeira.)'),
      naFormula('Escala da nota final', 'Segunda. (código Segunda.)'),
      'Outra. (código Outra.)',
    ]);
  });
});
