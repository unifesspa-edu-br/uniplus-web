import { HttpTestingController } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { responderNaturezas } from './vocabularios-da-modalidade.testing';
import { CATALOGO } from './catalogo-de-dados.fixture';
import { EdicaoDasModalidades } from './edicao-das-modalidades';
import { ModalidadesListPage } from './modalidades-list.page';
import { URL_ADMIN, URL_CATALOGO } from './modalidades-de-teste.testing';
import {
  BOTAO_REMOVER,
  botaoComTexto,
  Cena,
  concluirRemocao,
  abrirDialogoDeRemocao,
  confirmarRemocao,
  configurar,
  modalidade,
  pedidoDe,
  raizDe,
  recarregarComFalha,
} from './modalidades.escritas.testing';

describe('Modalidades — remoção pela interface', () => {
  let fixture: ComponentFixture<ModalidadesListPage>;
  let controller: HttpTestingController;
  let edicao: EdicaoDasModalidades;
  let app: ApplicationRef;
  const propagar = async (): Promise<void> => {
    await Promise.resolve();
    app.tick();
    fixture.detectChanges();
  };

  const pedido = (limite: '50' | '100') => pedidoDe(controller, limite);
  const cena = (): Cena => ({ fixture, controller, propagar });

  beforeEach(async () => {
    configurar();
    fixture = TestBed.createComponent(ModalidadesListPage);
    controller = TestBed.inject(HttpTestingController);
    app = TestBed.inject(ApplicationRef);
    edicao = fixture.debugElement.injector.get(EdicaoDasModalidades);
    fixture.detectChanges();
    responderNaturezas(controller);
    pedido('50').flush([modalidade]);
    pedido('100').flush([modalidade]);
    controller.match(URL_CATALOGO).forEach((r) => r.flush(CATALOGO));
    await propagar();
  });
  afterEach(() => controller.verify());

  it('impede tentar novamente enquanto uma remoção está pendente', async () => {
    edicao.remover(modalidade);
    const remocao = controller.expectOne(`${URL_ADMIN}/${modalidade.id}`);
    await recarregarComFalha(cena());
    const retry = botaoComTexto(raizDe(cena()), 'Tentar novamente');
    expect(retry?.getAttribute('aria-disabled')).toBe('true');
    expect(retry?.disabled).toBe(false);
    await concluirRemocao(cena(), remocao);
  });

  it('"Tentar novamente" que dá certo leva o foco, que estava no botão, ao título da lista', async () => {
    await recarregarComFalha(cena());
    const tentar = botaoComTexto(raizDe(cena()), 'Tentar novamente') as HTMLButtonElement;
    tentar.focus();
    tentar.click();
    await propagar();
    pedido('50').flush([modalidade]);
    await propagar();
    await propagar();
    expect(document.activeElement).toBe(raizDe(cena()).querySelector('#cfg-modalidades-title'));
  });

  it('o diálogo de remoção põe os botões direto no rodapé, sem contêiner entre eles', async () => {
    await abrirDialogoDeRemocao(cena());
    const botoes = [
      ...raizDe(cena()).querySelectorAll<HTMLButtonElement>('dialog .uni-dialog__footer > button'),
    ];
    expect(botoes.map((b) => b.textContent?.trim())).toEqual(['Cancelar', 'Remover']);
  });

  it('durante a remoção o diálogo não fecha e anuncia o andamento', async () => {
    const requisicao = await confirmarRemocao(cena());
    const dialogo = raizDe(cena()).querySelector('dialog') as HTMLDialogElement;
    const fechar = dialogo.querySelector<HTMLButtonElement>('button[aria-label="Fechar"]');
    expect(edicao.removendo()).toBe(true);
    expect(fechar?.disabled).toBe(true);
    fechar?.click();
    dialogo.dispatchEvent(new Event('cancel', { cancelable: true }));
    await propagar();
    expect(dialogo.open).toBe(true);
    expect(dialogo.querySelector('[role="status"]')?.textContent).toContain(
      'Removendo a modalidade V — Modalidade de teste V.',
    );
    await concluirRemocao(cena(), requisicao);
  });

  it('durante a remoção a página fica inerte e a ação repetida não envia outro pedido', async () => {
    const requisicao = await confirmarRemocao(cena());
    const raiz = raizDe(cena());
    expect(raiz.querySelector('[data-scope]')?.hasAttribute('inert')).toBe(true);
    expect(raiz.querySelector<HTMLButtonElement>(BOTAO_REMOVER)?.disabled).toBe(true);
    edicao.remover(modalidade);
    controller.expectNone(`${URL_ADMIN}/${modalidade.id}`);
    await concluirRemocao(cena(), requisicao);
  });

  it('a remoção repetida durante a recarga, depois do DELETE, não envia outro pedido', async () => {
    const requisicao = await confirmarRemocao(cena());
    requisicao.flush(null, { status: 204, statusText: 'No Content' });
    await propagar();
    expect(edicao.removendo()).toBe(true);
    edicao.remover(modalidade);
    controller.expectNone(`${URL_ADMIN}/${modalidade.id}`);
    pedido('100').flush([]);
    pedido('50').flush([]);
    await propagar();
  });

  it('mantém a trava até terminar a recarga e então anuncia a remoção', async () => {
    const requisicao = await confirmarRemocao(cena());
    requisicao.flush(null, { status: 204, statusText: 'No Content' });
    await propagar();
    expect(edicao.removendo()).toBe(true);
    pedido('100').flush([]);
    pedido('50').flush([]);
    await propagar();
    expect(edicao.removendo()).toBe(false);
    expect(raizDe(cena()).querySelector('.sr-only[role="status"]')?.textContent).toContain(
      'Modalidade V — Modalidade de teste V removida.',
    );
  });

  describe.each([
    { status: 422, avisa: false },
    { status: 503, avisa: true },
  ])('falha $status na remoção', ({ status, avisa }) => {
    it(`${avisa ? 'avisa por toast' : 'não avisa por toast e mantém a mensagem no diálogo'}`, async () => {
      const toast = vi.spyOn(TestBed.inject(NotificationService), 'errorFromProblem');
      edicao.remover(modalidade);
      controller
        .expectOne(`${URL_ADMIN}/${modalidade.id}`)
        .flush(
          { type: 'about:blank', title: 'Recusada', status, code: 'erro' },
          { status, statusText: 'Erro' },
        );
      await propagar();
      expect(toast).toHaveBeenCalledTimes(avisa ? 1 : 0);
      expect(edicao.mensagemBloqueioServidor()).not.toBeNull();
      expect(edicao.removendo()).toBe(false);
    });
  });
});
