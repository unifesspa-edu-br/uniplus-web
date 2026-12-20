import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { CatalogoDeFases } from '../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { DocumentoCorrigidoGuardado } from './documento-corrigido-guardado';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import {
  ID_DO_MOTIVO_DA_PUBLICACAO,
  IDS_DO_MOTIVO_DA_PUBLICACAO,
  motivoDaPublicacaoImpedida,
} from './motivo-da-publicacao-impedida';

describe('Motivo da publicação impedida', () => {
  it('devolve nulo quando não há impedimento', () => {
    const contexto = montar();
    expect(contexto.motivo()).toBeNull();
  });

  it.each([
    ['configuração', 'configuracao'],
    ['releitura', 'andamento'],
    ['revisão', 'revisao'],
    ['documento', 'andamento'],
    ['catálogo carregando', 'andamento'],
    ['catálogo falhou', 'catalogo'],
    ['fase desconhecida', 'fases'],
    ['gravação', 'andamento'],
    ['envio', 'andamento'],
    ['confirmação', 'confirmacao'],
  ])('identifica %s', (razao, identificador) => {
    const contexto = montar();
    contexto.ativar(razao);
    const ids = { ...IDS_DO_MOTIVO_DA_PUBLICACAO, andamento: ID_DO_MOTIVO_DA_PUBLICACAO };
    expect(contexto.motivo()).toBe(ids[identificador as keyof typeof ids]);
  });

  it('prioriza a primeira razão ativa', () => {
    const contexto = montar();
    contexto.ativar('confirmação');
    contexto.ativar('configuração');
    expect(contexto.motivo()).toBe(IDS_DO_MOTIVO_DA_PUBLICACAO.configuracao);
  });
});

function montar() {
  const esquemas = signal(true),
    fases = signal(false),
    atualizando = signal(false);
  const revisaoDivergente = signal(false),
    lendo = signal(false),
    carregando = signal(false);
  const erro = signal<string | null>(null),
    salvando = signal(false),
    aguardaConfirmacao = signal(false);
  const envio = signal({ tipo: 'nao-enviada' });
  TestBed.configureTestingModule({
    providers: [
      { provide: ProcessoSeletivoStore, useValue: { salvando } },
      { provide: RascunhoAbertoService, useValue: { atualizando, revisaoDivergente } },
      { provide: DocumentoCorrigidoGuardado, useValue: { lendo } },
      { provide: CatalogoDeFases, useValue: { carregando, erro } },
      { provide: OperacoesDePublicacaoDoRascunho, useValue: { envio, aguardaConfirmacao } },
    ],
  });
  const motivo = TestBed.runInInjectionContext(() => motivoDaPublicacaoImpedida(esquemas, fases));
  const acoes: Record<string, () => void> = {
    configuração: () => esquemas.set(false),
    releitura: () => atualizando.set(true),
    revisão: () => revisaoDivergente.set(true),
    documento: () => lendo.set(true),
    'catálogo carregando': () => carregando.set(true),
    'catálogo falhou': () => erro.set('Falha'),
    'fase desconhecida': () => fases.set(true),
    gravação: () => salvando.set(true),
    envio: () => envio.set({ tipo: 'enviando' }),
    confirmação: () => aguardaConfirmacao.set(true),
  };
  return { motivo, ativar: (razao: string) => acoes[razao]() };
}
