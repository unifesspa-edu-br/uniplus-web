import { ModoDeDistribuicaoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it } from 'vitest';

import { BANCA_DA_FASE, ETAPA, FASE, PROCESSO } from '../bancas.testing';
import { assentar, botaoComTexto, clicar, recusar, textoDe } from '../dialogos.testing';
import { RESUMO, RESUMO_DA_ANALISE, assentarComPedidoAberto } from '../indicacao/indicacao.testing';
import {
  AVISO,
  LISTA,
  MODO,
  analise,
  clicarSemEsperar,
  definida,
  montarComAnalises,
  faseComAnalises,
  montarPainel,
  responderModo,
  type PainelMontado,
  bancaDaAnalise,
} from './distribuicao.testing';

describe('DistribuicaoEntreBancasComponent', () => {
  let painel: PainelMontado;

  afterEach(() => painel.http.verify());

  const tela = (): string => textoDe(painel.fixture);

  it('mostra o modo em vigor de cada análise, com o aviso de que falta definir', async () => {
    painel = await montarComAnalises();

    expect(tela()).toContain('Para qual banca vai cada pessoa');
    expect(tela()).toContain(
      'Em cada análise, escolha quem define a banca de cada pessoa: o sistema ou a unidade. Vale só para a banca. Quem avalia cada cadastro dentro dela segue o edital e não muda aqui.',
    );
    expect(tela()).toContain('Banca de heteroidentificação');
    expect(tela()).toContain('Quantidade de bancas: 2');
    expect(tela()).toContain('ainda não definida pela unidade');
    expect(tela()).toContain(AVISO);
    expect(tela()).not.toContain('Modalidades atendidas');
  });

  it.each([
    [ModoDeDistribuicaoCodigo.AUTOMATICA, 'escolha automática'],
    [ModoDeDistribuicaoCodigo.MANUAL, 'escolha manual'],
  ])('mostra a escolha pelo código %s, sem usar o rótulo da API', async (codigo, texto) => {
    const formaDeEncaminhamento = { ...definida(codigo), definida: false };
    formaDeEncaminhamento.forma.rotulo = 'Automático';
    painel = await montarComAnalises([analise({ formaDeEncaminhamento })]);

    expect(tela()).toContain(`Banca de cada pessoa: ${texto}`);
  });

  it('oferece a escolha do modo também na análise com uma só banca', async () => {
    painel = await montarComAnalises([analise({ bancas: [bancaDaAnalise('b', 1)] })]);

    expect(tela()).toContain('Quantidade de bancas: 1');
    expect(tela()).toContain('Definir o modo');
  });

  it('reler as bancas do processo não repete a consulta das análises da fase', async () => {
    painel = await montarComAnalises();

    painel.fixture.componentRef.setInput('fases', [faseComAnalises()]);
    await assentar(painel.fixture);

    painel.http.expectNone(LISTA);
    expect(tela()).toContain('Banca de heteroidentificação');
  });

  it('distingue análises do mesmo tipo pelas modalidades atendidas', async () => {
    painel = await montarComAnalises([
      analise(),
      analise({ bancaDeclaradaId: 'outra', modalidades: ['LB_Q'] }),
    ]);

    expect(tela()).toContain('Modalidades atendidas: LB_PPI, LI_PPI');
    expect(tela()).toContain('Modalidades atendidas: LB_Q');
  });

  it('deixa de fora a análise que não recebe convocados e vem sem o modo', async () => {
    const semModo = analise({
      bancaDeclaradaId: 'banca-de-recurso',
      rotulo: 'Banca de recurso',
      formaDeEncaminhamento: null,
    });

    painel = await montarComAnalises([analise(), semModo]);

    expect(tela()).toContain('Banca de heteroidentificação');
    expect(tela()).not.toContain('Banca de recurso');
  });

  it('oferece a mudança só na análise que a conta pode alterar', async () => {
    painel = await montarComAnalises([
      analise({ podeAlterar: false }),
      analise({ bancaDeclaradaId: 'outra', rotulo: 'Banca biopsicossocial' }),
    ]);

    const acoes = [...painel.fixture.nativeElement.querySelectorAll('.analise__acao')].map(
      (botao) => (botao as HTMLElement).textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(acoes).toEqual(['Definir o modo de Banca biopsicossocial']);
  });

  it('mostra quem definiu o modo e quando', async () => {
    painel = await montarComAnalises([
      analise({ formaDeEncaminhamento: definida(ModoDeDistribuicaoCodigo.AUTOMATICA) }),
    ]);

    responderModo(painel.http.expectOne(MODO), ModoDeDistribuicaoCodigo.AUTOMATICA, '"1"');
    await assentar(painel.fixture);

    expect(tela()).toContain('Definido por Fernanda Teste em');
    expect(tela()).toContain('Mudar o modo');
  });

  it('sem o histórico, mantém o modo e a ação, e deixa ler quem mudou de novo', async () => {
    painel = await montarComAnalises([
      analise({ formaDeEncaminhamento: definida(ModoDeDistribuicaoCodigo.MANUAL) }),
    ]);
    recusar(painel.http.expectOne(MODO), 500);
    await assentar(painel.fixture);

    expect(tela()).toContain('Não foi possível ler quem fez a última mudança');
    expect(tela()).toContain('Mudar o modo');

    await clicar(painel.fixture, 'Tentar novamente');
    responderModo(painel.http.expectOne(MODO), ModoDeDistribuicaoCodigo.MANUAL, '"1"');
    await assentar(painel.fixture);
    expect(tela()).toContain('Definido por Fernanda Teste em');
  });

  it('leva quem indica às pessoas da análise, no modo manual e no automático', async () => {
    const analises = [
      analise(),
      analise({
        bancaDeclaradaId: 'auto',
        formaDeEncaminhamento: definida(ModoDeDistribuicaoCodigo.AUTOMATICA),
      }),
    ];
    painel = montarPainel([faseComAnalises()], ['selecao:bancas:indicar']);
    painel.http.expectOne(LISTA).flush({ analises });
    await assentarComPedidoAberto(painel.fixture);
    painel.http.expectOne((pedido) => pedido.url === RESUMO).flush(RESUMO_DA_ANALISE);
    responderModo(
      painel.http.expectOne((pedido) => pedido.url.includes('/bancas/auto/')),
      ModoDeDistribuicaoCodigo.AUTOMATICA,
      '"1"',
    );
    await assentar(painel.fixture);

    const links = (painel.fixture.nativeElement as HTMLElement).querySelectorAll('a.analise__acao');
    expect(Array.from(links, (link) => link.getAttribute('href'))).toEqual([
      `/acompanhamento/processos/${PROCESSO}/fases/${FASE}/analises/${BANCA_DA_FASE}/indicacao`,
      `/acompanhamento/processos/${PROCESSO}/fases/${FASE}/analises/auto/indicacao`,
    ]);
    expect(links[0].textContent).toContain('Indicar a banca das pessoas');
    expect(links[1].textContent).toContain('Ver as pessoas da análise');
  });

  it('a quem não pode indicar não oferece o caminho das pessoas', async () => {
    painel = await montarComAnalises([analise()], ['selecao:bancas:consultar']);

    expect(
      (painel.fixture.nativeElement as HTMLElement).querySelector('a.analise__acao'),
    ).toBeNull();
  });

  it.each([false, true])(
    'lê a quantidade no modo manual com definição %s',
    async (definidaPelaUnidade) => {
      const formaDeEncaminhamento = {
        ...definida(ModoDeDistribuicaoCodigo.MANUAL),
        definida: definidaPelaUnidade,
      };
      painel = montarPainel([faseComAnalises()], ['selecao:bancas:indicar']);
      painel.http.expectOne(LISTA).flush({ analises: [analise({ formaDeEncaminhamento })] });
      await assentarComPedidoAberto(painel.fixture);
      painel.http.expectOne((pedido) => pedido.url === RESUMO).flush(RESUMO_DA_ANALISE);
      if (definidaPelaUnidade)
        responderModo(painel.http.expectOne(MODO), ModoDeDistribuicaoCodigo.MANUAL, '"1"');
      await assentar(painel.fixture);
      expect(tela()).toContain('2 pessoas esperam a indicação da banca');
    },
  );

  it('cancela a quantidade pendente quando o modo em vigor passa a automático', async () => {
    painel = montarPainel([faseComAnalises()], ['selecao:bancas:indicar']);
    painel.http.expectOne(LISTA).flush({
      analises: [analise({ formaDeEncaminhamento: definida(ModoDeDistribuicaoCodigo.MANUAL) })],
    });
    await assentarComPedidoAberto(painel.fixture);
    const quantidade = painel.http.expectOne((pedido) => pedido.url === RESUMO);
    responderModo(painel.http.expectOne(MODO), ModoDeDistribuicaoCodigo.AUTOMATICA, '"1"');
    await assentar(painel.fixture);
    expect(quantidade.cancelled).toBe(true);
    expect(tela()).not.toContain('pessoas esperam a indicação');
    expect(tela()).toContain('Ver as pessoas da análise');
  });

  it('preserva o cartão quando a quantidade não pode ser lida', async () => {
    painel = montarPainel([faseComAnalises()], ['selecao:bancas:indicar']);
    painel.http.expectOne(LISTA).flush({ analises: [analise()] });
    await assentarComPedidoAberto(painel.fixture);
    recusar(
      painel.http.expectOne((pedido) => pedido.url === RESUMO),
      403,
    );
    await assentar(painel.fixture);
    expect(tela()).toContain('Não foi possível ler quantas pessoas');
    expect(tela()).toContain('Quantidade de bancas: 2');
    expect(tela()).toContain('Indicar a banca das pessoas');
  });

  it('não pede a quantidade no modo automático', async () => {
    painel = montarPainel([faseComAnalises()], ['selecao:bancas:indicar']);
    painel.http.expectOne(LISTA).flush({
      analises: [analise({ formaDeEncaminhamento: definida(ModoDeDistribuicaoCodigo.AUTOMATICA) })],
    });
    await assentarComPedidoAberto(painel.fixture);
    painel.http.expectNone((pedido) => pedido.url === RESUMO);
    responderModo(painel.http.expectOne(MODO), ModoDeDistribuicaoCodigo.AUTOMATICA, '"1"');
    await assentar(painel.fixture);
    expect(tela()).not.toContain('pessoas esperam a indicação');
  });

  it('não pede a quantidade sem permissão de indicar', async () => {
    painel = await montarComAnalises([analise()], ['selecao:bancas:consultar']);
    painel.http.expectNone((pedido) => pedido.url === RESUMO);
    expect(tela()).not.toContain('pessoas esperam a indicação');
  });

  it('devolve o foco ao título depois de ler a quantidade novamente', async () => {
    painel = montarPainel([faseComAnalises()], ['selecao:bancas:indicar']);
    painel.http.expectOne(LISTA).flush({ analises: [analise()] });
    await assentarComPedidoAberto(painel.fixture);
    recusar(
      painel.http.expectOne((pedido) => pedido.url === RESUMO),
      403,
    );
    await assentar(painel.fixture);
    botaoComTexto(painel.fixture, 'Tentar novamente').focus();
    clicarSemEsperar(painel.fixture, 'Tentar novamente');
    painel.http.expectOne((pedido) => pedido.url === RESUMO).flush(RESUMO_DA_ANALISE);
    await assentar(painel.fixture);
    expect(document.activeElement).toBe(painel.fixture.nativeElement.querySelector('h5'));
  });

  it('enquanto lê o modo, o botão diz o motivo e não abre o diálogo', async () => {
    painel = await montarComAnalises([
      analise({ formaDeEncaminhamento: definida(ModoDeDistribuicaoCodigo.MANUAL) }),
    ]);
    const raiz = painel.fixture.nativeElement as HTMLElement;
    const botao = raiz.querySelector<HTMLButtonElement>('button.analise__acao');
    const motivo = raiz.querySelector(`#${botao?.getAttribute('aria-describedby')}`);

    clicarSemEsperar(painel.fixture, 'Mudar o modo');

    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(motivo?.textContent).toContain('Lendo o modo em vigor');
    expect(raiz.querySelector('dialog[open]')).toBeNull();
    responderModo(painel.http.expectOne(MODO), ModoDeDistribuicaoCodigo.MANUAL, '"1"');
    await assentar(painel.fixture);
    await clicar(painel.fixture, 'Mudar o modo');
    expect(botao?.hasAttribute('aria-disabled')).toBe(false);
    expect(raiz.querySelector('dialog[open]')).not.toBeNull();
  });

  it('diz o nome da etapa na análise da banca de uma etapa', async () => {
    painel = await montarComAnalises([analise({ etapaId: ETAPA })]);

    expect(tela()).toContain('Análise de documentos');
  });

  it('sem fase da unidade que distribua, não consulta nada e diz que é a unidade', async () => {
    painel = montarPainel([]);
    await assentar(painel.fixture);

    painel.http.expectNone(LISTA);
    expect(tela()).toContain('Nenhuma análise das bancas da sua unidade distribui pessoas');
  });

  it('explica a fase sem análise que aceite o modo', async () => {
    painel = await montarComAnalises([]);

    expect(tela()).toContain('Nenhuma análise desta fase distribui pessoas entre bancas.');
  });

  it.each([
    { status: 404, texto: 'para quem consulta as bancas da unidade que cuida delas' },
    { status: 403, texto: 'porque tem inscrição neste processo seletivo' },
  ])('explica a recusa $status sem oferecer nova tentativa', async ({ status, texto }) => {
    painel = montarPainel();
    recusar(painel.http.expectOne(LISTA), status);
    await assentar(painel.fixture);

    expect(tela()).toContain(texto);
    expect(tela()).not.toContain('Tentar novamente');
  });

  it('oferece nova tentativa quando a leitura falha', async () => {
    painel = montarPainel();
    recusar(painel.http.expectOne(LISTA), 500);
    await assentar(painel.fixture);

    clicarSemEsperar(painel.fixture, 'Tentar novamente');
    painel.http.expectOne(LISTA).flush({ analises: [analise()] });
    await assentar(painel.fixture);

    expect(tela()).toContain('Banca de heteroidentificação');
  });
});
