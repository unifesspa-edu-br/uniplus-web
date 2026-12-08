import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { expect, it, vi } from 'vitest';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { CatalogoDeFases } from '../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { ProntidaoDaPublicacao } from '../wizard/passos/revisao/prontidao-da-publicacao.service';
import { ConferenciaDaPublicacao } from '../wizard/passos/revisao/servicos/conferencia-da-publicacao.service';
import { EnvioDoEdital } from '../wizard/shared/envio-do-edital.service';
import { CadastroInicial } from '../wizard/shared/cadastro-inicial.service';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { PublicacaoDoRascunhoComponent } from './publicacao-do-rascunho.component';
import { AcaoDePublicarRascunhoComponent } from './acao-de-publicar-rascunho.component';
import { VisualizacaoDoDocumentoComponent } from './documento/visualizacao-do-documento.component';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { RascunhoImportadoPage } from './rascunho-importado.page';
import { provedoresDaPagina } from './rascunho-importado.testing';

const carregador = vi.hoisted(() => vi.fn());
vi.mock('@uniplus/shared-data/selecao', async (original) => ({
  ...(await original<typeof import('@uniplus/shared-data/selecao')>()),
  carregarEsquemasDoDocumento: carregador,
}));

it('permite tentar novamente o carregamento dos rótulos', async () => {
  carregador
    .mockRejectedValueOnce(new Error('Falha'))
    .mockResolvedValueOnce({ DocumentoDaConfiguracao: {} });
  const estado = signal({ tipo: 'aberto', documento: { formato: 'exemplo', versaoFormato: 1 } });
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: ActivatedRoute,
        useValue: { paramMap: of(convertToParamMap({ id: 'exemplo' })) },
      },
    ],
  });
  TestBed.overrideComponent(RascunhoImportadoPage, {
    set: {
      providers: [
        ...provedoresDaPagina(),
        {
          provide: RascunhoAbertoService,
          useValue: { estado, carregar: vi.fn(), revisaoDivergente: signal(false) },
        },
      ],
    },
  });
  const tela = TestBed.createComponent(RascunhoImportadoPage);
  await tela.whenStable();
  tela.detectChanges();
  expect(
    (tela.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent,
  ).toContain('Não foi possível');
  (tela.nativeElement as HTMLElement).querySelector('button')?.click();
  await tela.whenStable();
  tela.detectChanges();
  expect(carregador).toHaveBeenCalledTimes(2);
  expect(
    (tela.nativeElement as HTMLElement).querySelector('sel-visualizacao-do-documento'),
  ).not.toBeNull();
});

function provedorDoStoreParaPublicacao() {
  return {
    provide: ProcessoSeletivoStore,
    useValue: {
      processoSeletivoId: signal(null),
      totalDePassos: 10,
      goTo: vi.fn(),
      draft: () => ({ cronograma: {}, publicacao: { ato: {}, anexos: [] } }),
      processoForaDeRascunho: signal(false),
      patchSection: vi.fn(),
      salvando: signal(false),
      publicacaoNaoConfirmada: signal(false),
    },
  };
}

function provedoresParaPublicacao(validar: ReturnType<typeof vi.fn>) {
  return [
    ...provedoresDosServicos(),
    provedorDasOperacoes(),
    provedorDoStoreParaPublicacao(),
    provedorDoCatalogo(),
    provedorDaConferencia(validar),
    {
      provide: ProntidaoDaPublicacao,
      useValue: { erro: signal(null), carregando: signal(false), recarregar: vi.fn() },
    },
  ];
}

function provedoresDosServicos() {
  return [
    { provide: PermissoesService, useValue: { tem: () => true } },
    { provide: RascunhosDeProcessosSeletivosApi, useValue: {} },
    { provide: CadastroInicial, useValue: {} },
    {
      provide: EnvioDoEdital,
      useValue: { listarDocumentos: vi.fn().mockResolvedValue({ ok: false, status: 403 }) },
    },
  ];
}

