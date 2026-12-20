import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { idsRepetidos } from '../../../../processo-seletivo.page.testing';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { RecusasDoServidorNasFases } from '../../cronograma/servicos/recusas-do-servidor-nas-fases.service';
import { montarFase, proximoPasso, type FaseMontada } from '../fase.testing';
import { sufixoDaRecusaDoRecurso } from '../ids-da-fase';
import { conferirSemPendenciasDosMotivos } from '../motivos/motivos-nos-passos.testing';
import { faseComRegra } from './regra-de-recurso-da-fase.testing';

describe('motivo da indisponibilidade da regra de recurso', () => {
  let tela: FaseMontada;
  const motivo = signal<string | null>(null);
  const prefixo = 'fase-AVALIACAO-';

  beforeEach(async () => {
    motivo.set(null);
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, { useValue: motivo });
    tela = await montarFase();
    tela.comCronograma(faseComRegra());
    tela.detectar();
    const aviso = document.createElement('span');
    aviso.id = 'motivo-da-edicao';
    tela.nativo.append(aviso);
  });
  afterEach(() => conferirSemPendenciasDosMotivos(tela.controller));

  function campo(sufixo: string): HTMLInputElement | HTMLSelectElement {
    const encontrado = tela.nativo.querySelector<HTMLInputElement | HTMLSelectElement>(
      `#${prefixo}${sufixo}`,
    );
    if (!encontrado) throw new Error(`Campo não encontrado: ${sufixo}`);
    return encontrado;
  }

  function parar(): void {
    motivo.set('motivo-da-edicao');
    tela.store.salvando.set(true);
    tela.detectar();
  }

  function publicacaoDoPrazo(): HTMLSelectElement {
    const rotulo = [...tela.nativo.querySelectorAll('label')].find((item) =>
      item.textContent?.includes('Publicação de que o prazo corre'),
    );
    const id = rotulo?.getAttribute('for');
    const select = [...tela.nativo.querySelectorAll('select')].find((item) => item.id === id);
    if (!select) throw new Error('Seletor da publicação do prazo não encontrado');
    expect(tela.nativo.querySelector(`[id="${select.id}-ajuda"]`)).not.toBeNull();
    return select;
  }

  function recusar(nome: string): void {
    const recusa: RecusaDoProblema = {
      campo: `fases[0].regraRecurso.${nome}`,
      codigo: 'uniplus.selecao.codigo_a',
      mensagem: 'Campo recusado.',
      pagina: null,
      ordem: 0,
      identificadores: [],
    };
    TestBed.inject(RecusasDoServidorNasFases).registrar(
      1,
      tela.store.draft().cronograma.fases,
      [recusa],
      () => true,
    );
  }

  it('explica a caixa indisponível e mantém sua ajuda', () => {
    parar();
    expect(campo('admite-recurso').disabled).toBe(true);
    expect(campo('admite-recurso').getAttribute('aria-describedby')).toBe(
      'motivo-da-edicao fase-AVALIACAO-recurso-ajuda',
    );
  });

  it('explica os dois seletores indisponíveis', async () => {
    parar();
    await proximoPasso();
    expect(campo('regra').disabled).toBe(true);
    const publicacao = publicacaoDoPrazo();
    expect(publicacao.disabled).toBe(true);
    expect(campo('regra').getAttribute('aria-describedby')).toBe('motivo-da-edicao');
    expect(publicacao.getAttribute('aria-describedby')).toBe(
      `motivo-da-edicao ${publicacao.id}-ajuda`,
    );
  });

  it('apresenta motivo, recusa e ajuda nessa ordem', () => {
    const publicacao = publicacaoDoPrazo();
    const nomeDoCampo = publicacao.getAttribute('formControlName');
    if (!nomeDoCampo) throw new Error('Nome do campo da publicação não encontrado');
    recusar(nomeDoCampo);
    parar();
    const nomeDaRecusa = `recurso.${publicacao.id.slice(prefixo.length)}`;
    expect(publicacao.getAttribute('aria-describedby')).toBe(
      `motivo-da-edicao ${prefixo}${sufixoDaRecusaDoRecurso(nomeDaRecusa)} ${publicacao.id}-ajuda`,
    );
  });

  it('apresenta o motivo antes do problema local da regra', () => {
    tela.comCronograma(faseComRegra({ regraCodigo: '' }));
    parar();
    expect(campo('regra').getAttribute('aria-describedby')).toBe(
      'motivo-da-edicao fase-AVALIACAO-regra-erro',
    );
  });

  it('não inclui o motivo quando a edição está liberada', () => {
    expect(campo('admite-recurso').getAttribute('aria-describedby')).toBe(
      'fase-AVALIACAO-recurso-ajuda',
    );
    expect(campo('regra').getAttribute('aria-describedby')).toBeNull();
    const publicacao = publicacaoDoPrazo();
    expect(publicacao.getAttribute('aria-describedby')).toBe(`${publicacao.id}-ajuda`);
  });

  it('não repete identificadores na tela com a edição parada', () => {
    parar();
    expect(tela.nativo.querySelectorAll('#motivo-da-edicao')).toHaveLength(1);
    expect(idsRepetidos(tela.nativo)).toEqual([]);
  });
});
