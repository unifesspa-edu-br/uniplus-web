import type { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { SituacaoDoCadastroCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SEM_CAPACIDADES } from '../../acesso/capacidades-na-banca';
import { capacidadesDoTeste } from '../../acesso/capacidades-na-banca.testing';
import {
  BANCA,
  URL_DA_BANCA,
  abrirCom,
  assentar,
  botoes,
  cadastro,
  clicar,
  montar,
  pedidoDaLista,
  pedidoDeAssuncao,
  pedidoDoResumo,
  recusar,
  responder,
  responderReexamesVazios,
  resumo,
  texto,
  type Fixture,
  type Montagem,
} from './analise-documental.testing';
import {
  abrirDialogo,
  cadastros,
  campoDaPessoa,
  caixasDasLinhas,
  confirmar,
  dialogo,
  marcar,
  pedidoDaAtribuicao,
  pedidoDasPessoas,
  preencher,
  resumoDeQuemConduz,
} from './atribuicao.testing';
import { dadosGuardados } from './cadastro/dados-guardados.testing';

const NOMES = ['Pessoa Candidata 1', 'Pessoa Candidata 2', '2027000001', '2027000002'];
const TERMO = 'trecho buscado';
const AVISO_DE_REPETICAO = 'Este é o envio anterior, sem confirmação (';
const JUSTIFICATIVA = 'Redistribuição por afastamento.';
const SEM_BANCA = 'Não foi possível abrir esta banca';
const INSCRITO = 'Você não pode atuar nesta análise';
const PROCESSO_NAO_ENCONTRADO = { code: 'uniplus.selecao.processo_seletivo.nao_encontrado' };
const IMPEDIDO = { code: 'uniplus.auth.impedido_por_inscricao_no_processo' };
const NAO_ENCONTRADO = 'uniplus.selecao.avaliacao.nao_encontrada';
const INDISPONIVEL = 'Este cadastro não está disponível para você.';
const SEM_PERMISSAO = 'Você não tem permissão para esta ação.';
const CRIADO = { status: 201, statusText: 'Created' };

describe('o acesso à banca termina na lista de cadastros', () => {
  let montagem: Montagem;
  let http: HttpTestingController;
  let fixture: Fixture;

  beforeEach(() => {
    montagem = montar();
    http = montagem.http;
  });

  afterEach(() => {
    http.verify({ ignoreCancelled: true });
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  const guardados = (...outros: string[]) =>
    dadosGuardados(fixture.componentRef, [...NOMES, ...outros]);
  const titulo = () => (fixture.nativeElement as HTMLElement).querySelector('h1');
  const pedidoDaBusca = () => http.expectOne(`${URL_DA_BANCA}/avaliacoes/busca`);

  async function abrir(regras = resumo()): Promise<void> {
    fixture = await abrirCom(http, cadastros(2), regras);
    expect(guardados()).toEqual(NOMES);
  }

  async function buscar(): Promise<void> {
    const campo = fixture.nativeElement.querySelector('input[type="search"]') as HTMLInputElement;
    campo.value = TERMO;
    campo.dispatchEvent(new Event('input'));
    await clicar(fixture, 'Buscar');
    pedidoDaBusca().flush({ itens: cadastros(2), haMais: false });
    await assentar(fixture);
  }

  async function assumirComSucesso(): Promise<void> {
    await clicar(fixture, 'Assumir');
    pedidoDeAssuncao(http).flush({}, CRIADO);
    await assentar(fixture);
    await responder(fixture, http, cadastros(2));
    expect(texto(fixture)).toContain('Cadastro assumido');
  }

  /** Relê tudo o que está em tela; devolve as leituras da lista, da busca e do resumo. */
  async function atualizar(): Promise<Record<'lista' | 'busca' | 'resumo', TestRequest>> {
    await clicar(fixture, 'Atualizar lista');
    return { lista: pedidoDaLista(http), busca: pedidoDaBusca(), resumo: pedidoDoResumo(http) };
  }

  function esperarSemNada(mensagem: string): void {
    expect(texto(fixture)).toContain(mensagem);
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('table, dialog')).toHaveLength(
      0,
    );
    expect(NOMES.filter((dado) => texto(fixture).includes(dado))).toEqual([]);
    expect(guardados(TERMO, JUSTIFICATIVA)).toEqual([]);
  }

  it.each([
    ['lista', 404, PROCESSO_NAO_ENCONTRADO, SEM_BANCA],
    ['busca', 404, PROCESSO_NAO_ENCONTRADO, SEM_BANCA],
    ['resumo', 404, PROCESSO_NAO_ENCONTRADO, SEM_BANCA],
    ['lista', 403, IMPEDIDO, INSCRITO],
    ['busca', 403, IMPEDIDO, INSCRITO],
    ['resumo', 403, IMPEDIDO, INSCRITO],
  ] as const)(
    'a recusa da %s com %s não deixa nome na tela nem na memória',
    async (leitura, status, corpo, mensagem) => {
      await abrir();
      await assumirComSucesso();
      await buscar();
      expect(guardados(TERMO)).toEqual([...NOMES, TERMO]);

      const pedidos = await atualizar();
      recusar(pedidos[leitura], status, corpo);
      await assentar(fixture);

      esperarSemNada(mensagem);
      const demais = Object.values(pedidos).filter((pedido) => pedido !== pedidos[leitura]);
      expect(demais.map((pedido) => pedido.cancelled)).toEqual([true, true]);
      expect(document.activeElement).toBe(titulo());
    },
  );

  it('descarta também o marcado, o buscado, o diálogo aberto e o envio sem confirmação', async () => {
    await abrir(resumoDeQuemConduz());
    await buscar();
    await marcar(fixture, 0, 1);
    await abrirDialogo(fixture, http);
    await preencher(fixture, 'd1', JUSTIFICATIVA);
    await confirmar(fixture);
    pedidoDaAtribuicao(http).error(new ProgressEvent('error'));
    await assentar(fixture);
    expect(guardados(TERMO, JUSTIFICATIVA)).toEqual([...NOMES, TERMO, JUSTIFICATIVA]);

    recusar((await atualizar()).resumo, 404, PROCESSO_NAO_ENCONTRADO);
    await assentar(fixture);

    esperarSemNada(SEM_BANCA);
    expect(document.activeElement).toBe(titulo());
  });

  it('descarta o pedido de assumir que ficou sem confirmação', async () => {
    await abrir();
    await clicar(fixture, 'Assumir');
    pedidoDeAssuncao(http).error(new ProgressEvent('error'));
    await assentar(fixture);

    await clicar(fixture, 'Atualizar lista');
    recusar(pedidoDaLista(http), 404, PROCESSO_NAO_ENCONTRADO);
    await assentar(fixture);

    esperarSemNada(SEM_BANCA);
  });

  it.each([
    [404, PROCESSO_NAO_ENCONTRADO, SEM_BANCA],
    [403, IMPEDIDO, INSCRITO],
  ])('a recusa %s ao assumir encerra na hora, sem reler', async (status, corpo, mensagem) => {
    await abrir();
    await clicar(fixture, 'Assumir');

    recusar(pedidoDeAssuncao(http), status, corpo);
    await assentar(fixture);

    esperarSemNada(mensagem);
    expect(document.activeElement).toBe(titulo());
  });

  it('o cadastro que a banca não encontra ao assumir sai só quando a releitura não o traz', async () => {
    await abrir();
    await clicar(fixture, 'Assumir');

    recusar(pedidoDeAssuncao(http), 404, { code: NAO_ENCONTRADO });
    await assentar(fixture);
    await responder(fixture, http, [cadastro({ avaliacaoId: 'a2' })]);

    expect(texto(fixture)).not.toContain('Pessoa Candidata 1');
    expect(texto(fixture)).toContain('Pessoa Candidata 2');
    expect(texto(fixture)).toContain(INDISPONIVEL);
  });

  it('o aviso da repetição não fica guardado depois que o envio termina', async () => {
    await abrir();
    await clicar(fixture, 'Assumir');
    pedidoDeAssuncao(http).error(new ProgressEvent('error'));
    await assentar(fixture);
    expect(guardados(AVISO_DE_REPETICAO)).toContain(AVISO_DE_REPETICAO);

    await clicar(fixture, 'Repetir envio');
    pedidoDeAssuncao(http).flush({}, CRIADO);
    await assentar(fixture);
    await responder(fixture, http, [cadastro({ avaliacaoId: 'a2' })]);

    expect(guardados(AVISO_DE_REPETICAO)).not.toContain(AVISO_DE_REPETICAO);
  });

  it('a busca leva a confirmação que cita a pessoa', async () => {
    await abrir();
    await assumirComSucesso();

    await buscar();

    expect(texto(fixture)).not.toContain('Cadastro assumido');
  });

  it('a releitura da lista leva a confirmação que cita a pessoa', async () => {
    await abrir();
    await assumirComSucesso();
    expect(texto(fixture)).toContain('Cadastro assumido: inscrição 2027000001');

    await clicar(fixture, 'Atualizar lista');
    await responder(fixture, http, [cadastro({ avaliacaoId: 'a2' })]);

    expect(texto(fixture)).not.toContain('Cadastro assumido');
    expect(texto(fixture)).not.toContain('Pessoa Candidata 1');
  });

  it('a permissão negada numa ação tem o mesmo texto ao assumir e ao atribuir', async () => {
    await abrir();
    await clicar(fixture, 'Assumir');
    recusar(pedidoDeAssuncao(http), 403, { code: 'uniplus.auth.acesso_negado' });
    await assentar(fixture);
    await responder(fixture, http, cadastros(2));
    expect(texto(fixture)).toContain(SEM_PERMISSAO);
  });

  it('a permissão negada ao atribuir mantém a lista quando ela ainda responde', async () => {
    recusar(await atribuirOsDois(), 403, { code: 'uniplus.auth.acesso_negado' });
    await assentar(fixture);
    await responder(fixture, http, cadastros(2), resumoDeQuemConduz());

    expect(texto(fixture)).toContain(SEM_PERMISSAO);
    expect(guardados()).toEqual(NOMES);
  });

  it.each([
    [409, 'uniplus.selecao.ato_da_banca.designacao_mudou'],
    [409, 'uniplus.selecao.avaliacao.ja_atribuida'],
    [403, 'uniplus.auth.acesso_negado'],
  ])('a recusa %s %s ao assumir deixa a releitura decidir', async (status, code) => {
    await abrir();
    await clicar(fixture, 'Assumir');

    recusar(pedidoDeAssuncao(http), status, { code });
    await assentar(fixture);
    await responder(fixture, http, cadastros(2));

    expect(guardados()).toEqual(NOMES);
    expect(botoes(fixture, 'Assumir')).toHaveLength(2);
  });

  async function atribuirOsDois(): Promise<TestRequest> {
    await abrir(resumoDeQuemConduz());
    await marcar(fixture, 0, 1);
    await abrirDialogo(fixture, http);
    await preencher(fixture, 'd1', JUSTIFICATIVA);
    await confirmar(fixture);
    return pedidoDaAtribuicao(http);
  }

  it('o processo não encontrado ao atribuir tira só a condução quando a lista ainda responde', async () => {
    recusar(await atribuirOsDois(), 404, PROCESSO_NAO_ENCONTRADO);
    await assentar(fixture);
    await responder(fixture, http, cadastros(2));

    expect(guardados()).toEqual(NOMES);
    expect(botoes(fixture, 'Atribuir ou redistribuir')).toHaveLength(0);
    expect(caixasDasLinhas(fixture)).toHaveLength(0);
  });

  it('o impedimento por inscrição ao atribuir encerra na hora', async () => {
    recusar(await atribuirOsDois(), 403, IMPEDIDO);
    await assentar(fixture);

    esperarSemNada(INSCRITO);
    expect(document.activeElement).toBe(titulo());
  });

  it.each([
    [404, PROCESSO_NAO_ENCONTRADO, SEM_BANCA],
    [403, IMPEDIDO, INSCRITO],
  ])('a recusa %s ao ler as pessoas da banca relê a lista', async (status, corpo, mensagem) => {
    await abrir(resumoDeQuemConduz());
    await marcar(fixture, 0, 1);
    await clicar(fixture, 'Atribuir ou redistribuir');

    recusar(pedidoDasPessoas(http), status, corpo);
    await assentar(fixture);
    recusar(pedidoDaLista(http), status, corpo);
    pedidoDoResumo(http);
    await assentar(fixture);

    esperarSemNada(mensagem);
  });

  async function encerrarPelaLista(): Promise<TestRequest> {
    await clicar(fixture, 'Atualizar lista');
    const lista = pedidoDaLista(http);
    const emLeitura = pedidoDoResumo(http);
    recusar(lista, 404, PROCESSO_NAO_ENCONTRADO);
    await assentar(fixture);
    return emLeitura;
  }

  it('a resposta de assumir que chega depois do fim não traz nada de volta', async () => {
    await abrir();
    await clicar(fixture, 'Assumir');
    const atrasado = pedidoDeAssuncao(http);
    const emLeitura = await encerrarPelaLista();

    atrasado.flush({}, CRIADO);
    await assentar(fixture);

    expect(emLeitura.cancelled).toBe(true);
    esperarSemNada(SEM_BANCA);
    http.expectNone(() => true);
  });

  it('a resposta de atribuir que chega depois do fim não traz nada de volta', async () => {
    const atrasado = await atribuirOsDois();
    await encerrarPelaLista();

    atrasado.flush({ atribuidaEm: '2027-01-12T15:00:00Z', atribuicoes: [] }, CRIADO);
    await assentar(fixture);

    esperarSemNada(SEM_BANCA);
    http.expectNone(() => true);
  });

  it.each([
    ['de rede', (pedido: TestRequest) => pedido.error(new ProgressEvent('error'))],
    ['503', (pedido: TestRequest) => recusar(pedido, 503, {})],
  ])('a falha %s ao assumir ou ao ler as regras conserva os dados', async (_falha, falhar) => {
    await abrir();
    await clicar(fixture, 'Assumir');
    falhar(pedidoDeAssuncao(http));
    await assentar(fixture);

    await clicar(fixture, 'Atualizar lista');
    pedidoDaLista(http).flush(cadastros(2));
    falhar(pedidoDoResumo(http));
    await assentar(fixture);

    expect(guardados()).toEqual(NOMES);
    expect(botoes(fixture, 'Repetir envio')).toHaveLength(1);
  });

  it('a falha de rede ao atribuir conserva o diálogo e o que foi escrito', async () => {
    (await atribuirOsDois()).error(new ProgressEvent('error'));
    await assentar(fixture);

    expect(guardados(JUSTIFICATIVA)).toEqual([...NOMES, JUSTIFICATIVA]);
    expect(dialogo(fixture)?.open).toBe(true);
    expect(campoDaPessoa(fixture)).toBeNull();
  });

  it('trocar de banca não leva nada da anterior e põe o foco no título', async () => {
    const outra = { ...BANCA, bancaId: 'c', nome: 'Outra banca' };
    capacidadesDoTeste.set({ ...SEM_CAPACIDADES, bancasDeAvaliacao: [BANCA, outra] });
    await abrir();
    await assumirComSucesso();
    await buscar();
    botoes(fixture, 'Atualizar lista')[0].focus();

    montagem.trocarDeBanca('c');
    await assentar(fixture);
    const url = URL_DA_BANCA.replace(/b$/, 'c');
    const daOutra = cadastro({
      avaliacaoId: 'a9',
      situacao: SituacaoDoCadastroCodigo.DISPONIVEL,
    });
    pedidoDaLista(http, url).flush([daOutra]);
    pedidoDoResumo(http, url).flush(resumo());
    responderReexamesVazios(http, url);
    await assentar(fixture);

    expect(guardados(TERMO)).toEqual([]);
    expect(texto(fixture)).not.toContain('Cadastro assumido');
    expect(texto(fixture)).toContain('Pessoa Candidata 9');
    expect(document.activeElement).toBe(titulo());
  });
});
