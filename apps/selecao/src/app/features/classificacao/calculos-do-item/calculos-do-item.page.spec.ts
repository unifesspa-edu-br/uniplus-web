import { TestBed } from '@angular/core/testing';
import { RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA } from '@uniplus/shared-core/http';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import {
  MotivoDaDesatualizacaoDoCalculoCodigo,
  SituacaoDaClassificacaoDoItemCodigo,
  SituacaoDoCalculoCodigo,
  type CalculoDaClassificacaoDoItem,
  type SituacaoDaClassificacaoDoItem,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { TrilhaContextual } from '../../../trilha-contextual';
import {
  ITEM_PRELIMINAR,
  NOME_DO_PROCESSO,
  BASE,
  PREVISTOS,
  abrirClassificacao,
  calculosDe,
  previstos,
} from '../classificacao.testing';
import { CAUSAS_DO_VOCABULARIO, vocabularioDasCausas } from '../causas-do-vocabulario.testing';
import { detalheDoCalculo } from '../totais-do-calculo/calculo.testing';
import { CalculosDoItemPage } from './calculos-do-item.page';

const TELA = `/processo-seletivo/p1/classificacao/${ITEM_PRELIMINAR}`;
const CALCULOS = calculosDe(ITEM_PRELIMINAR);
const SITUACAO = `${CALCULOS}/situacao`;
const CALCULAR = 'Calcular a classificação';
const PODE_CALCULAR = [PERMISSAO.selecao.classificacaoCalcular];

function calculo(numero: number, vigente = true): CalculoDaClassificacaoDoItem {
  return {
    id: `c${numero}`,
    cicloDoItem: 1,
    numeroDoCalculo: numero,
    situacao: { codigo: SituacaoDoCalculoCodigo.CONCLUIDO, rotulo: 'Concluído' },
    calculadoEm: '2027-01-22T13:05:00Z',
    calculadoPorNome: numero === 1 ? null : 'Betina',
    vigente,
  };
}

function situacao(
  extra: Partial<SituacaoDaClassificacaoDoItem> = {},
): SituacaoDaClassificacaoDoItem {
  return {
    situacao: {
      codigo: SituacaoDaClassificacaoDoItemCodigo.CALCULADA,
      rotulo: 'Classificação calculada',
    },
    calculoId: 'c1',
    desatualizado: false,
    motivo: null,
    causas: [],
    conferidoEm: '2027-01-23T11:00:00Z',
    ...extra,
  };
}

const nivelDoProcesso = () => TestBed.inject(TrilhaContextual).itens()?.[1]?.label;
const paginas = (rel: 'next' | 'prev') => `<${CALCULOS}?cursor=x&direction=${rel}>; rel="${rel}"`;

const detalhe = (numero: number) => detalheDoCalculo({ id: `c${numero}`, numeroDoCalculo: numero });

async function abrirComUmCalculo(permissoes: readonly string[] = PODE_CALCULAR) {
  const tela = await abrirClassificacao(TELA, permissoes);
  await tela.responder(PREVISTOS, previstos());
  await tela.responder(SITUACAO, situacao());
  await tela.responder(CALCULOS, [calculo(1)]);
  await tela.responder(`${CALCULOS}/c1`, detalhe(1));
  return tela;
}

describe('CalculosDoItemPage', () => {
  it('mostra o item, a situação, os cálculos e os totais do mais recente', async () => {
    const tela = await abrirComUmCalculo();

    expect(tela.texto()).toContain('Resultado preliminar');
    expect(tela.texto()).toContain('Classificação calculada');
    expect(tela.texto()).toContain('Nº 1 — vigente');
    expect(tela.texto()).toContain('Não informado');
    expect(tela.raiz().querySelector('sel-totais-do-calculo')).not.toBeNull();
    expect(tela.botao('Ver totais do cálculo 1')?.getAttribute('aria-pressed')).toBe('true');
  });

  it('mostra o motivo, as causas e o caminho das inscrições quando o cálculo está desatualizado', async () => {
    const tela = await abrirClassificacao(TELA);

    await tela.responder(
      SITUACAO,
      situacao({
        desatualizado: true,
        motivo: {
          codigo: MotivoDaDesatualizacaoDoCalculoCodigo.DADOS_COM_PENDENCIA,
          rotulo: 'Há pendência nos dados',
        },
        causas: [
          {
            codigo: 'uniplus.selecao.classificacao.inscricao_sem_modalidade',
            mensagem: 'Há inscrição sem modalidade.',
          },
        ],
      }),
    );

    expect(tela.texto()).toContain('Cálculo desatualizado');
    expect(tela.texto()).toContain('resolva as pendências e calcule de novo');
    expect(tela.texto()).toContain('Há inscrição sem modalidade.');
    await tela.responder(vocabularioDasCausas(BASE), CAUSAS_DO_VOCABULARIO);
    expect(
      tela.raiz().querySelector('sel-atalhos-das-pendencias a')?.getAttribute('href'),
    ).toContain(`${TELA}/pendencias?causa=`);
  });

  it.each([
    [201, 2, 'Cálculo nº 2 registrado.'],
    [200, 1, 'Nada mudou desde o cálculo nº 1.'],
  ])(
    'no %i diz o que aconteceu e relê a lista, a situação e os totais',
    async (status, numero, aviso) => {
      const tela = await abrirComUmCalculo();

      await tela.clicar(CALCULAR);
      await tela.responder(CALCULOS, detalhe(numero), status);
      expect(tela.texto()).toContain(aviso);
      await tela.responder(SITUACAO, situacao({ calculoId: `c${numero}` }));
      await tela.responder(CALCULOS, [calculo(numero)]);
      if (numero === 2) await tela.responder(`${CALCULOS}/c2`, detalhe(2));

      expect(tela.texto()).toContain(`Nº ${numero}`);
      expect(tela.texto()).toContain(`Cálculo nº ${numero}.`);
    },
  );

  it('com o pedido ou a leitura em curso, o botão aponta o texto do motivo', async () => {
    const tela = await abrirComUmCalculo();
    const motivoDe = (nome: string) => {
      const id = tela.botao(nome)?.getAttribute('aria-describedby');
      return tela.raiz().querySelector(`#${id}`)?.textContent?.trim();
    };

    await tela.clicar(CALCULAR);
    await tela.clicar('Atualizar situação');
    await tela.clicar('Atualizar situação');

    expect(motivoDe(CALCULAR)).toBe('Calculando a classificação…');
    expect(motivoDe('Atualizar situação')).toBe('Conferindo a situação…');
    expect(tela.pedidos(SITUACAO)).toHaveLength(1);
  });

  it('na recusa mostra as causas, leva o foco a elas e mantém a lista e os totais', async () => {
    const tela = await abrirComUmCalculo();
    document.body.appendChild(tela.raiz());

    await tela.clicar(CALCULAR);
    await tela.responder(
      CALCULOS,
      {
        title: 'Recusado',
        status: 422,
        code: 'uniplus.selecao.classificacao.inscricao_sem_modalidade',
        detail: 'Há inscrição sem modalidade.',
      },
      422,
    );

    expect(tela.texto()).toContain('Há inscrição sem modalidade.');
    expect(tela.texto()).toContain('Nº 1');
    expect(tela.raiz().querySelector('sel-totais-do-calculo')).not.toBeNull();
    expect(document.activeElement?.hasAttribute('data-recusa-geral')).toBe(true);
    tela.raiz().remove();
  });

  it('a recusa que chega depois de a pessoa sair da tela não gera erro', async () => {
    const calcular = vi.spyOn(
      CalculosDoItemPage.prototype as unknown as { calcular(): Promise<void> },
      'calcular',
    );
    onTestFinished(() => calcular.mockRestore());
    const tela = await abrirComUmCalculo();

    await tela.clicar(CALCULAR);
    await tela.ir('/processo-seletivo/p1/classificacao');
    await tela.responder(CALCULOS, { title: 'Recusado', status: 422 }, 422);

    await expect(calcular.mock.results[0]?.value).resolves.toBeUndefined();
  });

  it('não oferece o cálculo a quem só consulta', async () => {
    const tela = await abrirComUmCalculo([]);

    expect(tela.botao(CALCULAR)).toBeUndefined();
  });

  it('sem cálculo, diz que não há nenhum e não pede totais', async () => {
    const tela = await abrirClassificacao(TELA);

    await tela.responder(CALCULOS, []);

    expect(tela.texto()).toContain('Nenhum cálculo registrado');
    tela.api.expectNone((pedido) => pedido.url.startsWith(`${CALCULOS}/c`));
  });

  it('mostra os totais do cálculo que a pessoa escolhe', async () => {
    const tela = await abrirClassificacao(TELA);
    await tela.responder(CALCULOS, [calculo(2), calculo(1, false)]);
    await tela.responder(`${CALCULOS}/c2`, detalhe(2));

    await tela.clicar('Ver totais do cálculo 1');
    await tela.responder(`${CALCULOS}/c1`, detalhe(1));

    const anuncios = [...tela.raiz().querySelectorAll('[role="status"]')];
    expect(anuncios.map((regiao) => regiao.textContent?.trim())).toContain('Cálculo nº 1.');
  });

  it('segue sem o nome do item quando a lista do edital é recusada', async () => {
    const tela = await abrirClassificacao(TELA, PODE_CALCULAR);

    await tela.responder(PREVISTOS, { title: 'Recusado', status: 403 }, 403);

    expect(tela.texto()).toContain('Cálculos deste item do edital.');
    expect(tela.botao(CALCULAR)).toBeDefined();
  });

  it('ao trocar de item esquece o aviso e lê o outro', async () => {
    const tela = await abrirComUmCalculo();
    await tela.clicar(CALCULAR);
    await tela.responder(CALCULOS, detalhe(1), 200);
    tela.api.match(() => true);

    await tela.ir('/processo-seletivo/p1/classificacao/r2');

    expect(tela.texto()).not.toContain('Nada mudou');
    expect(tela.texto()).not.toContain('Nº 1');
    expect(tela.pedidos(calculosDe('r2'))).toHaveLength(1);
  });

  it('percorre as páginas e mantém os totais do cálculo mais recente', async () => {
    const tela = await abrirClassificacao(TELA);
    await tela.responder(CALCULOS, [calculo(2)], 200, { Link: paginas('next') });
    await tela.responder(`${CALCULOS}/c2`, detalhe(2));

    await tela.clicar('Próximo');
    const tabela = () => tela.raiz().querySelector('sel-lista-de-calculos .table-responsive');
    expect(tabela()?.hasAttribute('inert')).toBe(true);
    await tela.responder(CALCULOS, [calculo(1, false)], 200, { Link: paginas('prev') });
    expect(tabela()?.hasAttribute('inert')).toBe(false);

    expect(tela.texto()).toContain('Nº 1');
    expect(tela.texto()).not.toContain('Nenhum cálculo registrado');
    tela.api.expectNone((pedido) => pedido.url === `${CALCULOS}/c1`);
  });

  it('esconde a lista e os totais quando a página seguinte não é encontrada', async () => {
    const tela = await abrirClassificacao(TELA);
    await tela.responder(CALCULOS, [calculo(2)], 200, { Link: paginas('next') });
    await tela.responder(`${CALCULOS}/c2`, detalhe(2));

    await tela.clicar('Próximo');
    await tela.responder(CALCULOS, { title: 'Não encontrado', status: 404 }, 404);

    expect(tela.texto()).toContain('Item não encontrado ou sem permissão neste processo');
    expect(tela.raiz().querySelector('sel-lista-de-calculos table')).toBeNull();
    expect(tela.raiz().querySelector('sel-lista-de-calculos ui-list-footer')).toBeNull();
    expect(tela.raiz().querySelector('sel-totais-do-calculo')).toBeNull();
  });

  it('só a leitura que dá nome ao item não leva ao acesso negado', async () => {
    const tela = await abrirClassificacao(TELA);

    const marcadas = tela.api
      .match(() => true)
      .filter(({ request }) => request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA));

    expect(marcadas.map(({ request }) => request.url)).toEqual([PREVISTOS]);
  });

  it('dá o nome do processo à trilha e não guarda o do processo anterior', async () => {
    const tela = await abrirComUmCalculo();
    expect(nivelDoProcesso()).toBe(NOME_DO_PROCESSO);

    await tela.ir('/processo-seletivo/p2/classificacao/r1');

    expect(nivelDoProcesso()).toBe('Processo seletivo');
  });

  it('sem os itens do edital, a trilha fica com o texto geral', async () => {
    const tela = await abrirClassificacao(TELA);

    await tela.responder(PREVISTOS, { title: 'Recusado', status: 403 }, 403);

    expect(nivelDoProcesso()).toBe('Processo seletivo');
  });
});
