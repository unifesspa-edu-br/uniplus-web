import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { idsRepetidos } from '../../../../processo-seletivo.page.testing';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { RecusasDoServidorNasFases } from '../../cronograma/servicos/recusas-do-servidor-nas-fases.service';
import { usarFase, type ContextoDaFase } from '../fase-passo.testing';
import { fase, ID_BANCA_HETERO } from '../fase.testing';

const BANCA = {
  id: null,
  identificadorLocal: 'primeira',
  copiaDoTipo: null,
  tipoBancaId: ID_BANCA_HETERO,
  categoriasDocumentoIds: [],
  consequenciaDaAusencia: null,
  regraDeDeliberacao: null,
};
const RECUSA = {
  campo: 'fases[0].bancasRequeridas[0].categoriasDocumentoIds',
  codigo: 'recusa',
  mensagem: 'Recusado',
  pagina: null,
  ordem: 0,
  identificadores: [],
};

describe('motivo dos candidatos atendidos', () => {
  let tela: ContextoDaFase;
  const motivo = signal<string | null>(null);
  beforeEach(() => {
    motivo.set(null);
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, { useValue: motivo });
  });
  usarFase((contexto) => {
    tela = contexto;
  });

  function abrir(): void {
    tela.comCronograma(
      fase({ bancasRequeridas: [BANCA, { ...BANCA, identificadorLocal: 'segunda' }] }),
    );
    const aviso = document.createElement('span');
    aviso.id = 'motivo-da-edicao';
    tela.nativo.append(aviso);
  }

  function parar(): void {
    motivo.set('motivo-da-edicao');
    tela.store.salvando.set(true);
    tela.detectar();
  }

  function grupos(): HTMLFieldSetElement[] {
    return [...tela.nativo.querySelectorAll('fieldset')].filter(
      (grupo) => grupo.querySelector('legend')?.textContent?.trim() === 'Candidatos atendidos',
    );
  }

  it('descreve as duas bancas durante a gravação', () => {
    abrir();
    parar();
    const gruposDaTela = grupos();
    expect(gruposDaTela).toHaveLength(2);
    for (const grupo of gruposDaTela) {
      expect(grupo.getAttribute('aria-describedby')).toBe('motivo-da-edicao');
      expect(grupo.querySelectorAll('input').length).toBeGreaterThan(0);
      expect([...grupo.querySelectorAll('input')].every((caixa) => caixa.disabled)).toBe(true);
    }
    expect(tela.nativo.querySelectorAll('#motivo-da-edicao')).toHaveLength(1);
    expect(idsRepetidos(tela.nativo)).toEqual([]);
  });

  it('mantém o id da banca existente ao marcar e desmarcar uma categoria', () => {
    tela.comCronograma(fase({ bancasRequeridas: [{ ...BANCA, id: 'banca-existente' }] }));
    const caixa = grupos()[0].querySelector<HTMLInputElement>('input');
    if (!caixa) throw new Error('Categoria não encontrada');
    caixa.click();
    tela.detectar();
    expect(tela.store.draft().cronograma.fases[0].bancasRequeridas[0].id).toBe('banca-existente');
    expect(
      tela.store.draft().cronograma.fases[0].bancasRequeridas[0].categoriasDocumentoIds,
    ).toHaveLength(1);
    caixa.click();
    tela.detectar();
    expect(tela.store.draft().cronograma.fases[0].bancasRequeridas[0]).toMatchObject({
      id: 'banca-existente',
      categoriasDocumentoIds: [],
    });
  });

  it('retira o motivo quando a edição é liberada', () => {
    abrir();
    parar();
    motivo.set(null);
    tela.store.salvando.set(false);
    tela.detectar();
    const gruposDaTela = grupos();
    expect(gruposDaTela).toHaveLength(2);
    for (const grupo of gruposDaTela) {
      expect(grupo.getAttribute('aria-describedby')).toBeNull();
      expect(grupo.querySelectorAll('input').length).toBeGreaterThan(0);
      expect([...grupo.querySelectorAll('input')].every((caixa) => !caixa.disabled)).toBe(true);
    }
  });

  it('mantém a recusa depois do motivo', () => {
    abrir();
    TestBed.inject(RecusasDoServidorNasFases).registrar(
      1,
      tela.store.draft().cronograma.fases,
      [RECUSA],
      () => true,
    );
    parar();
    expect(grupos()[0].getAttribute('aria-describedby')).toBe(
      'motivo-da-edicao fase-AVALIACAO-bancas-primeira-categorias-recusas',
    );
    const recusa = tela.nativo.querySelector('#fase-AVALIACAO-bancas-primeira-categorias-recusas');
    expect(recusa).not.toBeNull();
    expect(recusa?.textContent).toContain('Recusado');
  });

  it('repassa o motivo à lista de bancas', () => {
    abrir();
    parar();
    const lista = tela.nativo.querySelector('sel-lista-de-bancas');
    const tipo = lista?.querySelector('select[id$="-tipo"]');
    const grupo = tipo?.closest('[role=group]');
    const botao = grupo?.querySelector('button');
    expect(botao?.textContent?.trim()).toBe('Acrescentar banca');
    expect(grupo?.getAttribute('aria-describedby')).toBe('motivo-da-edicao');
    expect(botao?.getAttribute('aria-describedby')).toBe('motivo-da-edicao');
    expect(idsRepetidos(tela.nativo)).toEqual([]);
  });

  it('descreve o grupo de deliberação de cada banca', () => {
    abrir();
    parar();
    const regras = tela.nativo.querySelectorAll('sel-regra-de-deliberacao');
    expect(regras).toHaveLength(2);
    for (const regra of regras) {
      const grupo = regra.querySelector('[role="group"]');
      expect(grupo?.getAttribute('aria-describedby')).toBe('motivo-da-edicao');
      for (const campo of regra.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
        'input, select',
      )) {
        expect(campo.disabled).toBe(true);
      }
    }
    expect(tela.nativo.querySelectorAll('#motivo-da-edicao')).toHaveLength(1);
  });
});
