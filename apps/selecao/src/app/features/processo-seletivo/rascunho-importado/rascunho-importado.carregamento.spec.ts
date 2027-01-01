import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, expect, it, type MockInstance, vi } from 'vitest';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import * as selecao from '@uniplus/shared-data/selecao';
import { EnvioDoEdital } from '../wizard/shared/envio-do-edital.service';
import { CadastroInicial } from '../wizard/shared/cadastro-inicial.service';
import { DocumentoCorrigidoGuardado } from './documento-corrigido-guardado';
import { PublicacaoDoRascunhoComponent } from './publicacao-do-rascunho.component';
import { AcaoDePublicarRascunhoComponent } from './acao-de-publicar-rascunho.component';
import { VisualizacaoDoDocumentoComponent } from './documento/visualizacao-do-documento.component';
import { RascunhoImportadoPage } from './rascunho-importado.page';
import {
  configurarRota,
  montarPagina,
  provedoresDaPagina,
  simularLeitura,
} from './rascunho-importado.testing';

let carregador: MockInstance<typeof selecao.carregarEsquemasDoDocumento>;

beforeEach(() => {
  carregador = vi.spyOn(selecao, 'carregarEsquemasDoDocumento');
});
afterEach(() => carregador.mockRestore());

it('permite tentar novamente o carregamento dos rótulos', async () => {
  carregador
    .mockRejectedValueOnce(new Error('Falha'))
    .mockResolvedValueOnce({ DocumentoDaConfiguracao: {} });
  const tela = montarPaginaComRotulos();
  await tela.whenStable();
  tela.detectChanges();
  verificarAlertaDeCarregamento(tela.nativeElement as HTMLElement);
  (tela.nativeElement as HTMLElement).querySelector('button')?.click();
  await tela.whenStable();
  tela.detectChanges();
  expect(carregador).toHaveBeenCalledTimes(2);
  verificarDocumentoExibido(tela.nativeElement as HTMLElement);
});

function verificarDocumentoExibido(elemento: HTMLElement) {
  expect(elemento.querySelector('sel-visualizacao-do-documento')).not.toBeNull();
}

function verificarAlertaDeCarregamento(elemento: HTMLElement) {
  expect(elemento.querySelector('[role="alert"]')?.textContent).toContain('Não foi possível');
}

function montarPaginaComRotulos() {
  const estado = signal({ tipo: 'aberto', documento: { formato: 'exemplo', versaoFormato: 1 } });
  return montarPagina(estado);
}

function provedoresDosServicos() {
  return [
    { provide: PermissoesService, useValue: { tem: () => true } },
    { provide: selecao.RascunhosDeProcessosSeletivosApi, useValue: {} },
    { provide: CadastroInicial, useValue: {} },
    {
      provide: EnvioDoEdital,
      useValue: { listarDocumentos: vi.fn().mockResolvedValue({ ok: false, status: 403 }) },
    },
  ];
}

function montarPaginaParaPublicacao(validar: ReturnType<typeof vi.fn>) {
  configurarRota();
  configurarProvedoresDaPagina(validar);
  substituirComponentesDeApoio();
  const tela = TestBed.createComponent(RascunhoImportadoPage);
  tela.detectChanges();
  return tela;
}

function configurarProvedoresDaPagina(validar: ReturnType<typeof vi.fn>) {
  const estado = signal({ tipo: 'aberto', documento: { formato: 'exemplo', versaoFormato: 1 } });
  TestBed.overrideComponent(RascunhoImportadoPage, {
    set: {
      providers: [
        ...provedoresDaPagina(validar, false),
        ...provedoresDosServicos(),
        simularLeitura(estado),
      ],
    },
  });
}

function substituirComponentesDeApoio() {
  TestBed.overrideComponent(PublicacaoDoRascunhoComponent, {
    set: {
      imports: [AcaoDePublicarRascunhoComponent],
      template: '<sel-acao-de-publicar-rascunho [motivoDoImpedimento]="motivoDoImpedimento()" />',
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
  expect(botao.getAttribute('aria-disabled')).toBe('true');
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

it('impede publicar enquanto o arquivo é lido', async () => {
  carregador.mockResolvedValueOnce({ DocumentoDaConfiguracao: {} });
  const validar = vi.fn(() => ({ valid: false, messages: [] }));
  const tela = montarPaginaParaPublicacao(validar);
  await tela.whenStable();
  tela.debugElement.injector.get(DocumentoCorrigidoGuardado).iniciarLeitura();
  tela.detectChanges();
  const botao = obterBotao(
    tela.nativeElement as HTMLElement,
    'sel-acao-de-publicar-rascunho button',
  );
  verificarBloqueio(botao, validar);
});
