import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { TestBed } from '@angular/core/testing';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  COM_PROXIMA_PAGINA,
  ESCRITA,
  LISTA,
  Pagina,
  TITULO_DA_LISTA,
  criado,
  montarPagina,
  problema,
  sucesso,
} from './tipos-documento.testing';
import { laudo, rg } from './tipos-documento.exemplos.testing';

describe('Tipos de documento — página após salvar', () => {
  let p: Pagina;
  beforeEach(() => ligarRelogioControlado());
  afterEach(() => {
    p.encerrar();
    vi.useRealTimers();
  });

  async function irParaSegundaPagina(): Promise<void> {
    p = await montarPagina([rg]);
    p.store.filtroCategoria.set('SAUDE');
    p.store.aoTrocarLimite(100);
    await p.propagar();
    p.http.expectOne((r) => r.url === LISTA).flush([laudo]);
    await p.digitarBusca('laudo');
    p.http.expectOne((r) => r.url === LISTA).flush([laudo], COM_PROXIMA_PAGINA);
    await p.propagar();
    p.store.proximaPagina();
    await p.propagar();
    p.http.expectOne((r) => r.url === LISTA).flush([laudo]);
    await p.propagar();
  }

  async function salvarEdicao(): Promise<void> {
    await p.abrirEdicao(laudo);
    p.preencher('nome', 'Laudo revisado');
    (await p.enviar(`${ESCRITA}/${laudo.id}`)).flush(...sucesso());
    await p.propagar();
    p.atenderProtecao();
  }

  it('ao editar, relê a página com busca, categoria e limite e mostra o dado atualizado', async () => {
    await irParaSegundaPagina();
    await salvarEdicao();
    const leitura = p.http.expectOne((r) => r.url === LISTA);
    expect(leitura.request.params.get('q')).toBe('laudo');
    expect(leitura.request.params.get('categoria')).toBe('SAUDE');
    expect(leitura.request.params.get('limit')).toBeNull();
    expect(leitura.request.params.get('cursor')).toBe('abc');
    expect(leitura.request.params.get('direction')).toBe('next');
    leitura.flush([{ ...laudo, nome: 'Laudo revisado' }]);
    await p.propagar();
    expect(p.store.limite()).toBe(100);
    expect(p.store.tipos().map((tipo) => tipo.nome)).toEqual(['Laudo revisado']);
  });

  it('ao salvar durante uma busca, cancela a leitura anterior e mostra o dado atualizado', async () => {
    p = await montarPagina([laudo]);
    await p.iniciarBusca('laudo');
    await p.abrirEdicao(laudo);
    p.preencher('nome', 'Laudo revisado');
    const escrita = await p.enviar(`${ESCRITA}/${laudo.id}`);
    await p.esperarBusca();
    const [antiga] = p.http.match((r) => r.url === LISTA);
    expect(antiga.request.params.get('q')).toBe('laudo');
    escrita.flush(...sucesso());
    await p.propagar();
    p.atenderProtecao();
    expect(antiga.cancelled).toBe(true);
    const nova = p.http.expectOne((r) => r.url === LISTA);
    expect(nova.request.params.get('q')).toBe('laudo');
    nova.flush([{ ...laudo, nome: 'Laudo revisado' }]);
    await p.propagar();
    expect(p.fixture.nativeElement.textContent).toContain('Laudo revisado');
    expect(p.edicao.gravando()).toBe(false);
    expect(p.editar(laudo).disabled).toBe(false);
    expect(p.remover(laudo).disabled).toBe(false);
    expect(document.activeElement).toBe(p.editar(laudo));
  });

  it('avisa uma vez quando uma página com cursor fica vazia', async () => {
    await irParaSegundaPagina();
    const aviso = vi.spyOn(TestBed.inject(NotificationService), 'info');
    await salvarEdicao();
    p.http.expectOne((r) => r.url === LISTA).flush([]);
    await p.propagar();
    p.http.expectOne((r) => r.url === LISTA).flush([laudo]);
    await p.propagar();
    expect(aviso).toHaveBeenCalledOnce();
    expect(aviso).toHaveBeenCalledWith(
      'A página consultada ficou sem itens.',
      'Recarregamos a listagem do começo.',
    );
  });

  it('ao receber página com cursor vazia, volta à primeira mantendo filtros e ocupação até focar o título', async () => {
    await irParaSegundaPagina();
    await salvarEdicao();
    expect(p.store.tipos()).toEqual([laudo]);
    expect(p.editar(laudo).disabled).toBe(true);
    p.http.expectOne((r) => r.url === LISTA).flush([]);
    await p.propagar();
    expect(p.store.carregando()).toBe(true);
    expect(p.edicao.gravando()).toBe(true);
    expect(p.fixture.nativeElement.textContent).not.toContain('Nenhum tipo de documento');
    const primeira = p.http.expectOne((r) => r.url === LISTA);
    expect(primeira.request.params.get('q')).toBe('laudo');
    expect(primeira.request.params.get('categoria')).toBe('SAUDE');
    expect(primeira.request.params.get('limit')).toBe('100');
    expect(primeira.request.params.has('cursor')).toBe(false);
    expect(primeira.request.params.has('direction')).toBe(false);
    primeira.flush([{ ...laudo, id: 'outro', codigo: 'OUTRO_LAUDO', nome: 'Outro laudo' }]);
    await p.propagar();
    expect(p.edicao.gravando()).toBe(false);
    expect(document.activeElement).toBe(p.elemento(TITULO_DA_LISTA));
  });

  it('ao receber a primeira página vazia, não faz outra consulta', async () => {
    p = await montarPagina([laudo]);
    const aviso = vi.spyOn(TestBed.inject(NotificationService), 'info');
    await salvarEdicao();
    p.http.expectOne((r) => r.url === LISTA).flush([]);
    await p.propagar();
    p.http.expectNone((r) => r.url === LISTA);
    expect(p.store.carregando()).toBe(false);
    expect(aviso).not.toHaveBeenCalled();
  });

  it('após falha 500, mantém os itens e libera ações; nova tentativa repete o cursor', async () => {
    await irParaSegundaPagina();
    await salvarEdicao();
    p.http.expectOne((r) => r.url === LISTA).flush(...problema(500));
    await p.propagar();
    expect(p.store.tipos()).toEqual([laudo]);
    expect(p.edicao.gravando()).toBe(false);
    expect(p.editar(laudo).disabled).toBe(false);
    const tentar = p.elemento<HTMLButtonElement>('ui-alert .list-state__retry button');
    tentar.click();
    await p.propagar();
    const leitura = p.http.expectOne((r) => r.url === LISTA);
    expect(leitura.request.params.get('cursor')).toBe('abc');
    expect(leitura.request.params.get('direction')).toBe('next');
    leitura.flush([laudo]);
    await p.propagar();
  });

  it('após cursor expirado, avisa e volta à primeira página liberando as ações', async () => {
    await irParaSegundaPagina();
    const aviso = vi.spyOn(TestBed.inject(NotificationService), 'info');
    await salvarEdicao();
    p.http
      .expectOne((r) => r.url === LISTA)
      .flush(...problema(410, { code: 'uniplus.cursor.expirado' }));
    await p.propagar();
    const primeira = p.http.expectOne((r) => r.url === LISTA);
    expect(primeira.request.params.has('cursor')).toBe(false);
    primeira.flush([laudo]);
    await p.propagar();
    expect(aviso).toHaveBeenCalledWith(
      'A listagem ficou aberta tempo demais e a consulta expirou.',
      'Recarregamos a listagem do começo.',
    );
    expect(p.edicao.gravando()).toBe(false);
    expect(p.editar(laudo).disabled).toBe(false);
  });

  it('após releitura, permite abrir a edição novamente', async () => {
    await irParaSegundaPagina();
    await salvarEdicao();
    await p.recarregarCom([laudo]);
    await p.abrirEdicao(laudo);
    expect(p.edicao.aberto()).toBe(true);
  });

  it('ao criar, volta à primeira página', async () => {
    await irParaSegundaPagina();
    await p.abrirCadastro();
    (await p.enviar(ESCRITA)).flush(...criado());
    await p.propagar();
    const primeira = p.http.expectOne((r) => r.url === LISTA);
    expect(primeira.request.params.has('cursor')).toBe(false);
    primeira.flush([laudo]);
    p.atenderProtecao();
    await p.propagar();
  });
});
