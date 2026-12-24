import { TestBed } from '@angular/core/testing';
import type {
  ProdutoPrevistoDto,
  ProdutosPrevistosDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import type { ModoDaPublicacao } from './modo-da-publicacao';
import { PrevistosNoEditalComponent } from './previstos-no-edital.component';
import { ato, botao, fase, item, previstos } from './publicacoes-do-processo.page.testing';

type CodigoDoPapel = NonNullable<ProdutoPrevistoDto['papel']>['codigo'];

const UNIDADE = { origemId: 'u1', sigla: 'CEPS', nome: 'Centro de Processos Seletivos' };

function montar(consulta: ProdutosPrevistosDoProcessoDto, podePublicar = true) {
  const fixture = TestBed.createComponent(PrevistosNoEditalComponent);
  fixture.componentRef.setInput('previstos', {
    consulta,
    camposDeDivulgacao: [],
    nomeDaFase: (codigo: string) => codigo,
  });
  fixture.componentRef.setInput('podeAbrir', true);
  fixture.componentRef.setInput('podePublicar', podePublicar);
  const pedidos: ModoDaPublicacao[] = [];
  fixture.componentInstance.publicar.subscribe((modo) => pedidos.push(modo));
  fixture.detectChanges();
  return { el: fixture.nativeElement as HTMLElement, pedidos };
}

function comFases(...fases: ProdutosPrevistosDoProcessoDto['fases']) {
  return { ...previstos(), fases };
}

function textoDoMotivo(secao: Element): string | undefined {
  const id = secao.getAttribute('aria-describedby');
  return id === null ? undefined : secao.querySelector(`#${id}`)?.textContent?.trim();
}

const secoes = (el: HTMLElement) => Array.from(el.querySelectorAll('section.previstos__grupo'));

const linhas = (el: Element) => Array.from(el.querySelectorAll<HTMLTableRowElement>('tbody tr'));

const botoesDasLinhas = (el: Element) =>
  Array.from(el.querySelectorAll('td[data-label="Ações"] button'), (b) => b.textContent?.trim());

describe('PrevistosNoEditalComponent — papel do resultado', () => {
  it.each([
    ['PRELIMINAR', 'Resultado Preliminar'],
    ['DEFINITIVO', 'Resultado Definitivo'],
  ])('mostra na linha o papel %s', (codigo, texto) => {
    const papel = { codigo: codigo as CodigoDoPapel, rotulo: codigo };

    const { el } = montar(previstos(item('resultado', { papel })));

    expect(el.querySelector('tbody .previstos__detalhe')?.textContent?.trim()).toBe(texto);
  });
});

describe('PrevistosNoEditalComponent — o que cada fase permite', () => {
  const publicado = () => item('publicado', { podePublicar: false, ato: ato('original') });
  const itensDaFase = () => [item('aberto'), publicado()];

  it('não oferece ação às etapas sem fase e diz o motivo', () => {
    const etapa = { id: 'e1', nome: 'Entrevista', ordem: null, produtos: itensDaFase() };

    const { el } = montar({ ...comFases(), etapasSemFase: [etapa] });

    expect(textoDoMotivo(secoes(el)[0])).toBe(
      'Estas etapas não estão ligadas a uma fase, e por isso os documentos delas não podem ser publicados aqui.',
    );
    expect(botoesDasLinhas(el)).toEqual([]);
  });

  it('diz que falta a unidade responsável na fase sem permissão e sem unidade', () => {
    const semUnidade = fase({ temPermissaoParaPublicar: false, produtos: itensDaFase() });

    const { el } = montar(comFases(semUnidade));

    expect(textoDoMotivo(secoes(el)[0])).toBe(
      'A configuração publicada do processo não informa a unidade responsável por esta fase, e por isso os documentos dela não podem ser publicados.',
    );
    expect(el.textContent).not.toContain('Unidade responsável:');
    expect(botoesDasLinhas(el)).toEqual([]);
  });

  it('não deixa só a permissão de publicar agir na fase sem permissão', () => {
    const deOutra = fase({
      temPermissaoParaPublicar: false,
      unidadeResponsavel: UNIDADE,
      produtos: itensDaFase(),
    });

    const { el } = montar(comFases(deOutra), true);

    expect(textoDoMotivo(secoes(el)[0])).toBe(
      'Você não tem permissão para publicar os documentos desta fase. Quem publica é a unidade responsável por ela.',
    );
    expect(botoesDasLinhas(el)).toEqual([]);
  });

  it('só mostra a lista a quem tem a permissão na fase e não a de publicar', () => {
    const { el } = montar(comFases(fase({ produtos: itensDaFase() })), false);

    expect(textoDoMotivo(secoes(el)[0])).toBe(
      'Você pode ver a lista dos documentos desta fase. A publicação não está disponível para você nesta tela.',
    );
    expect(botoesDasLinhas(el)).toEqual([]);
  });

  it('mostra a sigla e o nome da unidade responsável pela fase', () => {
    const comUnidade = fase({ unidadeResponsavel: UNIDADE, produtos: itensDaFase() });

    const { el } = montar(comFases(comUnidade));

    expect(el.querySelector('.previstos__unidade')?.textContent?.trim()).toBe(
      'Unidade responsável: CEPS — Centro de Processos Seletivos',
    );
  });

  it('com as duas permissões, publica o item da fase e o da etapa dela', () => {
    const etapa = { id: 'e1', nome: 'Entrevista', ordem: 1, produtos: [item('da-etapa')] };

    const { el, pedidos } = montar(
      comFases(fase({ produtos: [item('da-fase')], etapas: [etapa] })),
    );
    linhas(el).forEach((linha) => botao(linha, 'Publicar')?.click());

    expect(pedidos.map((modo) => modo.tipo === 'previsto' && modo.item.id)).toEqual([
      'da-fase',
      'da-etapa',
    ]);
    expect(textoDoMotivo(secoes(el)[0])).toBeUndefined();
  });

  it('corrige a publicação do item que a API já não deixa publicar', () => {
    const { el, pedidos } = montar(comFases(fase({ produtos: [publicado()] })));

    botao(linhas(el)[0], 'Corrigir')?.click();

    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]).toMatchObject({ tipo: 'previsto', corrigido: { id: 'original' } });
  });

  it('decide cada fase por ela mesma', () => {
    const daPessoa = fase({ produtos: [item('minha')] });
    const deOutra = fase({
      id: 'f2',
      codigo: 'MATRICULA',
      temPermissaoParaPublicar: false,
      unidadeResponsavel: UNIDADE,
      produtos: [item('alheia')],
    });

    const { el } = montar(comFases(daPessoa, deOutra));

    expect(secoes(el).map(botoesDasLinhas)).toEqual([['Publicar'], []]);
    expect(secoes(el).map((secao) => textoDoMotivo(secao) !== undefined)).toEqual([false, true]);
  });
});
