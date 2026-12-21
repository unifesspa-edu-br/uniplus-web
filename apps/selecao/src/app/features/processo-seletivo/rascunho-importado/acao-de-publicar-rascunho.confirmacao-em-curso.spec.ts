import { Component, input, output, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { CadastroInicial } from '../wizard/shared/cadastro-inicial.service';
import { CatalogoDeFases } from '../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { ProntidaoDaPublicacao } from '../wizard/passos/revisao/prontidao-da-publicacao.service';
import { ConferenciaDaPublicacao } from '../wizard/passos/revisao/servicos/conferencia-da-publicacao.service';
import { PublicacaoDoProcesso } from '../wizard/passos/revisao/servicos/publicacao-do-processo.service';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { AcaoDePublicarRascunhoComponent } from './acao-de-publicar-rascunho.component';
import { LinkDoProcessoJaCriadoComponent } from './link-do-processo-ja-criado.component';

@Component({ selector: 'sel-dialogo-de-confirmacao-da-publicacao', template: '' })
class DialogoSimulado {
  readonly confirmacao = input<unknown>();
  readonly salvando = input(false);
  readonly cancelar = output<void>();
  readonly confirmar = output<void>();
}

function criarStore() {
  return {
    salvando: signal(false),
    geracao: signal(0),
    processoSeletivoId: signal('exemplo'),
    draft: () => ({
      cronograma: { fases: [] },
      publicacao: {
        numero: '1',
        ato: { tipoAtoCodigo: 'edital' },
        periodoInscricaoInicio: '',
        periodoInscricaoFim: '',
      },
    }),
  };
}

function publicacaoSimulada(
  store: ReturnType<typeof criarStore>,
  aguardaConfirmacao: ReturnType<typeof signal<boolean>>,
) {
  return {
    persistir: async () => {
      store.salvando.set(false);
      aguardaConfirmacao.set(true);
      return { valid: true };
    },
    jaPublicado: signal(false),
  };
}

const provedoresAuxiliares = [
  {
    provide: ConferenciaDaPublicacao,
    useValue: { validar: () => ({ valid: true, messages: [] }) },
  },
  { provide: ProntidaoDaPublicacao, useValue: { tiposAto: () => [] } },
  { provide: CatalogoDeFases, useValue: { fasePorId: () => new Map() } },
  { provide: RascunhosDeProcessosSeletivosApi, useValue: {} },
  { provide: RascunhoAbertoService, useValue: {} },
  { provide: CadastroInicial, useValue: {} },
];

function configurar(
  store: ReturnType<typeof criarStore>,
  aguardaConfirmacao: ReturnType<typeof signal<boolean>>,
  navigate: () => Promise<boolean>,
) {
  TestBed.configureTestingModule({
    providers: [
      { provide: Router, useValue: { navigate } },
      { provide: ProcessoSeletivoStore, useValue: store },
      {
        provide: OperacoesDePublicacaoDoRascunho,
        useValue: operacoesSimuladas(aguardaConfirmacao),
      },
      { provide: PublicacaoDoProcesso, useValue: publicacaoSimulada(store, aguardaConfirmacao) },
      ...provedoresAuxiliares,
    ],
  });
}

function operacoesSimuladas(aguardaConfirmacao: ReturnType<typeof signal<boolean>>) {
  return {
    problemaDaPublicacao: signal(null),
    aguardaConfirmacao,
    envio: () => ({ tipo: 'aceita' }),
  };
}

function abrirDialogo() {
  TestBed.overrideComponent(AcaoDePublicarRascunhoComponent, {
    set: { imports: [DialogoSimulado, LinkDoProcessoJaCriadoComponent, FalhaDaApiComponent] },
  });
  const tela = TestBed.createComponent(AcaoDePublicarRascunhoComponent);
  tela.detectChanges();
  (tela.nativeElement.querySelector('button') as HTMLButtonElement).click();
  tela.detectChanges();
  const dialogo = tela.debugElement.query(By.directive(DialogoSimulado))
    .componentInstance as DialogoSimulado;
  return { tela, dialogo };
}

function prepararJanela() {
  const store = criarStore();
  const aguardaConfirmacao = signal(false);
  let resolverNavegacao!: (valor: boolean) => void;
  const navegacao = new Promise<boolean>((resolve) => {
    resolverNavegacao = resolve;
  });
  const navigate = vi.fn(() => navegacao);
  configurar(store, aguardaConfirmacao, navigate);
  const { tela, dialogo } = abrirDialogo();
  return { store, aguardaConfirmacao, dialogo, tela, resolverNavegacao, navigate };
}

async function montarJanela() {
  const { store, aguardaConfirmacao, dialogo, tela, resolverNavegacao, navigate } =
    prepararJanela();
  store.salvando.set(true);
  dialogo.confirmar.emit();
  await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
  tela.detectChanges();
  return { store, aguardaConfirmacao, dialogo, tela, resolverNavegacao };
}

describe('confirmação da publicação durante a navegação', () => {
  it('o diálogo continua em operação enquanto a página navega', async () => {
    const { store, aguardaConfirmacao, dialogo, resolverNavegacao } = await montarJanela();
    try {
      expect(store.salvando()).toBe(false);
      expect(aguardaConfirmacao()).toBe(true);
      expect(dialogo.salvando()).toBe(true);
    } finally {
      resolverNavegacao(true);
    }
  });

  it('voltar e corrigir não fecha o diálogo enquanto a página navega', async () => {
    const { dialogo, tela, resolverNavegacao } = await montarJanela();
    try {
      expect(dialogo.confirmacao()).toBeTruthy();
      dialogo.cancelar.emit();
      tela.detectChanges();
      expect(dialogo.confirmacao()).toBeTruthy();
    } finally {
      resolverNavegacao(true);
    }
  });
});
