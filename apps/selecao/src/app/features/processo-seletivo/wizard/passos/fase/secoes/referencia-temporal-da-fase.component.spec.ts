import { ReferenciaTipoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { comoComandoDeFase } from '../../cronograma/cronograma-para-comando';
import { ID_HOMOLOGACAO } from '../fase.testing';
import { usarFase, type ContextoDaFase } from '../fase-passo.testing';
import {
  abrirComReferencia,
  campoDaReferencia,
  escolher,
  faseAbertaNoRascunho,
} from './referencia-temporal-da-fase.testing';

const DA_HABILITACAO = {
  tipo: ReferenciaTipoCodigo.INICIO_FASE,
  data: null,
  tipoFaseId: ID_HOMOLOGACAO,
};

describe('ReferenciaTemporalDaFaseComponent: edição', () => {
  let tela: ContextoDaFase;

  usarFase((contexto) => {
    tela = contexto;
  });

  const referenciaGravada = () => faseAbertaNoRascunho(tela).referenciaTemporalDosDados ?? null;
  const forma = () => campoDaReferencia<HTMLSelectElement>(tela, 'tipo');

  it('sem data própria, o campo mostra que usa a data do processo', () => {
    abrirComReferencia(tela);

    expect(forma().selectedOptions[0]?.textContent?.trim()).toBe(
      'Usar a data de referência do processo',
    );
    expect(tela.nativo.querySelector('#fase-AVALIACAO-referencia-fase')).toBeNull();
    expect(tela.nativo.querySelector('#fase-AVALIACAO-referencia-data')).toBeNull();
  });

  it('declara o fim das inscrições, sem data nem fase', () => {
    abrirComReferencia(tela);

    escolher(tela, 'tipo', ReferenciaTipoCodigo.FIM_INSCRICAO);

    expect(referenciaGravada()).toEqual({
      tipo: ReferenciaTipoCodigo.FIM_INSCRICAO,
      data: null,
      tipoFaseId: null,
    });
  });

  it('declara o início de uma fase, escolhida entre as do cronograma', () => {
    abrirComReferencia(tela);

    escolher(tela, 'tipo', ReferenciaTipoCodigo.INICIO_FASE);
    const opcoes = Array.from(campoDaReferencia<HTMLSelectElement>(tela, 'fase').options);
    escolher(tela, 'fase', ID_HOMOLOGACAO);

    expect(opcoes.map((opcao) => opcao.textContent?.trim())).toEqual([
      'Escolha a fase',
      '1. Avaliação',
      '2. Homologação das inscrições',
    ]);
    expect(referenciaGravada()).toEqual(DA_HABILITACAO);
  });

  it('declara o fim de uma fase e mantém a fase ao trocar de início para fim', () => {
    abrirComReferencia(tela, DA_HABILITACAO);

    escolher(tela, 'tipo', ReferenciaTipoCodigo.FIM_FASE);

    expect(referenciaGravada()).toEqual({ ...DA_HABILITACAO, tipo: ReferenciaTipoCodigo.FIM_FASE });
  });

  it('declara uma data específica e descarta a fase que não usa mais', () => {
    abrirComReferencia(tela, DA_HABILITACAO);

    escolher(tela, 'tipo', ReferenciaTipoCodigo.DATA_ESPECIFICA);
    escolher(tela, 'data', '2027-03-15');

    expect(referenciaGravada()).toEqual({
      tipo: ReferenciaTipoCodigo.DATA_ESPECIFICA,
      data: '2027-03-15',
      tipoFaseId: null,
    });
  });

  it('voltar a usar a data do processo tira a data da fase e do que se grava', () => {
    abrirComReferencia(tela, DA_HABILITACAO);

    escolher(tela, 'tipo', '');

    expect(referenciaGravada()).toBeNull();
    expect(comoComandoDeFase(faseAbertaNoRascunho(tela))).not.toHaveProperty(
      'referenciaTemporalDosDados',
    );
  });

  it('alterar outra parte da fase grava a data igual à lida', () => {
    abrirComReferencia(tela, DA_HABILITACAO);

    tela.componente.formulario()?.controls.fim.setValue('2026-03-20T18:00:00-03:00');

    expect(faseAbertaNoRascunho(tela).fim).toBe('2026-03-20T18:00:00-03:00');
    expect(comoComandoDeFase(faseAbertaNoRascunho(tela)).referenciaTemporalDosDados).toEqual(
      DA_HABILITACAO,
    );
  });

  it('a fase citada que saiu do cronograma segue escolhida e é gravada como veio', () => {
    const foraDoCronograma = { ...DA_HABILITACAO, tipoFaseId: 'fase-fora-do-cronograma' };
    abrirComReferencia(tela, foraDoCronograma);

    const fase = campoDaReferencia<HTMLSelectElement>(tela, 'fase');

    expect(fase.selectedOptions[0]?.textContent?.trim()).toBe('Fase que não está no cronograma');
    expect(referenciaGravada()).toEqual(foraDoCronograma);
  });

  it('a forma que a tela não conhece segue escolhida, sem ser trocada', () => {
    const desconhecida = { tipo: 'OUTRA_FORMA', data: null, tipoFaseId: null };
    abrirComReferencia(tela, desconhecida);

    expect(forma().value).toBe('OUTRA_FORMA');
    expect(referenciaGravada()).toEqual(desconhecida);
  });
});
