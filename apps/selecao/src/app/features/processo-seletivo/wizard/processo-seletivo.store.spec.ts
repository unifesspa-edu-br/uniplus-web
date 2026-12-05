import { TestBed } from '@angular/core/testing';
import { detalhe } from '../processo-seletivo.retomada.testing';
import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { ProcessoSeletivoStore } from './processo-seletivo.store';
import { distribuicao } from './passos/vagas/distribuicao-de-vagas.testing';

describe('ProcessoSeletivoStore — ir para a fase do cronograma', () => {
  it('leva ao Cronograma e guarda a fase de destino', () => {
    const store = TestBed.runInInjectionContext(() => new ProcessoSeletivoStore());

    store.irParaFase('MATRICULA');

    expect(store.cronogramaVisivel()).toBe(true);
    expect(store.faseEmFoco()).toBe('MATRICULA');
  });

  it('não guarda a fase quando a navegação é recusada por gravação em curso', () => {
    const store = TestBed.runInInjectionContext(() => new ProcessoSeletivoStore());
    store.travamentoDeOrquestracao.set(true);

    store.irParaFase('MATRICULA');

    expect(store.cronogramaVisivel()).toBe(false);
    expect(store.faseEmFoco()).toBeNull();
  });
});

describe('ProcessoSeletivoStore — progresso', () => {
  it('substitui o conjunto de concluídos em syncCompleted', () => {
    const store = TestBed.runInInjectionContext(() => new ProcessoSeletivoStore());

    store.syncCompleted([0, 3]);
    expect([...store.passosConcluidos()]).toEqual([0, 3]);

    store.syncCompleted([1]);
    expect([...store.passosConcluidos()]).toEqual([1]);
  });
});

describe('ProcessoSeletivoStore — processo fora de rascunho', () => {
  const comStatus = (status: SituacaoDoProcessoSeletivoCodigo) =>
    detalhe({ id: 'p1', situacao: { codigo: status, rotulo: status } });

  it('sem detalhe lido, o processo não está fora de rascunho e a edição segue permitida', () => {
    const store = TestBed.runInInjectionContext(() => new ProcessoSeletivoStore());

    expect(store.processoForaDeRascunho()).toBe(false);
    expect(store.edicaoPermitida()).toBe(true);
  });

  it('o status publicado confirma o processo fora de rascunho e encerra a edição', () => {
    const store = TestBed.runInInjectionContext(() => new ProcessoSeletivoStore());

    store.remoteSnapshot.set(comStatus(SituacaoDoProcessoSeletivoCodigo.PUBLICADO));

    expect(store.processoForaDeRascunho()).toBe(true);
    expect(store.edicaoPermitida()).toBe(false);
  });

  it('a publicação não confirmada bloqueia a edição sem dizer que o processo saiu do rascunho', () => {
    const store = TestBed.runInInjectionContext(() => new ProcessoSeletivoStore());
    store.remoteSnapshot.set(comStatus(SituacaoDoProcessoSeletivoCodigo.RASCUNHO));

    store.publicacaoNaoConfirmada.set(true);

    expect(store.edicaoPermitida()).toBe(false);
    expect(store.processoForaDeRascunho()).toBe(false);
  });
});

describe('ProcessoSeletivoStore — várias seções numa só escrita', () => {
  const escreverCronogramaEDocumentos = (store: ProcessoSeletivoStore): void =>
    store.patchSections({
      cronograma: { ...store.draft().cronograma, algoritmoContagemCodigo: 'NOVO' },
      documentos: { ...store.draft().documentos, emTodasAsFases: ['DOCUMENTO_NOVO'] },
    });

  it('troca as seções informadas e mantém as demais', () => {
    const store = TestBed.runInInjectionContext(() => new ProcessoSeletivoStore());
    const identificacao = store.draft().identificacao;

    escreverCronogramaEDocumentos(store);

    expect(store.draft().cronograma.algoritmoContagemCodigo).toBe('NOVO');
    expect(store.draft().documentos.emTodasAsFases).toEqual(['DOCUMENTO_NOVO']);
    expect(store.draft().identificacao).toBe(identificacao);
  });

  it('não escreve com o processo fora de rascunho', () => {
    const store = TestBed.runInInjectionContext(() => new ProcessoSeletivoStore());
    store.remoteSnapshot.set(
      detalhe({
        id: 'p1',
        situacao: { codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO, rotulo: 'Publicado' },
      }),
    );

    escreverCronogramaEDocumentos(store);

    expect(store.draft().cronograma.algoritmoContagemCodigo).not.toBe('NOVO');
    expect(store.draft().documentos.emTodasAsFases).toEqual([]);
  });
});

describe('modalidades oferecidas', () => {
  it('acompanha as ofertas e preserva a referência quando seu conteúdo não muda', () => {
    const store = TestBed.runInInjectionContext(() => new ProcessoSeletivoStore());
    expect(store.modalidadesOferecidas().codigos).toEqual([]);
    const oferta = distribuicao({
      modalidades: [{ id: '1', codigo: 'AC', nome: 'Ampla concorrência' }],
    });
    store.patchObjectSection('vagas', { ofertas: [oferta] });
    const modalidades = store.modalidadesOferecidas();
    expect(modalidades.codigos).toEqual(['AC']);
    expect(modalidades.rotulos.get('AC')).toBe('AC — Ampla concorrência');
    store.patchObjectSection('vagas', { ofertas: [{ ...oferta }] });
    expect(store.modalidadesOferecidas()).toBe(modalidades);
    store.patchObjectSection('vagas', { ofertas: [] });
    expect(store.modalidadesOferecidas().codigos).toEqual([]);
  });
});
