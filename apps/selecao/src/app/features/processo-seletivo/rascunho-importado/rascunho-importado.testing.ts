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

export function provedoresDaPagina() {
  return [
    provedorDoStore(),
    ...provedoresDaPublicacao(),
    provedorDoCatalogo(),
    provedorDaProntidao(),
    provedorDaConferencia(),
    provedorDasOperacoes(),
  ];
}

function provedorDasOperacoes() {
  return {
    provide: OperacoesDePublicacaoDoRascunho,
    useValue: {
      falhaEstrutural: signal(null),
      falhaLegal: signal(null),
      aguardaConfirmacao: signal(false),
      envio: signal({ tipo: 'nao-enviada' }),
      esquecerEnvio: () => undefined,
    },
  };
}

function provedorDoStore() {
  return {
    provide: ProcessoSeletivoStore,
    useValue: {
      processoSeletivoId: signal(null),
      publicacaoNaoConfirmada: signal(false),
      totalDePassos: 10,
      goTo: vi.fn(),
      draft: () => ({ cronograma: {}, publicacao: { ato: {}, anexos: [] } }),
      processoForaDeRascunho: signal(false),
      patchSection: vi.fn(),
    },
  };
}

function provedorDoCatalogo() {
  return {
    provide: CatalogoDeFases,
    useValue: {
      fases: signal([]),
      problemas: signal([]),
      carregando: signal(true),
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
    useValue: { erro: signal(null), carregando: signal(false) },
  };
}

function provedorDaConferencia() {
  return {
    provide: ConferenciaDaPublicacao,
    useValue: { gruposEstruturais: signal(null), atualizar: vi.fn() },
  };
}
