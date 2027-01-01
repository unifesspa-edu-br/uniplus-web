import { type TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import type { ConvocacaoDaAnaliseDto } from '@uniplus/shared-data/selecao';
import { NotificationService } from '@uniplus/shared-core/notifications';

import { afterEach, describe, expect, it } from 'vitest';

import { FASE } from '../bancas.testing';
import { recusar, textoDe } from '../dialogos.testing';
import {
  ANALISES,
  DA_OUTRA_CHAMADA,
  INDICACOES,
  INDICACOES_DA_OUTRA,
  LISTA,
  PESSOAS,
  RESUMO,
  RESUMO_DA_ANALISE,
  abrirComPessoas,
  SEM_DADO,
  responderRelacao,
  responderResumo,
  abrirPagina,
  analiseParaIndicar,
  assentarComPedidoAberto,
  clicarComPedidoAberto,
  confirmarTodas,
  conta,
  daLista,
  marcar,
  recusarPessoa,
  responderLista,
  trocarDeAnalise,
  type PaginaMontada,
} from './indicacao.testing';

const PREFIXO = 'uniplus.selecao.indicacao_de_banca.';
const UMA = 'Inscrição 2027000001, chamada 1';
const DUAS = 'Inscrição 2027000002, chamada 1';
const TERCEIRA = 'Inscrição 2027000011, chamada 2';
const OUTRA_ANALISE = { ...analiseParaIndicar(), bancaDeclaradaId: 'outra-analise' };
const COMPLETA = { quantidade: 2, indicadasEm: '2027-01-29T12:00:00Z' };

describe('IndicacaoDaBancaPage: seleção e resposta de outra análise', () => {
  let pagina: PaginaMontada;

  afterEach(() => pagina.http.verify());

  const tela = (): string => textoDe(pagina.fixture);
  const clicarEm = (texto: string) => clicarComPedidoAberto(pagina.fixture, texto);

  const chaveDe = (pedido: TestRequest) => pedido.request.context.get(IDEMPOTENCY_KEY_TOKEN);

  async function enviarSemResposta(): Promise<TestRequest> {
    await marcar(pagina.fixture, UMA);
    await clicarEm('Indicar banca para 1 pessoa');
    await clicarEm('Confirmar indicação');
    const pedido = pagina.http.expectOne(INDICACOES);
    pedido.error(new ProgressEvent('error'));
    await assentarComPedidoAberto(pagina.fixture);
    await clicarEm('Cancelar');
    return pedido;
  }

  async function trocarDeFase(): Promise<void> {
    const naOutra = (url: string) => url.replace(FASE, 'outra-fase');
    pagina.fixture.componentRef.setInput('faseId', 'outra-fase');
    await assentarComPedidoAberto(pagina.fixture);
    pagina.http.expectOne(naOutra(ANALISES)).flush({ analises: [analiseParaIndicar()] });
    await assentarComPedidoAberto(pagina.fixture);
    const resumos = pagina.http.match((pedido) => pedido.url === naOutra(RESUMO));
    resumos.forEach((pedido) => pedido.flush(RESUMO_DA_ANALISE));
    pagina.http
      .expectOne((pedido) => pedido.url === naOutra(LISTA))
      .flush(PESSOAS, { headers: { 'X-Total-Count': '2' } });
    await assentarComPedidoAberto(pagina.fixture);
  }

  it.each([
    ['de análise', () => trocarDeAnalise(pagina, 'outra-analise'), INDICACOES],
    ['de fase', trocarDeFase, INDICACOES.replace(FASE, 'outra-fase')],
  ])('envio sem resposta não segue na troca %s', async (_troca, trocar, endereco) => {
    pagina = await abrirComPessoas(analiseParaIndicar(), PESSOAS, [OUTRA_ANALISE]);
    const primeiro = await enviarSemResposta();

    await trocar();
    expect(tela()).not.toContain('sem confirmação');
    await marcar(pagina.fixture, UMA);
    await clicarEm('Indicar banca para 1 pessoa');
    expect(tela()).not.toContain('Repetir envio');
    await clicarEm('Confirmar indicação');
    const seguinte = pagina.http.expectOne(endereco);

    expect(chaveDe(primeiro)).toBeTruthy();
    expect(chaveDe(seguinte)).not.toBe(chaveDe(primeiro));
    seguinte.error(new ProgressEvent('error'));
    await assentarComPedidoAberto(pagina.fixture);
  });

  it('trocar de conta não leva a seleção junto', async () => {
    pagina = await abrirComPessoas();
    await marcar(pagina.fixture, 'Selecionar todas desta página');

    conta.set('conta-2');
    await assentarComPedidoAberto(pagina.fixture);
    responderRelacao(pagina.http);
    await assentarComPedidoAberto(pagina.fixture);

    expect(tela()).not.toContain('selecionada');
  });

  it('outra análise com as mesmas pessoas começa sem ninguém selecionado', async () => {
    const outra = OUTRA_ANALISE;
    pagina = await abrirComPessoas(analiseParaIndicar(), PESSOAS, [outra]);
    await marcar(pagina.fixture, 'Selecionar todas desta página');

    await trocarDeAnalise(pagina, outra.bancaDeclaradaId);

    expect(tela()).not.toContain('2 pessoas selecionadas.');
  });

  it('a resposta tardia não apaga o que foi selecionado depois do envio', async () => {
    pagina = await abrirComPessoas(analiseParaIndicar(), PESSOAS, [OUTRA_ANALISE]);
    await marcar(pagina.fixture, UMA);
    await clicarEm('Indicar banca para 1 pessoa');
    await clicarEm('Confirmar indicação');
    const envio = pagina.http.expectOne(INDICACOES);
    await trocarDeAnalise(pagina, 'outra-analise');
    await trocarDeAnalise(pagina, 'analise');
    await marcar(pagina.fixture, DUAS);

    envio.flush({ quantidade: 1, indicadasEm: '2027-01-29T12:00:00Z' });
    await assentarComPedidoAberto(pagina.fixture);
    responderRelacao(pagina.http, [PESSOAS[1]]);
    await assentarComPedidoAberto(pagina.fixture);

    expect(tela()).toContain('1 pessoa selecionada.');
  });

  it('a resposta tardia não tira da página quem marcou outra pessoa nela', async () => {
    pagina = await abrirComPessoas(analiseParaIndicar(), PESSOAS, [OUTRA_ANALISE]);
    await marcar(pagina.fixture, UMA);
    await clicarEm('Indicar banca para 1 pessoa');
    await clicarEm('Confirmar indicação');
    const envio = pagina.http.expectOne(INDICACOES);
    await trocarDeAnalise(pagina, 'outra-analise');
    await trocarDeAnalise(pagina, 'analise');
    await avancarDePagina();
    await marcar(pagina.fixture, DUAS);

    envio.flush({ quantidade: 1, indicadasEm: '2027-01-29T12:00:00Z' });
    await assentarComPedidoAberto(pagina.fixture);
    responderResumo(pagina.http);
    const releitura = pagina.http.expectOne(daLista);
    expect(releitura.request.urlWithParams).toContain('segunda-pagina');
    responderLista(releitura, [PESSOAS[1]]);
    await assentarComPedidoAberto(pagina.fixture);

    expect(tela()).toContain('1 pessoa selecionada.');
  });
  /** Relê a lista com o `Link` da página seguinte e vai até ela. */
  async function avancarDePagina(): Promise<void> {
    await trocarDeAnalise(pagina, 'outra-analise');
    pagina.fixture.componentRef.setInput('analiseId', 'analise');
    await assentarComPedidoAberto(pagina.fixture);
    const comProxima = { Link: '</api/x?cursor=segunda-pagina&direction=next>; rel="next"' };
    responderResumo(pagina.http);
    pagina.http.expectOne(daLista).flush([...PESSOAS], { headers: comProxima });
    await assentarComPedidoAberto(pagina.fixture);
    await clicarEm('Próximo');
    responderRelacao(pagina.http);
    await assentarComPedidoAberto(pagina.fixture);
  }

  it('a recusa de uma análise aponta as pessoas dela, mesmo depois de enviar em outra', async () => {
    pagina = await abrirComPessoas(analiseParaIndicar(), PESSOAS, [OUTRA_ANALISE]);
    await confirmarTodas(pagina.fixture);
    const daPrimeira = pagina.http.expectOne(INDICACOES);
    await trocarDeAnalise(pagina, 'outra-analise', [DA_OUTRA_CHAMADA]);
    await marcar(pagina.fixture, TERCEIRA);
    await clicarEm('Indicar banca para 1 pessoa');
    await clicarEm('Confirmar indicação');
    const daOutra = pagina.http.expectOne(INDICACOES_DA_OUTRA);
    await trocarDeAnalise(pagina, 'analise');
    await clicarEm('Ver a indicação sem confirmação');

    recusarPessoa(daPrimeira, `${PREFIXO}ja_tem_banca`, 0);
    await assentarComPedidoAberto(pagina.fixture);
    responderRelacao(pagina.http);
    pagina.http.expectOne(ANALISES).flush({ analises: [analiseParaIndicar()] });
    daOutra.flush(COMPLETA);
    await assentarComPedidoAberto(pagina.fixture);

    expect(tela()).toContain(`${UMA}: Já tem banca nesta análise.`);
    expect(tela()).not.toContain(TERCEIRA);
  });

  it.each([
    { desfecho: 'gravada', status: 201, aviso: 'Banca 1 indicada para 2 pessoas' },
    {
      desfecho: 'recusada',
      status: 409,
      aviso: 'A indicação de 2 pessoas para a Banca 1 não foi gravada',
    },
  ])(
    'a indicação $desfecho com outra análise na tela é dita em aviso',
    async ({ status, aviso }) => {
      pagina = await abrirComPessoas(analiseParaIndicar(), PESSOAS, [OUTRA_ANALISE]);
      await confirmarTodas(pagina.fixture);
      const envio = pagina.http.expectOne(INDICACOES);
      await trocarDeAnalise(pagina, 'outra-analise');

      if (status === 201) envio.flush(COMPLETA);
      else recusar(envio, status, [`${PREFIXO}ja_tem_banca`]);
      await assentarComPedidoAberto(pagina.fixture);

      const avisos = TestBed.inject(NotificationService).notifications();
      expect(avisos.map(({ title }) => title)).toContain(aviso);
    },
  );

  const caixas = (): HTMLInputElement[] => [
    ...pagina.fixture.nativeElement.querySelectorAll('tbody input[type="checkbox"]'),
  ];

  it('marcada uma chamada, a outra fica indisponível com o motivo, e há um só botão', async () => {
    pagina = await abrirComPessoas(analiseParaIndicar(), [...PESSOAS, DA_OUTRA_CHAMADA]);
    await marcar(pagina.fixture, 'Selecionar todas da chamada 1 nesta página');

    expect(tela()).toContain('2 pessoas selecionadas.');
    expect(tela()).toContain('Indique as pessoas de uma chamada por vez.');
    expect(caixas().map((caixa) => caixa.disabled)).toEqual([false, false, true]);
    expect(caixas()[2].getAttribute('aria-describedby')).toBe('indicacao-uma-chamada');

    await clicarEm('Limpar seleção');
    await marcar(pagina.fixture, TERCEIRA);
    expect(caixas().map((caixa) => caixa.disabled)).toEqual([true, true, false]);
    await clicarEm('Indicar banca para 1 pessoa');
    expect(tela()).toContain('Indicar 1 pessoa da chamada 2 para a Banca 1?');
    await clicarEm('Confirmar indicação');
    const pedido = pagina.http.expectOne(INDICACOES_DA_OUTRA);
    expect(pedido.request.body).toMatchObject({ convocacaoIds: ['terceira'] });
    pedido.flush({ quantidade: 1, indicadasEm: '2027-01-29T12:00:00Z' });
    await assentarComPedidoAberto(pagina.fixture);
    responderRelacao(pagina.http);
  });

  it('mudar de página não desfaz a seleção, que segue no envio', async () => {
    pagina = await abrirPagina();
    const comProxima = { Link: '</api/x?cursor=segunda-pagina&direction=next>; rel="next"' };
    pagina.http.expectOne(daLista).flush([PESSOAS[0]], { headers: comProxima });
    await assentarComPedidoAberto(pagina.fixture);
    await marcar(pagina.fixture, UMA);

    await clicarEm('Próximo');
    responderLista(pagina.http.expectOne(daLista), [PESSOAS[1]]);
    await assentarComPedidoAberto(pagina.fixture);
    expect(tela()).toContain('1 pessoa selecionada.');
    await marcar(pagina.fixture, DUAS);
    await clicarEm('Indicar banca para 2 pessoas');
    await clicarEm('Confirmar indicação');

    const pedido = pagina.http.expectOne(INDICACOES);
    expect(pedido.request.body).toMatchObject({ convocacaoIds: ['primeira', 'segunda'] });
    pedido.flush(COMPLETA);
    await assentarComPedidoAberto(pagina.fixture);
    responderRelacao(pagina.http, []);
  });

  const caixaDe = (texto: string): HTMLInputElement =>
    [...pagina.fixture.nativeElement.querySelectorAll('label.checkbox')]
      .find((rotulo) => rotulo.textContent.includes(texto))
      .querySelector('input');

  async function marcarUmaEIrAPagina(pessoas: readonly ConvocacaoDaAnaliseDto[]): Promise<void> {
    pagina = await abrirPagina();
    const comProxima = { Link: '</api/x?cursor=segunda-pagina&direction=next>; rel="next"' };
    pagina.http.expectOne(daLista).flush([PESSOAS[0]], { headers: comProxima });
    await assentarComPedidoAberto(pagina.fixture);
    await marcar(pagina.fixture, UMA);
    await clicarEm('Próximo');
    responderRelacao(pagina.http, pessoas);
    await assentarComPedidoAberto(pagina.fixture);
  }

  it('em página só de outra chamada, "selecionar todas" fica indisponível', async () => {
    await marcarUmaEIrAPagina([DA_OUTRA_CHAMADA]);

    const todas = caixaDe('Selecionar todas da chamada 1 nesta página');
    expect(todas.disabled).toBe(true);
    expect(todas.getAttribute('aria-describedby')).toBe('indicacao-uma-chamada');
  });

  it('quem passou a ter dado faltando depois de marcado ainda se desmarca', async () => {
    await marcarUmaEIrAPagina([{ ...PESSOAS[0], situacao: SEM_DADO.situacao }]);

    expect(caixaDe(UMA).disabled).toBe(false);
    await marcar(pagina.fixture, UMA);
    expect(tela()).not.toContain('selecionada');
    expect(caixas()).toHaveLength(0);
  });

  it('a lista vazia depois de reler não esconde quem segue selecionado', async () => {
    pagina = await abrirComPessoas();
    await confirmarTodas(pagina.fixture);

    recusarPessoa(pagina.http.expectOne(INDICACOES), `${PREFIXO}ja_tem_banca`, 0);
    await assentarComPedidoAberto(pagina.fixture);
    responderRelacao(pagina.http, []);
    pagina.http.expectOne(ANALISES).flush({ analises: [analiseParaIndicar()] });
    await assentarComPedidoAberto(pagina.fixture);
    await clicarEm('Cancelar');

    expect(tela()).toContain('Nenhuma pessoa convocada ainda.');
    expect(tela()).toContain('1 pessoa selecionada.');
    await clicarEm('Limpar seleção');
    expect(tela()).not.toContain('selecionada');
  });
});
