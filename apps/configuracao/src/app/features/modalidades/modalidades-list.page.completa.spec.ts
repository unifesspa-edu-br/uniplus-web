import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AC, modalidade } from './modalidades-de-teste.testing';
import { PaginaDaListaDeModalidades } from './modalidades-list.page.testing';
import { COMPOSICOES, NATUREZAS, REGRAS } from './modalidades-tabela.testing';

const RESERVADA = modalidade({ id: 'id-par', codigo: 'PAR', nome: 'Modalidade par' });
const ALTERNATIVA = modalidade({ id: 'id-alt', codigo: 'ALT', nome: 'Modalidade alternativa' });
const RETIRA_DE_AC = modalidade({
  id: 'id-ret',
  codigo: 'RET',
  nome: 'Modalidade retirada',
  naturezaLegal: NATUREZAS.acao,
  composicaoVagas: COMPOSICOES.retirada,
  composicaoOrigem: 'AC',
  remanejamento: { regra: REGRAS.destino, destino: 'AC', par: null, fallback: null },
});
const CRUZADA = modalidade({
  id: 'id-cruz',
  codigo: 'CRU',
  nome: 'Modalidade cruzada',
  remanejamento: { regra: REGRAS.cruzado, destino: null, par: 'PAR', fallback: 'ALT' },
});

describe('ModalidadesListPage com a lista em mais de uma página', () => {
  let pagina: PaginaDaListaDeModalidades;

  const celula = (codigo: string, coluna: string): string | undefined =>
    (
      pagina.fixture.nativeElement.querySelector(
        `tr[data-codigo="${codigo}"] td[data-label="${coluna}"]`,
      ) as HTMLElement
    ).textContent
      ?.replace(/\s+/g, ' ')
      .trim();

  beforeEach(async () => {
    pagina = new PaginaDaListaDeModalidades();
    await pagina.flushEmDuasPaginas([AC, CRUZADA], [RETIRA_DE_AC, RESERVADA, ALTERNATIVA]);
    pagina.fixture.detectChanges();
  });

  afterEach(() => {
    pagina.verificar();
  });

  const codigosDasLinhas = (): string[] => pagina.component['visao']().linhas.map((m) => m.codigo);

  it('sem busca nem filtro, a tabela mostra só a página lida', () => {
    expect(codigosDasLinhas()).toEqual(['AC', 'CRU']);
  });

  it('nomeia o par e a alternativa que estão em outra página', () => {
    expect(celula('CRU', 'Remanejamento')).toBe(
      `${REGRAS.cruzado.rotulo} (PAR — Modalidade par / ALT — Modalidade alternativa)`,
    );
  });

  it('mostra quem referencia uma modalidade da página que está em outra página', () => {
    expect(celula('AC', 'Referenciada por')).toBe('RET — Modalidade retirada');
    expect(celula('CRU', 'Referenciada por')).toBe('Nenhuma');
  });

  it('bloqueia a remoção de modalidade referenciada por outra página', () => {
    pagina.component['pedirRemocao'](AC);
    expect(pagina.component['remocaoBloqueada']()).toBe(true);
    pagina.component['pedirRemocao'](CRUZADA);
    expect(pagina.component['remocaoBloqueada']()).toBe(false);
  });

  it('com busca, os resultados vêm do catálogo, inclusive de outra página', () => {
    pagina.component['busca'].set('ALTERNATIVA');
    expect(codigosDasLinhas()).toEqual(['ALT']);
    expect(pagina.component['visao']().total).toBe(1);
  });

  it('com filtro de natureza, os resultados vêm do catálogo na mesma ordem da lista', () => {
    pagina.component['naturezaSelecionada'].set(NATUREZAS.ampla.codigo);
    expect(codigosDasLinhas()).toEqual(['AC', 'CRU', 'PAR', 'ALT']);
  });

  it('os chips contam pelo catálogo e respondem ao termo da busca', () => {
    pagina.component['naturezaSelecionada'].set(NATUREZAS.acao.codigo);
    const contar = (codigo: string): number | undefined =>
      pagina.component['chipsNatureza']().find((c) => c.value === codigo)?.count;
    expect(contar(NATUREZAS.ampla.codigo)).toBe(4);
    expect(contar(NATUREZAS.acao.codigo)).toBe(1);
    pagina.component['busca'].set('par');
    expect(contar(NATUREZAS.ampla.codigo)).toBe(1);
    expect(contar(NATUREZAS.acao.codigo)).toBe(0);
  });
});
