import { signal } from '@angular/core';
import { vi } from 'vitest';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { CatalogoDeFases } from '../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { ProntidaoDaPublicacao } from '../wizard/passos/revisao/prontidao-da-publicacao.service';
import { ConferenciaDaPublicacao } from '../wizard/passos/revisao/servicos/conferencia-da-publicacao.service';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';

export function provedoresDaPagina() {
  return [
    provedorDoStore(),
    provedorDoCatalogo(),
    { provide: ProntidaoDaPublicacao, useValue: { erro: signal(null), carregando: signal(false) } },
    {
      provide: ConferenciaDaPublicacao,
      useValue: { gruposEstruturais: signal(null), atualizar: vi.fn() },
    },
    {
      provide: OperacoesDePublicacaoDoRascunho,
      useValue: { falhaEstrutural: signal(null), falhaLegal: signal(null) },
    },
  ];
}

function provedorDoStore() {
  return {
    provide: ProcessoSeletivoStore,
    useValue: {
      processoSeletivoId: signal(null),
      draft: () => ({ cronograma: {} }),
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
