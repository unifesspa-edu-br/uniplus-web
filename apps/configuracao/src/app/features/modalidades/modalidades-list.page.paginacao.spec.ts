import { NotificationService } from '@uniplus/shared-core/notifications';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AC, URL, modalidade } from './modalidades-de-teste.testing';
import { PaginaDaListaDeModalidades, V } from './modalidades-list.page.testing';
import { ModalidadesStore } from './modalidades.store';

const OUTRA = modalidade({ id: 'id-outra', codigo: 'OUT', nome: 'Modalidade da segunda página' });
const link = (cursor: string, rel: 'next' | 'prev'): { headers: { Link: string } } => ({
  headers: { Link: `<${URL}?cursor=${cursor}&direction=${rel}>; rel="${rel}"` },
});
const pedidoComCursor = (pagina: PaginaDaListaDeModalidades, cursor: string) =>
  pagina.controller.expectOne((r) => r.url === URL && r.params.get('cursor') === cursor);

describe('ModalidadesListPage com a lista paginada', () => {
  let pagina: PaginaDaListaDeModalidades;
  let store: ModalidadesStore;
  const codigos = (): string[] => store.modalidades().map((m) => m.codigo);

  beforeEach(async () => {
    pagina = new PaginaDaListaDeModalidades();
    store = pagina.fixture.debugElement.injector.get(ModalidadesStore);
    pagina.pedidoDaLista().flush([AC, V], link('l2', 'next'));
    pagina.pedidoDoCatalogo().flush([AC, V, OUTRA]);
    pagina.flushFatos();
    await pagina.propagate();
  });

  afterEach(() => {
    pagina.verificar();
  });

  it('pede a primeira página sem cursor e com 50 por vez', () => {
    expect(codigos()).toEqual(['AC', 'V']);
  });

  it('Próximo e Anterior seguem o cabeçalho Link e substituem a página', async () => {
    store.proximaPagina();
    await pagina.propagate();
    const segunda = pedidoComCursor(pagina, 'l2');
    expect(segunda.request.params.get('direction')).toBe('next');
    segunda.flush([OUTRA], link('l1', 'prev'));
    await pagina.propagate();
    expect(codigos()).toEqual(['OUT']);

    store.paginaAnterior();
    await pagina.propagate();
    expect(pedidoComCursor(pagina, 'l1').request.params.get('direction')).toBe('prev');
  });

  it('a falha ao navegar preserva a página que estava na tela', async () => {
    store.proximaPagina();
    await pagina.propagate();
    pedidoComCursor(pagina, 'l2').flush(
      { type: 'about:blank', title: 'Indisponível', status: 503, code: 'erro' },
      { status: 503, statusText: 'Falha' },
    );
    await pagina.propagate();
    expect(codigos()).toEqual(['AC', 'V']);
    expect(store.mensagemDeErro()).toBeTruthy();
  });

  it('cursor recusado volta ao começo e avisa', async () => {
    const info = vi.spyOn(TestBedNotificacoes(pagina), 'info');
    store.proximaPagina();
    await pagina.propagate();
    pedidoComCursor(pagina, 'l2').flush(
      { type: 'about:blank', title: 'Expirado', status: 410, code: 'uniplus.cursor.expirado' },
      { status: 410, statusText: 'Gone', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await pagina.propagate();
    expect(info).toHaveBeenCalled();
    expect(store.mensagemDeErro()).toBeNull();
    pagina.pedidoDaLista().flush([AC]);
    await pagina.propagate();
    expect(codigos()).toEqual(['AC']);
  });
});

function TestBedNotificacoes(pagina: PaginaDaListaDeModalidades): NotificationService {
  return pagina.fixture.debugElement.injector.get(NotificationService);
}
