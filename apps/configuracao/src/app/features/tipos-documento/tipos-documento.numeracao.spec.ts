import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ligarRelogioControlado } from '@uniplus/shared-testing';
import type { TipoDocumentoDto } from '@uniplus/shared-data/configuracao';
import { LISTA, Pagina, montarPagina } from './tipos-documento.testing';
import { diploma, laudo, rg } from './tipos-documento.exemplos.testing';

describe('TiposDocumentoPage — leitura', () => {
  let p: Pagina;
  beforeEach(() => ligarRelogioControlado());
  afterEach(() => {
    p.encerrar();
    vi.useRealTimers();
  });

  const linhas = (): HTMLElement[] => [...p.fixture.nativeElement.querySelectorAll('tbody tr')];
  const numeros = (): (string | undefined)[] =>
    linhas().map((linha) =>
      linha.querySelector('td[data-label="Número na página"]')?.textContent?.trim(),
    );
  const chip = (rotulo: string): HTMLButtonElement => {
    const achado = [...p.fixture.nativeElement.querySelectorAll('ui-filter-chips button')].find(
      (botao) => (botao as HTMLElement).textContent?.includes(rotulo),
    );
    expect(achado, rotulo).toBeTruthy();
    return achado as HTMLButtonElement;
  };

  it('numera as linhas na ordem exibida sem alterar os códigos', async () => {
    p = await montarPagina([rg, laudo, diploma]);
    expect(numeros()).toEqual(['1', '2', '3']);
    expect(
      linhas().map((linha) => linha.querySelector('td[data-label="Código"]')?.textContent?.trim()),
    ).toEqual([rg.codigo, laudo.codigo, diploma.codigo]);
  });

  it('dá ao cabeçalho Nº o nome acessível por extenso, igual ao rótulo da célula', async () => {
    p = await montarPagina([rg]);
    const cabecalho = p.elemento<HTMLElement>('thead th[aria-label="Número na página"]');
    expect(cabecalho.textContent?.trim()).toBe('Nº');
    expect(p.elemento<HTMLElement>('td[data-label="Número na página"]').textContent?.trim()).toBe(
      '1',
    );
  });

  const recarregarPrimeiraPagina = async (itens: TipoDocumentoDto[]): Promise<void> => {
    p.store.recarregar();
    await p.propagar();
    const link = '</api/tipos-documento?cursor=abc&direction=next>; rel="next"';
    p.http
      .expectOne((r) => r.url === LISTA && !r.params.has('cursor'))
      .flush(itens, {
        headers: { Link: link },
      });
    await p.propagar();
  };
  const irParaProximaPagina = async (itens: TipoDocumentoDto[]): Promise<void> => {
    p.store.proximaPagina();
    await p.propagar();
    p.http.expectOne((r) => r.params.get('cursor') === 'abc').flush(itens);
    await p.propagar();
  };

  it('reinicia a numeração na próxima página e ao recarregar a primeira', async () => {
    p = await montarPagina([rg, laudo, diploma]);
    await recarregarPrimeiraPagina([rg, laudo, diploma]);
    expect(numeros()).toEqual(['1', '2', '3']);
    await irParaProximaPagina([laudo, diploma]);
    expect(numeros()).toEqual(['1', '2']);
    await recarregarPrimeiraPagina([rg, laudo, diploma]);
    expect(numeros()).toEqual(['1', '2', '3']);
  });

  it('recalcula a numeração ao buscar e limpar a busca', async () => {
    p = await montarPagina([rg, laudo, diploma]);
    await p.digitarBusca('LAUDO');
    p.http.expectOne((r) => r.params.get('q') === 'LAUDO').flush([laudo]);
    await p.propagar();
    expect(numeros()).toEqual(['1']);
    await p.digitarBusca('');
    p.http.expectOne((r) => r.url === LISTA && !r.params.has('q')).flush([rg, laudo, diploma]);
    await p.propagar();
    expect(numeros()).toEqual(['1', '2', '3']);
  });

  it('recalcula a numeração ao filtrar por categoria e escolher Todas', async () => {
    p = await montarPagina([rg, laudo, diploma]);
    chip('Saúde').click();
    await p.propagar();
    p.http.expectOne((r) => r.params.get('categoria') === 'SAUDE').flush([laudo]);
    await p.propagar();
    expect(numeros()).toEqual(['1']);
    chip('Todas').click();
    await p.propagar();
    p.http
      .expectOne((r) => r.url === LISTA && !r.params.has('categoria'))
      .flush([rg, laudo, diploma]);
    await p.propagar();
    expect(numeros()).toEqual(['1', '2', '3']);
  });
});
