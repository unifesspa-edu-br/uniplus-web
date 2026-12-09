import { ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';
import { ESPERA_DA_DIGITACAO_MS } from '@uniplus/shared-ui/components';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CATEGORIAS_URL,
  LISTA,
  COM_PROXIMA_PAGINA,
  Pagina,
  montarPagina,
  problema,
} from './tipos-documento.testing';
import { CATEGORIAS, laudo, rg } from './tipos-documento.exemplos.testing';

describe('Tipos de documento — busca e categoria', () => {
  let p: Pagina;
  beforeEach(() => ligarRelogioControlado());
  afterEach(() => {
    p.encerrar();
    vi.useRealTimers();
  });

  async function selecionar(categoria: string): Promise<void> {
    p.store.filtroCategoria.set(categoria);
    await p.propagar();
  }

  async function paginaSeguinte(): Promise<void> {
    p.store.proximaPagina();
    await p.propagar();
  }

  it('agrupa digitação rápida numa leitura com q', async () => {
    p = await montarPagina([rg]);
    p.store.termoBusca.set('lau');
    await p.propagar();
    await passarOTempo(ESPERA_DA_DIGITACAO_MS - 1);
    p.store.termoBusca.set('laudo');
    await p.propagar();
    await passarOTempo(ESPERA_DA_DIGITACAO_MS - 1);
    p.http.expectNone((r) => r.url === LISTA);
    await passarOTempo(1);
    await p.propagar();
    const req = p.http.expectOne((r) => r.url === LISTA);
    expect(req.request.params.get('q')).toBe('laudo');
    req.flush([laudo]);
    await p.propagar();
    expect(p.store.tipos()).toEqual([laudo]);
  });

  it('reenvia filtros com cursor e reinicia ao mudar busca ou categoria', async () => {
    p = await montarPagina([rg]);
    await selecionar('SAUDE');
    p.http.expectOne((r) => r.url === LISTA).flush([laudo]);
    await p.digitarBusca('laudo');
    const primeira = p.http.expectOne((r) => r.url === LISTA);
    expect(primeira.request.params.get('categoria')).toBe('SAUDE');
    expect(primeira.request.params.get('q')).toBe('laudo');
    primeira.flush([laudo], COM_PROXIMA_PAGINA);
    await p.propagar();
    await paginaSeguinte();
    const seguinte = p.http.expectOne((r) => r.url === LISTA);
    expect(seguinte.request.params.get('cursor')).toBe('abc');
    expect(seguinte.request.params.get('q')).toBe('laudo');
    expect(seguinte.request.params.get('categoria')).toBe('SAUDE');
    expect(seguinte.request.params.has('limit')).toBe(false);
    seguinte.flush([laudo], COM_PROXIMA_PAGINA);
    await p.propagar();
    await p.digitarBusca('medico');
    const busca = p.http.expectOne((r) => r.url === LISTA);
    expect(busca.request.params.has('cursor')).toBe(false);
    expect(busca.request.params.get('q')).toBe('medico');
    busca.flush([laudo], COM_PROXIMA_PAGINA);
    await p.propagar();
    await paginaSeguinte();
    p.http.expectOne((r) => r.url === LISTA).flush([laudo], COM_PROXIMA_PAGINA);
    await p.propagar();
    await selecionar('IDENTIFICACAO');
    const categoria = p.http.expectOne((r) => r.url === LISTA);
    expect(categoria.request.params.has('cursor')).toBe(false);
    expect(categoria.request.params.get('categoria')).toBe('IDENTIFICACAO');
    expect(categoria.request.params.get('q')).toBe('medico');
    categoria.flush([rg]);
    await p.propagar();
    expect(p.store.tipos()).toEqual([rg]);
  });

  it('o chip envia a categoria e apresenta o filtro e a linha retornada', async () => {
    p = await montarPagina([rg, laudo]);
    const chip = [...p.fixture.nativeElement.querySelectorAll('ui-filter-chips button')].find((b) =>
      (b as HTMLElement).textContent?.includes('Saúde'),
    ) as HTMLButtonElement;
    chip.click();
    await p.propagar();
    p.http.expectOne((r) => r.params.get('categoria') === 'SAUDE').flush([laudo]);
    await p.propagar();
    expect(p.fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(p.fixture.nativeElement.querySelector('tbody tr')?.textContent).toContain(
      'LAUDO_MEDICO',
    );
    expect(p.store.filtrosAtivos()).toEqual([{ nome: 'Categoria', valor: 'Saúde' }]);
  });

  it('envia busca por código ou nome', async () => {
    p = await montarPagina([rg, laudo]);
    for (const [busca, resultado] of [
      ['LAUDO', laudo],
      ['registro', rg],
    ] as const) {
      await p.digitarBusca(busca);
      p.http.expectOne((r) => r.params.get('q') === busca).flush([resultado]);
      await p.propagar();
      expect(p.store.tipos()).toEqual([resultado]);
    }
  });

  it('cancela leitura anterior ao trocar categoria', async () => {
    p = await montarPagina([rg]);
    await selecionar('SAUDE');
    const anterior = p.http.expectOne((r) => r.url === LISTA);
    await selecionar('IDENTIFICACAO');
    expect(anterior.cancelled).toBe(true);
    p.http.expectOne((r) => r.params.get('categoria') === 'IDENTIFICACAO').flush([rg]);
    await p.propagar();
    expect(p.store.tipos()).toEqual([rg]);
  });

  it('mostra a recusa 422 da busca', async () => {
    p = await montarPagina([rg]);
    await p.digitarBusca('inválida');
    p.http
      .expectOne((r) => r.params.get('q') === 'inválida')
      .flush(
        ...problema(422, {
          title: 'Busca recusada pela API',
          code: 'uniplus.consulta.busca_muito_longa',
          traceId: 'teste',
        }),
      );
    await p.propagar();
    expect(p.store.mensagemDeErro()).toBe('Busca recusada pela API');
    expect(p.fixture.nativeElement.textContent).toContain('Busca recusada pela API');
  });

  it('limpa busca e categoria e lê sem ambos', async () => {
    p = await montarPagina([rg]);
    await selecionar('SAUDE');
    p.http.expectOne((r) => r.url === LISTA).flush([laudo]);
    await p.digitarBusca('laudo');
    p.http.expectOne((r) => r.url === LISTA).flush([]);
    await p.propagar();
    expect(p.fixture.nativeElement.textContent).toContain('Nenhum tipo de documento encontrado');
    const limpar = [...p.fixture.nativeElement.querySelectorAll('button')].find((b) =>
      (b as HTMLElement).textContent?.includes('Limpar filtros'),
    ) as HTMLButtonElement;
    expect(limpar).toBeTruthy();
    limpar.click();
    await p.propagar();
    p.http.expectOne((r) => r.url === LISTA && !r.params.has('categoria')).flush([]);
    await passarOTempo(ESPERA_DA_DIGITACAO_MS);
    await p.propagar();
    const req = p.http.expectOne((r) => r.url === LISTA);
    expect(req.request.params.has('q')).toBe(false);
    expect(req.request.params.has('categoria')).toBe(false);
    req.flush([rg, laudo]);
    await p.propagar();
    expect(p.store.tipos()).toEqual([rg, laudo]);
    expect(p.fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(2);
  });

  it('preserva seleção enquanto catálogo está pendente ou falha e limpa quando removida', async () => {
    p = await montarPagina([rg]);
    await selecionar('SAUDE');
    p.http.expectOne((r) => r.url === LISTA).flush([laudo]);
    await p.propagar();
    p.store.categorias.recarregar();
    await p.propagar();
    const pendente = p.http.expectOne(CATEGORIAS_URL);
    expect(p.store.filtroCategoria()).toBe('SAUDE');
    p.http.expectNone((r) => r.url === LISTA);
    pendente.flush(...problema(503));
    await p.propagar();
    expect(p.store.filtroCategoria()).toBe('SAUDE');
    p.http.expectNone((r) => r.url === LISTA);
    p.store.categorias.recarregar();
    await p.propagar();
    p.http.expectOne(CATEGORIAS_URL).flush(CATEGORIAS.filter((c) => c.codigo !== 'SAUDE'));
    await p.propagar();
    expect(p.store.filtroCategoria()).toBe('');
    const req = p.http.expectOne((r) => r.url === LISTA);
    expect(req.request.params.has('categoria')).toBe(false);
    req.flush([rg, laudo]);
    await p.propagar();
    expect(p.store.tipos()).toEqual([rg, laudo]);
    expect(p.fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(2);
  });
});
