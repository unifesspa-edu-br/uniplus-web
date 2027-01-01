import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { DocumentoCorrigidoGuardado } from './documento-corrigido-guardado';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { RascunhoImportadoPage } from './rascunho-importado.page';
import { signal } from '@angular/core';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { EnvioDoEdital } from '../wizard/shared/envio-do-edital.service';
import { PublicacaoDoProcesso } from '../wizard/passos/revisao/servicos/publicacao-do-processo.service';
import { RecusasDaPublicacao } from '../wizard/shared/recusas/recusas-da-publicacao.service';
import { vi } from 'vitest';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { CatalogoDeFases } from '../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { ProntidaoDaPublicacao } from '../wizard/passos/revisao/prontidao-da-publicacao.service';
import { ConferenciaDaPublicacao } from '../wizard/passos/revisao/servicos/conferencia-da-publicacao.service';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';

export function provedoresDaPagina(validar: ReturnType<typeof vi.fn> = vi.fn(), carregando = true) {
  return [
    DocumentoCorrigidoGuardado,
    { provide: RascunhosDeProcessosSeletivosApi, useValue: { excluir: vi.fn() } },
    provedorDoStore(),
    ...provedoresDaPublicacao(),
    provedorDoCatalogo(carregando),
    provedorDaProntidao(),
    provedorDaConferencia(validar),
    provedorDasOperacoes(),
  ];
}

function provedorDasOperacoes() {
  return {
    provide: OperacoesDePublicacaoDoRascunho,
    useValue: {
      falhaEstrutural: signal(null),
      falhaLegal: signal(null),
      problemaDaPublicacao: signal(null),
      aguardaConfirmacao: signal(false),
      envio: signal({ tipo: 'nao-enviada' }),
      esquecerEnvio: vi.fn(),
    },
  };
}

function provedorDoStore() {
  return { provide: ProcessoSeletivoStore, useValue: storeSimulado() };
}

function draftSimulado() {
  return { identificacao: { uploads: [] }, cronograma: {}, publicacao: { ato: {}, anexos: [] } };
}

function storeSimulado() {
  return {
    processoSeletivoId: signal(null),
    geracao: signal(0),
    salvando: signal(false),
    operacaoEmAndamento: signal(false),
    reset: vi.fn(),
    totalDePassos: 10,
    goTo: vi.fn(),
    draft: draftSimulado,
    processoForaDeRascunho: signal(false),
    patchSection: vi.fn(),
  };
}

function provedorDoCatalogo(carregando: boolean) {
  return {
    provide: CatalogoDeFases,
    useValue: {
      fases: signal([]),
      problemas: signal([]),
      carregando: signal(carregando),
      erro: signal(null),
      carregar: vi.fn(),
      recarregar: vi.fn(),
    },
  };
}

function provedoresDaPublicacao() {
  return [
    { provide: PermissoesService, useValue: { tem: () => false } },
    { provide: EnvioDoEdital, useValue: {} },
    { provide: PublicacaoDoProcesso, useValue: {} },
    { provide: RecusasDaPublicacao, useValue: {} },
  ];
}

function provedorDaProntidao() {
  return {
    provide: ProntidaoDaPublicacao,
    useValue: { erro: signal(null), carregando: signal(false), recarregar: vi.fn() },
  };
}

function provedorDaConferencia(validar: ReturnType<typeof vi.fn>) {
  return {
    provide: ConferenciaDaPublicacao,
    useValue: {
      gruposEstruturais: signal(null),
      atualizar: vi.fn(),
      dataReferenciaLegal: vi.fn(),
      validar,
    },
  };
}

export function montarPagina(estado: unknown) {
  configurarRota();
  configurarLeituraDaPagina(estado);
  const tela = TestBed.createComponent(RascunhoImportadoPage);
  document.body.append(tela.nativeElement);
  tela.detectChanges();
  return tela;
}

export function configurarRota() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'exemplo' })) } },
    ],
  });
}

export function simularLeitura(estado: unknown) {
  const idDoRascunho = signal<string | null>(null);
  return {
    provide: RascunhoAbertoService,
    useValue: {
      estado,
      idDoRascunho,
      carregar: vi.fn((id: string) => idDoRascunho.set(id)),
      revisaoDivergente: signal(false),
      atualizando: signal(false),
      registrarRecusa: vi.fn(),
    },
  };
}

function configurarLeituraDaPagina(estado: unknown) {
  TestBed.overrideComponent(RascunhoImportadoPage, {
    set: {
      providers: [...provedoresDaPagina(), simularLeitura(estado)],
    },
  });
}

/** A página com uma rota que o teste pode trocar, para simular a mudança de processo. */
export function montarPaginaTrocandoDeProcesso(estado: unknown) {
  const parametros = new BehaviorSubject(convertToParamMap({ id: 'exemplo' }));
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { paramMap: parametros } }],
  });
  TestBed.overrideComponent(RascunhoImportadoPage, {
    set: { providers: [...provedoresDaPagina(), simularLeitura(estado)] },
  });
  const tela = TestBed.createComponent(RascunhoImportadoPage);
  document.body.append(tela.nativeElement);
  tela.detectChanges();
  return { tela, trocarPara: (id: string) => parametros.next(convertToParamMap({ id })) };
}
