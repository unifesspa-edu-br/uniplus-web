import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDS_DO_MOTIVO_DA_EDICAO } from './editor/motivos-da-edicao-do-processo';
import {
  configurarPagina,
  montarPagina,
  elementoDoMotivo,
  idsRepetidos,
  gravarSemResposta,
  type Montagem,
} from './processo-seletivo.page.testing';
import { ID_DO_MOTIVO_DA_PUBLICACAO } from './rascunho-importado/motivo-da-publicacao-impedida';
import { carregarTela, montarTela } from './rascunho-importado/apoio-da-tela-de-publicacao.testing';
import { RascunhoImportadoPage } from './rascunho-importado/rascunho-importado.page';
import { ProntidaoDaPublicacao } from './wizard/passos/revisao/prontidao-da-publicacao.service';
import { RevisaoPassoComponent } from './wizard/passos/revisao/revisao.component';
import { ProcessoSeletivoStore } from './wizard/processo-seletivo.store';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from './wizard/shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';

function conferirGrupo(pagina: HTMLElement, nome: string, id: string | null): void {
  const grupo = pagina.querySelector<HTMLElement>(`[aria-label="${nome}"]`);
  expect(grupo, `Grupo ${nome}`).not.toBeNull();
  expect(grupo?.getAttribute('aria-describedby')).toBe(id);
  expect(grupo?.querySelector<HTMLInputElement>('input')?.disabled).toBe(true);
}

function conferirPagina(montagem: Montagem, id: string): void {
  montagem.fixture.detectChanges();
  const pagina = montagem.fixture.nativeElement as HTMLElement;
  const motivo = montagem.fixture.debugElement.injector.get(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO);
  expect(motivo()).toBe(id);
  for (const nome of ['Dados do ato', 'Período de inscrição']) conferirGrupo(pagina, nome, id);
  expect(elementoDoMotivo(pagina, id)).not.toBeNull();
  expect(idsRepetidos(pagina)).toEqual([]);
}

function montarRevisao(): Montagem {
  vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  const montagem = montarPagina();
  const revisao = montagem.fixture.debugElement.query(By.directive(RevisaoPassoComponent));
  vi.spyOn(revisao.injector.get(ProntidaoDaPublicacao), 'recarregar').mockResolvedValue();
  montagem.store.processoSeletivoId.set('processo-1');
  montagem.store.goTo(montagem.store.totalDePassos - 1);
  montagem.fixture.detectChanges();
  return montagem;
}

describe('Motivo dos dados do ato na página', () => {
  beforeEach(configurarPagina);

  it('aponta para o motivo presente durante uma ação em andamento', () => {
    const montagem = montarRevisao();
    montagem.store.salvando.set(true);
    expect(montagem.store.operacaoEmAndamento()).toBe(true);
    conferirPagina(montagem, IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento);
  });

  it('aponta para o motivo presente quando a gravação fica sem resposta', async () => {
    const montagem = montarRevisao();
    await gravarSemResposta(montagem);
    conferirPagina(montagem, IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta);
  });

  it('aponta para o motivo presente enquanto a releitura está pendente', () => {
    const montagem = montarRevisao();
    montagem.store.releituraPendente.set(true);
    conferirPagina(montagem, IDS_DO_MOTIVO_DA_EDICAO.leituraPendente);
  });
});

describe('Motivo dos dados do ato no rascunho importado', () => {
  async function preparar() {
    const tela = await montarTela();
    await carregarTela(tela);
    const pagina = tela.fixture.debugElement.query(By.directive(RascunhoImportadoPage));
    return { ...tela, injetor: pagina.injector };
  }

  it('aponta para o motivo presente durante a gravação', async () => {
    const tela = await preparar();
    tela.injetor.get(ProcessoSeletivoStore).salvando.set(true);
    tela.fixture.detectChanges();
    const id = tela.injetor.get(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO)();
    expect(id).toBe(ID_DO_MOTIVO_DA_PUBLICACAO);
    conferirGrupo(tela.elemento, 'Dados do ato', id);
    expect(elementoDoMotivo(tela.elemento, id)).not.toBeNull();
    expect(idsRepetidos(tela.elemento)).toEqual([]);
  });

  it('não descreve os campos quando a página não tem aviso para a razão', async () => {
    const tela = await preparar();
    tela.injetor.get(ProcessoSeletivoStore).releituraPendente.set(true);
    tela.fixture.detectChanges();
    expect(tela.injetor.get(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO)()).toBeNull();
    conferirGrupo(tela.elemento, 'Dados do ato', null);
  });
});