function provedorDasOperacoes() {
  return {
    provide: OperacoesDePublicacaoDoRascunho,
    useValue: {
      falhaEstrutural: signal(null),
      falhaLegal: signal(null),
      problemaDaPublicacao: signal(null),
      envio: signal({ tipo: 'nao-enviada' }),
      aguardaConfirmacao: signal(false),
    },
  };
}

function provedorDoCatalogo() {
  return {
    provide: CatalogoDeFases,
    useValue: {
      fases: signal([]),
      problemas: signal([]),
      carregando: signal(false),
      erro: signal(null),
      carregar: vi.fn(),
      recarregar: vi.fn(),
    },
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

function montarPaginaParaPublicacao(validar: ReturnType<typeof vi.fn>) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'exemplo' })) } },
    ],
  });
  configurarProvedoresDaPagina(validar);
  substituirComponentesDeApoio();
  const tela = TestBed.createComponent(RascunhoImportadoPage);
  tela.detectChanges();
  return tela;
}

function configurarProvedoresDaPagina(validar: ReturnType<typeof vi.fn>) {
  const estado = signal({ tipo: 'aberto', documento: { formato: 'exemplo', versaoFormato: 1 } });
  const leitura = {
    provide: RascunhoAbertoService,
    useValue: {
      estado,
      carregar: vi.fn(),
      revisaoDivergente: signal(false),
    },
  };
  TestBed.overrideComponent(RascunhoImportadoPage, {
    set: {
      providers: [...provedoresDaPagina(), ...provedoresParaPublicacao(validar), leitura],
    },
  });
}

function substituirComponentesDeApoio() {
  TestBed.overrideComponent(PublicacaoDoRascunhoComponent, {
    set: {
      imports: [AcaoDePublicarRascunhoComponent],
      template: '<sel-acao-de-publicar-rascunho [impedido]="impedido()" />',
    },
  });
  TestBed.overrideComponent(VisualizacaoDoDocumentoComponent, { set: { template: '' } });
}

function obterBotao(elemento: HTMLElement, seletor: string): HTMLButtonElement {
  const botao = elemento.querySelector<HTMLButtonElement>(seletor);
  if (!botao) throw new Error(`Botão não encontrado: ${seletor}`);
  return botao;
}

function verificarBloqueio(botao: HTMLButtonElement, validar: ReturnType<typeof vi.fn>) {
  expect(botao.disabled).toBe(true);
  botao.click();
  expect(validar).not.toHaveBeenCalled();
}

async function verificarFalhaELiberacao(
  tela: ReturnType<typeof montarPaginaParaPublicacao>,
  botao: HTMLButtonElement,
  validar: ReturnType<typeof vi.fn>,
) {
  await tela.whenStable();
  tela.detectChanges();
  verificarBloqueio(botao, validar);
  const elemento = tela.nativeElement as HTMLElement;
  expect(elemento.textContent).toContain('Recarregue a configuração');
  obterBotao(elemento, 'ui-falha-de-leitura button').click();
  await tela.whenStable();
  tela.detectChanges();
  expect(elemento.querySelector('sel-visualizacao-do-documento')).not.toBeNull();
  expect(botao.disabled).toBe(false);
  botao.click();
  expect(validar).toHaveBeenCalledOnce();
}

it('bloqueia a ação de publicar até a configuração estar disponível', async () => {
  let rejeitar!: (erro: Error) => void;
  carregador.mockReturnValueOnce(new Promise((_, rejeicao) => (rejeitar = rejeicao)));
  carregador.mockResolvedValueOnce({ DocumentoDaConfiguracao: {} });
  const validar = vi.fn(() => ({ valid: false, messages: [] }));
  const tela = montarPaginaParaPublicacao(validar);
  const elemento = tela.nativeElement as HTMLElement;
  const botao = obterBotao(elemento, 'sel-acao-de-publicar-rascunho button');
  verificarBloqueio(botao, validar);
  expect(elemento.textContent).toContain(
    'Aguarde o carregamento da configuração antes de publicar.',
  );
  rejeitar(new Error('Falha'));
  await verificarFalhaELiberacao(tela, botao, validar);
});
