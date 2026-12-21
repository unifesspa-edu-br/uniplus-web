import { esperarFecharIndisponivel, esperarOperacaoEmCurso } from '@uniplus/shared-testing';
import { FormatoDoTipoDeDocumentoCodigo as Formato } from '@uniplus/shared-data/configuracao';
import { SituacaoDaAprovacaoCodigo } from '@uniplus/shared-data/configuracao';
import {
  ClassificacaoDeProtecaoCodigo,
  HipoteseLegalTratamentoCodigo,
} from '@uniplus/shared-data/configuracao';
import { codigoComRotulo } from '@uniplus/shared-testing/contrato';
import { DecidirProtecaoDoCatalogoRequestDecisao } from '@uniplus/shared-data/configuracao';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  CONFIGURACAO_BASE_PATH,
  type DetalheDaProtecaoDoCatalogoDto,
} from '@uniplus/shared-data/configuracao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EdicaoDaProtecaoDoCatalogo } from './edicao-da-protecao-do-catalogo';
import { ProtecaoDoCatalogoPage } from './protecao-do-catalogo.page';
import { ProtecaoDoCatalogoStore } from './protecao-do-catalogo.store';

const BASE = 'http://localhost:5000';
const URL = `${BASE}/api/configuracao/admin/protecao-do-catalogo`;
const detalhe: DetalheDaProtecaoDoCatalogoDto = {
  tipo: 'TIPO_DOCUMENTO',
  id: '01960000-0000-7000-0000-0000000000d2',
  codigo: 'LAUDO_MEDICO_COMPLEMENTAR',
  nome: 'Laudo médico complementar',
  classificacaoProtecao: codigoComRotulo(ClassificacaoDeProtecaoCodigo.INTERNO, 'Interno'),
  finalidadeTratamento: 'Conferir o laudo.',
  hipoteseLegal: codigoComRotulo(
    HipoteseLegalTratamentoCodigo.EXECUCAO_POLITICAS_PUBLICAS,
    'Execução de políticas públicas',
  ),
  aprovacao: {
    situacao: { codigo: SituacaoDaAprovacaoCodigo.SOLICITADA, rotulo: 'Solicitada' },
    ciclo: 1,
    solicitadaEm: '2026-11-01T12:00:00Z',
    decididaEm: null,
    classificacaoRecomendada: null,
    justificativa: null,
    aceitaEm: null,
    manifestadaEm: null,
    manifestacaoDesfavoravel: false,
    manifestacoesNoCiclo: 0,
  },
  descricao: 'Laudo complementar.',
  dado: null,
  tipoDocumento: {
    categoria: 'SAUDE',
    formatosAceitos: [Formato.PDF],
    tamanhoMaximoBytes: 10 * 1024 * 1024,
    tamanhoMaximoFormatado: '10 MB',
  },
  atos: [],
  manifestacoesVigentes: [],
};

