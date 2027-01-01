import { SituacaoDaConvocacaoCodigo } from '@uniplus/shared-data/selecao';
import { inspect } from 'node:util';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { recusar, textoDe } from '../dialogos.testing';
import {
  ANALISES,
  ANALISE_AUTOMATICA,
  responderRelacao,
  responderResumo,
  situacao,
  INDICACOES,
  PESSOAS,
  SEM_DADO,
  abrirComPessoas,
  abrirPagina,
  montar,
  analiseParaIndicar,
  assentarComPedidoAberto,
  clicarComPedidoAberto,
  confirmarTodas,
  daLista,
  marcar,
  recusarPessoa,
  responderLista,
  type PaginaMontada,
} from './indicacao.testing';

const PREFIXO = 'uniplus.selecao.indicacao_de_banca.';
const UMA = 'Inscrição 2027000001, chamada 1';
const PERIODOS = [
  { numeroDaChamada: 1, iniciaEm: '2027-02-01T12:00:00Z', terminaEm: '2027-02-01T14:00:00Z' },
  { numeroDaChamada: 2, iniciaEm: '2027-02-02T12:00:00Z', terminaEm: '2027-02-02T14:00:00Z' },
];

describe('IndicacaoDaBancaPage', () => {
  let pagina: PaginaMontada;

  afterEach(() => {
    pagina.http.verify();
    vi.restoreAllMocks();
  });

  const tela = (): string => textoDe(pagina.fixture);
  const clicarEm = (texto: string) => clicarComPedidoAberto(pagina.fixture, texto);

  async function confirmarAsDuas(): Promise<void> {
    pagina = await abrirComPessoas();
    await confirmarTodas(pagina.fixture);
  }

  async function abrirComHorarios(periodosDeTrabalho: typeof PERIODOS): Promise<HTMLElement> {
    const analise = analiseParaIndicar();
    const banca = { ...analise.bancas[0], periodosDeTrabalho };
    pagina = await abrirComPessoas({ ...analise, bancas: [banca] });
    await marcar(pagina.fixture, UMA);
    await clicarEm('Indicar banca para 1 pessoa');
    return pagina.fixture.nativeElement as HTMLElement;
  }

  it('mostra cada pessoa com o nome, a situação, a banca e o total', async () => {
    pagina = await abrirComPessoas();

    expect(tela()).toContain('Total na análise: 2 pessoas.');
    expect(tela()).toContain('Pessoa de Teste primeira');
    expect(tela()).toContain('Espera a indicação da unidade');
    expect(tela()).toContain('Sem banca');
  });

  it('diz que ninguém foi convocado', async () => {
    pagina = await abrirPagina();
    responderLista(pagina.http.expectOne(daLista), []);
    await assentarComPedidoAberto(pagina.fixture);

    expect(tela()).toContain('Nenhuma pessoa convocada ainda.');
  });

  it('no modo automático mostra as pessoas sem caixa de seleção', async () => {
    const encaminhada = {
      ...PESSOAS[0],
      situacao: situacao(SituacaoDaConvocacaoCodigo.COM_BANCA),
      banca: { id: 'banca-1', numero: 1 },
    };
    pagina = await abrirComPessoas(ANALISE_AUTOMATICA, [encaminhada]);

    expect(tela()).toContain('O sistema encaminha as pessoas desta análise às bancas.');
    expect(tela()).toContain('Banca 1');
    expect(pagina.fixture.nativeElement.querySelector('input[type="checkbox"]')).toBeNull();
  });

  it('a análise que não recebe convocados e vem sem o modo não mostra pessoas', async () => {
    pagina = montar();

    pagina.http.expectOne(ANALISES).flush({
      analises: [{ ...analiseParaIndicar(), formaDeEncaminhamento: null }],
    });
    await assentarComPedidoAberto(pagina.fixture);

    expect(tela()).toContain('Esta análise não existe na versão atual do edital.');
  });

  it.each([
    SituacaoDaConvocacaoCodigo.COM_BANCA,
    SituacaoDaConvocacaoCodigo.ENVIO_NAO_CONCLUIDO,
    SituacaoDaConvocacaoCodigo.ESPERA_DISTRIBUICAO,
  ])('quem está em %s aparece na relação sem caixa de seleção', async (codigo) => {
    pagina = await abrirComPessoas(analiseParaIndicar(), [
      { ...PESSOAS[0], situacao: situacao(codigo) },
    ]);

    expect(tela()).toContain('Pessoa de Teste primeira');
    expect(pagina.fixture.nativeElement.querySelector('tbody input[type="checkbox"]')).toBeNull();
  });

  it('com uma só banca a unidade também a indica', async () => {
    const analise = analiseParaIndicar();
    pagina = await abrirComPessoas({ ...analise, bancas: [analise.bancas[0]] });
    await marcar(pagina.fixture, UMA);
    await clicarEm('Indicar banca para 1 pessoa');

    expect(tela()).toContain('Indicar 1 pessoa da chamada 1 para a Banca 1?');
    await clicarEm('Confirmar indicação');
    const pedido = pagina.http.expectOne(INDICACOES);
    expect(pedido.request.body).toMatchObject({ bancaId: 'banca-1', convocacaoIds: ['primeira'] });
    pedido.flush({ quantidade: 1, indicadasEm: '2027-01-29T12:00:00Z' });
    await assentarComPedidoAberto(pagina.fixture);
    responderRelacao(pagina.http, [PESSOAS[1]]);
    await assentarComPedidoAberto(pagina.fixture);
    expect(tela()).toContain('Total na análise: 1 pessoa.');
  });

  it('protege os dados da pessoa ao indicar e receber erro do servidor', async () => {
    const registros = (['log', 'info', 'warn', 'error', 'debug'] as const).map((metodo) =>
      vi.spyOn(console, metodo),
    );
    const armazenamento = vi.spyOn(Storage.prototype, 'setItem');
    const pessoa = { ...PESSOAS[0], deficiencias: [{ codigo: 'FISICA', nome: 'Física' }] };
    pagina = await abrirComPessoas(analiseParaIndicar(), [pessoa]);
    expect(tela()).toContain(pessoa.nome);
    expect(tela()).toContain('Física');
    await marcar(pagina.fixture, UMA);
    await clicarEm('Indicar banca para 1 pessoa');
    await clicarEm('Confirmar indicação');
    pagina.http.expectOne(INDICACOES).flush(null, { status: 500, statusText: 'Erro' });
    await assentarComPedidoAberto(pagina.fixture);
    const mensagem = document.querySelector('dialog[open] ui-recusa-no-dialogo')?.textContent;
    const chamadas = inspect(
      registros.map((registro) => registro.mock.calls),
      { depth: Infinity },
    );
    expect(mensagem?.trim()).toBeTruthy();
    for (const dado of [pessoa.nome, 'Física']) {
      expect(mensagem).not.toContain(dado);
      expect(chamadas).not.toContain(dado);
      expect(inspect(armazenamento.mock.calls, { depth: Infinity })).not.toContain(dado);
      expect(JSON.stringify(localStorage)).not.toContain(dado);
      expect(JSON.stringify(sessionStorage)).not.toContain(dado);
    }
  });

  it('confirma a banca e a quantidade e grava todas as pessoas de uma vez', async () => {
    pagina = await abrirComPessoas();
    await marcar(pagina.fixture, 'Selecionar todas desta página');
    await clicarEm('Indicar banca para 2 pessoas');

    expect(tela()).toContain('Indicar 2 pessoas da chamada 1 para a Banca 1?');
    expect(tela()).toContain('Banca 2: a composição não está confirmada ou não está completa.');
    await clicarEm('Confirmar indicação');
    const pedido = pagina.http.expectOne(INDICACOES);
    expect(pedido.request.body).toEqual({
      analiseId: 'analise',
      bancaId: 'banca-1',
      convocacaoIds: ['primeira', 'segunda'],
    });
    expect(pedido.request.headers.has('Idempotency-Key')).toBe(true);
    pedido.flush(
      { quantidade: 2, indicadasEm: '2027-01-29T12:00:00Z' },
      { status: 201, statusText: 'Created' },
    );
    await assentarComPedidoAberto(pagina.fixture);
    responderRelacao(pagina.http, []);
  });

  it('depois de gravar, leva o foco ao título da lista', async () => {
    await confirmarAsDuas();
    pagina.http.expectOne(INDICACOES).flush({ quantidade: 2, indicadasEm: '2027-01-29T12:00:00Z' });
    await assentarComPedidoAberto(pagina.fixture);
    responderRelacao(pagina.http, []);
    await assentarComPedidoAberto(pagina.fixture);

    expect(document.activeElement?.textContent?.trim()).toBe('Banca de avaliação biopsicossocial');
  });

  it('na recusa diz que nada foi gravado, quem já tem banca, e atualiza a lista', async () => {
    await confirmarAsDuas();

    recusarPessoa(pagina.http.expectOne(INDICACOES), `${PREFIXO}ja_tem_banca`, 0);
    await assentarComPedidoAberto(pagina.fixture);
    responderRelacao(pagina.http, [PESSOAS[1]]);
    pagina.http.expectOne(ANALISES).flush({ analises: [analiseParaIndicar()] });
    await assentarComPedidoAberto(pagina.fixture);

    expect(tela()).toContain('Nada foi gravado.');
    expect(tela()).toContain('Já tem banca nesta análise.');
    expect(tela()).toContain('Indicar 1 pessoa da chamada 1 para a Banca 1?');
  });

  async function recusarUmaDasDuas(): Promise<void> {
    await confirmarAsDuas();
    recusarPessoa(pagina.http.expectOne(INDICACOES), `${PREFIXO}ja_tem_banca`, 0);
    await assentarComPedidoAberto(pagina.fixture);
    responderRelacao(pagina.http, [PESSOAS[1]]);
  }

  it('a releitura das análises que falha depois da recusa mantém a seleção e o motivo', async () => {
    await recusarUmaDasDuas();

    pagina.http.expectOne(ANALISES).flush({}, { status: 503, statusText: 'Indisponível' });
    await assentarComPedidoAberto(pagina.fixture);

    expect(tela()).toContain('Não foi possível carregar a análise');
    expect(tela()).toContain('Já tem banca nesta análise.');
    expect(tela()).toContain('Indicar 1 pessoa da chamada 1 para a Banca 1?');

    await clicarEm('Tentar novamente');
    const renomeada = { ...analiseParaIndicar(), rotulo: 'Banca renomeada' };
    pagina.http.expectOne(ANALISES).flush({ analises: [renomeada] });
    await assentarComPedidoAberto(pagina.fixture);

    expect(tela()).toContain('Banca renomeada');
    expect(tela()).toContain('Indicar 1 pessoa da chamada 1 para a Banca 1?');
    expect(tela()).not.toContain('Não foi possível carregar a análise');
  });

  it('o acesso negado na releitura tira a relação da tela', async () => {
    await recusarUmaDasDuas();

    pagina.http.expectOne(ANALISES).flush({}, { status: 403, statusText: 'Forbidden' });
    await assentarComPedidoAberto(pagina.fixture);

    expect(tela()).toContain('Acesso negado');
    expect(tela()).not.toContain('Já tem banca nesta análise.');
    expect(tela()).not.toContain('Indicar 1 pessoa');
  });

  it('sem resposta, repete o mesmo envio com a mesma chave', async () => {
    await confirmarAsDuas();
    const primeiro = pagina.http.expectOne(INDICACOES);
    primeiro.error(new ProgressEvent('error'));
    await assentarComPedidoAberto(pagina.fixture);

    await clicarEm('Repetir envio');

    const segundo = pagina.http.expectOne(INDICACOES);
    expect(segundo.request.body).toEqual(primeiro.request.body);
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    segundo.flush({ quantidade: 2, indicadasEm: '2027-01-29T12:00:00Z' });
    await assentarComPedidoAberto(pagina.fixture);
    responderRelacao(pagina.http, []);
  });

  it('sem resposta, o pedido continua acessível depois de fechar e de a lista esvaziar', async () => {
    await confirmarAsDuas();
    pagina.http.expectOne(INDICACOES).error(new ProgressEvent('error'));
    await assentarComPedidoAberto(pagina.fixture);
    await clicarEm('Cancelar');
    await marcar(pagina.fixture, 'Selecionar todas desta página');

    await clicarEm('Ver a indicação sem confirmação');

    expect(tela()).toContain('Repetir envio');
  });

  it('se o modo mudou para automático, a recusa continua à vista', async () => {
    await confirmarAsDuas();
    recusar(pagina.http.expectOne(INDICACOES), 409, [`${PREFIXO}analise_automatica`]);
    await assentarComPedidoAberto(pagina.fixture);
    responderRelacao(pagina.http, []);
    pagina.http.expectOne(ANALISES).flush({ analises: [ANALISE_AUTOMATICA] });
    await assentarComPedidoAberto(pagina.fixture);

    expect(tela()).toContain('Nada foi gravado.');
    expect(tela()).toContain('mude para a escolha manual, na aba Bancas do processo.');
  });

  it('a falha na primeira leitura não se passa por página vazia', async () => {
    pagina = await abrirPagina();
    pagina.http.expectOne(daLista).error(new ProgressEvent('error'));
    await assentarComPedidoAberto(pagina.fixture);

    expect(tela()).toContain('Não foi possível carregar a lista');
    expect(tela()).not.toContain('há outras');
  });

  it('a falha ao reler depois da recusa não desfaz a seleção', async () => {
    await confirmarAsDuas();
    recusar(pagina.http.expectOne(INDICACOES), 422, [`${PREFIXO}banca_nao_pronta`]);
    await assentarComPedidoAberto(pagina.fixture);
    responderResumo(pagina.http);
    pagina.http.expectOne(daLista).error(new ProgressEvent('error'));
    pagina.http.expectOne(ANALISES).flush({ analises: [analiseParaIndicar()] });
    await assentarComPedidoAberto(pagina.fixture);
    await clicarEm('Cancelar');

    await clicarEm('Tentar novamente');
    responderLista(pagina.http.expectOne(daLista));
    await assentarComPedidoAberto(pagina.fixture);

    expect(tela()).toContain('Indicar banca para 2 pessoas');
  });

  it('quem tem dado faltando aparece, e não se marca nem sozinho nem com todas', async () => {
    pagina = await abrirComPessoas(analiseParaIndicar(), [PESSOAS[0], SEM_DADO]);
    await marcar(pagina.fixture, 'Selecionar todas desta página que podem ser indicadas');

    expect(tela()).toContain('Falta um dado na inscrição');
    expect(tela()).toContain('1 pessoa selecionada.');
    const caixas = pagina.fixture.nativeElement.querySelectorAll('tbody input[type="checkbox"]');
    expect(caixas).toHaveLength(1);
  });

  it('a escolha da banca diz quem está em exercício, na ordem recebida', async () => {
    pagina = await abrirComPessoas();
    await marcar(pagina.fixture, UMA);
    await clicarEm('Indicar banca para 1 pessoa');

    expect(tela()).toContain(
      'Zilda Exemplo (Presidência), Bruno Exemplo (Vice-presidência), Pessoa sem nome informado.',
    );
  });

  it('mostra somente os períodos da chamada na escolha e na confirmação', async () => {
    const host = await abrirComHorarios(PERIODOS);
    expect(host.querySelector('ui-escolha-com-explicacao')?.textContent).toContain(
      '01/02/2027 às 09:00 a 01/02/2027 às 11:00',
    );
    expect(host.querySelector('ui-escolha-com-explicacao')?.textContent).not.toContain(
      '02/02/2027',
    );
    expect(host.querySelectorAll('.indicacao__descricao')[1]?.textContent).toContain(
      '01/02/2027 às 09:00 a 01/02/2027 às 11:00',
    );
  });

  it('informa ausência de horários na chamada na escolha e na confirmação', async () => {
    const host = await abrirComHorarios([PERIODOS[1]]);
    expect(host.querySelector('ui-escolha-com-explicacao')?.textContent).toContain(
      'Horários não informados',
    );
    expect(host.querySelectorAll('.indicacao__descricao')[1]?.textContent).toContain(
      'Horários não informados',
    );
  });

  it('a banca sem ninguém designado diz isso na escolha', async () => {
    const analise = analiseParaIndicar();
    const banca = { ...analise.bancas[0], integrantes: [] };
    pagina = await abrirComPessoas({ ...analise, bancas: [banca] });
    await marcar(pagina.fixture, UMA);
    await clicarEm('Indicar banca para 1 pessoa');

    expect(tela()).toContain('Nenhum integrante designado.');
  });

  it('a banca que não pode receber aparece com o motivo e os integrantes, fora da escolha', async () => {
    const analise = analiseParaIndicar();
    const incompleta = { ...analise.bancas[1], integrantes: [analise.bancas[0].integrantes[0]] };
    pagina = await abrirComPessoas({ ...analise, bancas: [analise.bancas[0], incompleta] });
    await marcar(pagina.fixture, UMA);
    await clicarEm('Indicar banca para 1 pessoa');

    expect(tela()).toMatch(
      /Banca 2: a composição não está confirmada ou não está completa\. ?Zilda Exemplo \(Presidência\)\./,
    );
    expect(pagina.fixture.nativeElement.querySelectorAll('input[type="radio"]')).toHaveLength(1);
  });
});
