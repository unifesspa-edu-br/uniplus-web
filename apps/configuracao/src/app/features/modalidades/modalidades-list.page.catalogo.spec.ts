import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EdicaoDasModalidades } from './edicao-das-modalidades';
import { AC, BASE, URL, modalidade } from './modalidades-de-teste.testing';
import { PaginaDaListaDeModalidades, V } from './modalidades-list.page.testing';

const LINK = { headers: { Link: `<${URL}?cursor=l2&direction=next>; rel="next"` } };
const TITULO_DO_AVISO = 'Não foi possível carregar todas as modalidades';

describe('ModalidadesListPage com o catálogo inteiro lido à parte', () => {
  let pagina: PaginaDaListaDeModalidades;
  const texto = (): string => pagina.fixture.nativeElement.textContent;
  const consulta = (seletor: string): Element | null =>
    pagina.fixture.nativeElement.querySelector(seletor);
  const refencias = (codigo: string): string | undefined =>
    consulta(`tr[data-codigo="${codigo}"] td[data-label="Referenciada por"]`)?.textContent?.trim();

  async function buscar(termo: string): Promise<void> {
    pagina.component['busca'].set(termo);
    await pagina.propagate();
    pagina.fixture.detectChanges();
  }

  async function tentarNovamente(): Promise<void> {
    const botao = [...pagina.fixture.nativeElement.querySelectorAll('button')].find((b) =>
      (b as HTMLElement).textContent?.includes('Tentar novamente'),
    ) as HTMLButtonElement;
    botao.click();
    await pagina.propagate();
  }

  async function catalogoFalha(): Promise<void> {
    pagina.pedidoDaLista().flush([AC, V], LINK);
    pagina
      .pedidoDoCatalogo()
      .flush(
        { type: 'about:blank', title: 'Indisponível', status: 503, code: 'erro' },
        { status: 503, statusText: 'Falha' },
      );
    pagina.flushFatos();
    await pagina.propagate();
    pagina.fixture.detectChanges();
  }

  beforeEach(() => {
    pagina = new PaginaDaListaDeModalidades();
  });

  afterEach(() => {
    pagina.verificar();
  });

  it('a busca antes do catálogo chegar mostra "carregando", sem vazio nem total', async () => {
    pagina.pedidoDaLista().flush([AC, V]);
    pagina.flushFatos();
    await buscar('zzz');
    expect(texto()).toContain('Carregando todas as modalidades para a busca…');
    expect(consulta('ui-empty-state')).toBeNull();
    expect(consulta('.list-count')).toBeNull();
    expect(consulta('table')).toBeNull();
    expect((consulta('input') as HTMLInputElement).disabled).toBe(false);
    pagina.pedidoDoCatalogo().flush([AC, V]);
  });

  it('enquanto o catálogo não chega, "Referenciada por" não diz "Nenhuma"', async () => {
    pagina.pedidoDaLista().flush([AC, V]);
    pagina.flushFatos();
    await pagina.propagate();
    pagina.fixture.detectChanges();
    expect(refencias('AC')).toBe('Carregando…');
    pagina.pedidoDoCatalogo().flush([AC, V]);
    await pagina.propagate();
    pagina.fixture.detectChanges();
    expect(refencias('AC')).toBe('V — Modalidade de teste V');
  });

  it('com o catálogo falho a lista funciona, o aviso aparece e nenhuma célula diz "Nenhuma"', async () => {
    await catalogoFalha();
    expect(texto()).toContain(TITULO_DO_AVISO);
    expect(consulta('table')).not.toBeNull();
    expect(refencias('AC')).toBe('Não carregado');
    expect(texto()).not.toContain('Nenhuma');
  });

  it('"Tentar novamente" lê só o catálogo e devolve as referências', async () => {
    await catalogoFalha();
    await tentarNovamente();
    pagina.pedidoDoCatalogo().flush([AC, V]);
    await pagina.propagate();
    pagina.fixture.detectChanges();
    expect(texto()).not.toContain(TITULO_DO_AVISO);
    expect(refencias('AC')).toBe('V — Modalidade de teste V');
  });

  it('a busca com o catálogo falho mostra o aviso sem linhas e recupera', async () => {
    await catalogoFalha();
    await buscar('V');
    expect(texto()).toContain(TITULO_DO_AVISO);
    expect(consulta('table')).toBeNull();
    expect(consulta('ui-empty-state')).toBeNull();
    await tentarNovamente();
    pagina.pedidoDoCatalogo().flush([AC, V]);
    await pagina.propagate();
    pagina.fixture.detectChanges();
    expect(consulta('table')).not.toBeNull();
  });

  it('o pré-bloqueio da remoção não é liberado com o catálogo falho', async () => {
    await catalogoFalha();
    pagina.component['pedirRemocao'](AC);
    expect(pagina.component['referenciasReversas']()).toBeNull();
    expect(pagina.component['remocaoBloqueada']()).toBe(false);
  });

  it('o pager some com a busca e volta, na mesma página, sem nova leitura da lista', async () => {
    pagina.pedidoDaLista().flush([AC], LINK);
    pagina.pedidoDoCatalogo().flush([AC, V]);
    pagina.flushFatos();
    await pagina.propagate();
    pagina.fixture.detectChanges();
    expect(consulta('ui-pager')).not.toBeNull();
    await buscar('V');
    expect(consulta('ui-pager')).toBeNull();
    expect(pagina.component['visao']().linhas.map((m) => m.codigo)).toEqual(['V']);
    await buscar('');
    expect(consulta('ui-pager')).not.toBeNull();
    expect(pagina.component['visao']().linhas.map((m) => m.codigo)).toEqual(['AC']);
  });

  it('depois de remover, o catálogo e a lista são lidos de novo', async () => {
    const livre = modalidade({ id: 'id-livre', codigo: 'LIV', nome: 'Modalidade livre' });
    await pagina.flushLista([livre]);
    pagina.fixture.debugElement.injector.get(EdicaoDasModalidades).remover(livre);
    pagina.controller
      .expectOne(`${BASE}/api/configuracao/admin/modalidades/${livre.id}`)
      .flush(null, { status: 204, statusText: 'No Content' });
    await pagina.propagate();
    pagina.pedidoDoCatalogo().flush([]);
    pagina.pedidoDaLista().flush([]);
    await pagina.propagate();
    expect(pagina.component['visao']().linhas).toEqual([]);
  });
});