describe('ProtecaoDoCatalogoPage — escritas pela interface', () => {
  let fixture: ComponentFixture<ProtecaoDoCatalogoPage>;
  let edicao: EdicaoDaProtecaoDoCatalogo;
  let store: ProtecaoDoCatalogoStore;
  let controller: HttpTestingController;
  let appRef: ApplicationRef;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ProtecaoDoCatalogoPage],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
        { provide: PermissoesService, useValue: { tem: () => true, temAlguma: () => true } },
      ],
    });
    fixture = TestBed.createComponent(ProtecaoDoCatalogoPage);
    edicao = fixture.debugElement.injector.get(EdicaoDaProtecaoDoCatalogo);
    store = fixture.debugElement.injector.get(ProtecaoDoCatalogoStore);
    controller = TestBed.inject(HttpTestingController);
    appRef = TestBed.inject(ApplicationRef);
    fixture.detectChanges();
    controller.expectOne((r) => r.url === URL).flush([detalhe]);
    await propagar();
  });

  afterEach(() => {
    controller
      .match((r) => r.url === `${BASE}/api/configuracao/categorias-documento`)
      .forEach((r) => r.flush([]));
    controller
      .match((r) => r.url.endsWith('/manifestacoes'))
      .filter((r) => !r.cancelled)
      .forEach((r) => r.flush([]));
    controller.verify();
  });

  async function propagar(): Promise<void> {
    await Promise.resolve();
    appRef.tick();
    fixture.detectChanges();
  }

  function elemento<T extends HTMLElement>(seletor: string): T {
    const el = fixture.nativeElement.querySelector(seletor) as T | null;
    expect(el, seletor).not.toBeNull();
    return el as T;
  }

  function botao(seletor: string, texto: string): HTMLButtonElement {
    const el = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(seletor),
    ].find((b) => b.textContent?.trim() === texto);
    expect(el, texto).toBeDefined();
    return el as HTMLButtonElement;
  }

  async function abrirDialogo(): Promise<void> {
    elemento<HTMLButtonElement>(`button[aria-label="Ver o detalhe de ${detalhe.nome}"]`).click();
    await propagar();
    controller.expectOne(`${URL}/tipos-documento/${detalhe.id}`).flush(detalhe);
    await propagar();
    botao('dialog[aria-label^="Detalhe do item"] button', 'Devolver').click();
    await propagar();
  }

  function botoesDaDecisao() {
    const raiz = elemento<HTMLDialogElement>('ui-dialog dialog');
    const fechar = elemento<HTMLButtonElement>('ui-dialog button[aria-label="Fechar"]');
    const cancelar = botao('ui-dialog dialog button', 'Cancelar');
    const principal = elemento<HTMLButtonElement>(
      'ui-dialog .uni-dialog__footer .btn:not(.btn--tertiary)',
    );
    return { raiz, fechar, cancelar, principal };
  }

  async function iniciarDecisao() {
    await abrirDialogo();
    edicao.justificativa.setValue('Falta a base legal.');
    botoesDaDecisao().principal.click();
    const pedido = controller.expectOne((r) => r.url === URL && r.method === 'POST');
    await propagar();
    return pedido;
  }

  it('associa os botões ao registro da decisão em andamento', async () => {
    const pedido = await iniciarDecisao();
    const { raiz, fechar, cancelar, principal } = botoesDaDecisao();
    esperarOperacaoEmCurso(raiz, 'Aguarde o registro da decisão terminar.');
    expect(cancelar.hasAttribute('disabled')).toBe(false);
    for (const botao of [cancelar, principal]) {
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      expect(botao.getAttribute('aria-describedby')).toBe(fechar.getAttribute('aria-describedby'));
    }
    expect(principal.getAttribute('aria-busy')).toBe('true');
    pedido.flush(null, { status: 500, statusText: 'Erro' });
    await propagar();
  });

  it('recusa cancelar, Esc e nova decisão durante o envio', async () => {
    const pedido = await iniciarDecisao();
    const { raiz, cancelar, principal } = botoesDaDecisao();
    cancelar.click();
    raiz.dispatchEvent(new Event('cancel', { cancelable: true }));
    principal.click();
    await propagar();
    expect(edicao.decisaoAberta()).toBe(true);
    controller.expectNone((r) => r.url === URL && r.method === 'POST');
    pedido.flush(null, { status: 500, statusText: 'Erro' });
    await propagar();
  });

  it('permite cancelar fora da decisão sem atributos de operação', async () => {
    await abrirDialogo();
    const { fechar, cancelar, principal } = botoesDaDecisao();
    for (const botao of [fechar, cancelar, principal]) {
      for (const atributo of ['aria-disabled', 'aria-busy', 'aria-describedby']) {
        expect(botao.hasAttribute(atributo)).toBe(false);
      }
    }
    cancelar.click();
    await propagar();
    expect(edicao.decisaoAberta()).toBe(false);
  });

  it('durante a decisão conserva os valores, anuncia o envio e bloqueia fechamento e nova ativação', async () => {
    await abrirDialogo();
    const campo = elemento<HTMLTextAreaElement>('cfg-decisao-da-protecao-dialogo textarea');
    campo.value = 'Falta a base legal.';
    campo.dispatchEvent(new Event('input'));
    const confirmar = botao('ui-dialog dialog button', 'Devolver item');
    const confirmarNaEdicao = vi.spyOn(edicao, 'confirmarDecisao');
    confirmar.focus();
    confirmar.click();
    const post = controller.expectOne((r) => r.url === URL && r.method === 'POST');
    await propagar();

    expect(edicao.decidindo()).toBe(true);
    expect(campo.matches(':disabled')).toBe(true);
    expect(campo.value).toBe('Falta a base legal.');
    expect(confirmar.getAttribute('aria-disabled')).toBe('true');
    expect(confirmar.getAttribute('aria-busy')).toBe('true');
    expect(document.activeElement).toBe(confirmar);
    esperarOperacaoEmCurso(elemento('ui-dialog dialog'), 'Aguarde o registro da decisão terminar.');
    expect(botao('ui-dialog dialog button', 'Cancelar').getAttribute('aria-disabled')).toBe('true');
    const dialogo = elemento<HTMLDialogElement>('ui-dialog dialog');
    const fechar = elemento<HTMLButtonElement>('ui-dialog button[aria-label="Fechar"]');
    esperarFecharIndisponivel(dialogo);
    fechar.click();
    dialogo.dispatchEvent(new Event('cancel', { cancelable: true }));
    confirmar.click();
    await propagar();
    expect(edicao.decisaoAberta()).toBe(true);
    expect(confirmarNaEdicao).toHaveBeenCalledTimes(1);
    controller.expectNone((r) => r.url === URL && r.method === 'POST');

    post.flush(null, { status: 204, statusText: 'No Content' });
    await propagar();
    controller.expectOne((r) => r.url === URL && r.method === 'GET').flush([]);
    await propagar();
    expect(edicao.decidindo()).toBe(false);
    expect(edicao.decisaoAberta()).toBe(false);
    expect(edicao.detalheAberto()).toBe(false);
  });

  it('a classe de edição recusa decisões concorrentes e fechamento durante a gravação', async () => {
    await abrirDialogo();
    edicao.justificativa.setValue('Falta a base legal.');
    edicao.confirmarDecisao();
    const post = controller.expectOne((r) => r.url === URL && r.method === 'POST');
    edicao.confirmarDecisao();
    edicao.aprovar();
    edicao.abrirDetalhe(detalhe);
    edicao.fecharDecisao();
    edicao.fecharDetalhe();
    expect(edicao.decisaoEmCurso()).toBe(DecidirProtecaoDoCatalogoRequestDecisao.DEVOLUCAO);
    controller.expectNone(`${URL}/tipos-documento/${detalhe.id}`);
    expect(edicao.decisaoAberta()).toBe(true);
    expect(edicao.detalheAberto()).toBe(true);
    controller.expectNone((r) => r.url === URL && r.method === 'POST');
    post.flush(null, { status: 204, statusText: 'No Content' });
    await propagar();
    controller.expectOne((r) => r.url === URL && r.method === 'GET').flush([]);
    await propagar();
  });

  it('recusa justificativa vazia e leva o foco ao campo com erro', async () => {
    await abrirDialogo();
    const confirmar = botao('ui-dialog dialog button', 'Devolver item');
    confirmar.focus();
    confirmar.click();
    await propagar();
    await propagar();

    const campo = elemento<HTMLTextAreaElement>('cfg-decisao-da-protecao-dialogo textarea');
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(campo.getAttribute('aria-describedby')).toContain('cfg-justificativa-erro');
    expect(elemento('#cfg-justificativa-erro').textContent).toContain('Informe a justificativa');
    expect(document.activeElement).toBe(campo);
    controller.expectNone((r) => r.url === URL && r.method === 'POST');
  });

  it('leva o foco à justificativa que ultrapassa o limite', async () => {
    await abrirDialogo();
    edicao.justificativa.setValue('a'.repeat(2001));
    await propagar();
    const confirmar = botao('ui-dialog dialog button', 'Devolver item');
    confirmar.focus();
    confirmar.click();
    await propagar();
    await propagar();

    expect(document.activeElement).toBe(elemento('cfg-decisao-da-protecao-dialogo textarea'));
    expect(elemento('#cfg-justificativa-erro').textContent).toContain('até 2.000');
    controller.expectNone((r) => r.url === URL && r.method === 'POST');
  });

  it('descarta a leitura anterior quando outra consulta é iniciada', async () => {
    store.carregar();
    await propagar();
    const antiga = controller.expectOne((r) => r.url === URL && r.method === 'GET');
    store.carregar();
    await propagar();
    expect(antiga.cancelled).toBe(true);
    controller.expectOne((r) => r.url === URL && r.method === 'GET').flush([]);
    await propagar();
    expect(store.itens()).toEqual([]);
  });
});
