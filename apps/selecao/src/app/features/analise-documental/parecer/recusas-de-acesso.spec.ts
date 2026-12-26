import { convertToParamMap, type ParamMap } from '@angular/router';
import { SituacaoDoCadastroCodigo } from '@uniplus/shared-data/selecao';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import { DADOS_DA_PESSOA, cadastroDaPessoa } from '../cadastro/dados-da-pessoa.testing';
import { dadosGuardados } from '../cadastro/dados-guardados.testing';
import { ParecerNaTela, cadastroAberto } from './parecer.testing';

const ABRIR = 'Abrir Arquivo 1 de Comprovante de renda (abre em nova aba)';
const DIGITADO = 'O comprovante está sem a assinatura.';
const ENDERECO = 'https://armazenamento.invalid/q1';
const NAO_REGISTRADO = 'O parecer não foi registrado';
const AINDA_NAO_SABEMOS = 'Ainda não sabemos se o parecer foi registrado';
const SAIU = 'Este cadastro saiu da tela';
const TERMINOU = 'Seu acesso a este cadastro terminou';
const SEM_ACESSO =
  'Você não tem mais acesso a este cadastro. Volte aos cadastros da banca para continuar.';
const INDISPONIVEL =
  'Este cadastro não está disponível para você. Volte aos cadastros da banca para continuar.';
const INSCRITO = 'Você tem inscrição neste processo e, por isso, não pode atuar nesta banca.';
const SEM_PERMISSAO = 'Você não tem permissão para esta ação.';
const AFIRMA_QUE_NAO_GRAVOU = /não foi (registrad|gravad)/i;

const NEGADO = { code: 'uniplus.auth.acesso_negado', detail: 'Acesso negado' };
const IMPEDIDO = { code: 'uniplus.auth.impedido_por_inscricao_no_processo' };

const PARAMETROS = { id: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b', avaliacaoId: 'a1' };

describe('recusas no cadastro da análise documental', () => {
  let tela: ParecerNaTela;
  let rota: BehaviorSubject<ParamMap>;

  beforeEach(() => {
    const aba = { opener: window, location: { href: '' }, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
    rota = new BehaviorSubject(convertToParamMap(PARAMETROS));
    tela = new ParecerNaTela(rota);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    tela.desmontar();
  });

  const guardados = (dados = DADOS_DA_PESSOA) => dadosGuardados(tela.fixture.componentRef, dados);
  const pedidoDe = (fim: string) => tela.http.expectOne((pedido) => pedido.url.endsWith(fim));

  async function preencher(): Promise<void> {
    await tela.abrir(cadastroAberto(cadastroDaPessoa()));
    await tela.naoAceitar('Comprovante de renda', DIGITADO);
    await tela.decidir('Documento de identidade', 'Aceito');
  }

  async function recusarORegistro(status: number, corpo: object): Promise<void> {
    await preencher();
    await tela.registrar();
    await tela.recusar(tela.pedidoDoParecer(), status, corpo);
  }

  async function recusarOCpf(status: number, corpo: object): Promise<void> {
    await preencher();
    await tela.clicar('Mostrar CPF');
    await tela.recusar(pedidoDe('/cpf/revelacao'), status, corpo);
  }

  async function recusarOArquivo(status: number, corpo: object): Promise<void> {
    await preencher();
    await tela.clicar(ABRIR);
    await tela.recusar(pedidoDe('/acesso'), status, corpo);
  }

  async function recusarADevolucao(status: number, corpo: object): Promise<void> {
    const concluido = { situacao: SituacaoDoCadastroCodigo.CONCLUIDA, podeDevolver: true };
    await tela.abrir(cadastroAberto({ ...cadastroDaPessoa(), ...concluido }));
    await tela.clicar('Devolver para nova análise');
    await tela.escrever(tela.um('sel-devolver-cadastro-dialog textarea'), DIGITADO);
    await tela.clicar('Confirmar devolução');
    await tela.recusar(pedidoDe('/devolucoes'), status, corpo);
  }

  const ACOES = [
    ['o parecer', recusarORegistro],
    ['o CPF', recusarOCpf],
    ['o arquivo', recusarOArquivo],
    ['a devolução', recusarADevolucao],
  ] as const;

  function linhas(): (string | undefined)[] {
    const mensagem = tela.um('sel-cadastro-retirado');
    expect(document.activeElement).toBe(mensagem);
    return Array.from(mensagem.querySelectorAll('p'), (linha) => linha.textContent?.trim());
  }

  it.each(ACOES)(
    'com %s negado e o cadastro ainda legível, mantém os dados e o digitado',
    async (_acao, recusar) => {
      await recusar(403, NEGADO);

      await tela.responder(cadastroAberto(cadastroDaPessoa()));

      expect(tela.todos('sel-cadastro-retirado')).toHaveLength(0);
      expect(tela.texto()).toContain(SEM_PERMISSAO);
      expect(tela.texto()).not.toContain(NEGADO.detail);
      expect(guardados([DIGITADO, ...DADOS_DA_PESSOA])).toEqual([DIGITADO, ...DADOS_DA_PESSOA]);
    },
  );

  it.each(ACOES)('com %s negado e a consulta sem resposta, nada sai', async (_acao, recusar) => {
    await recusar(403, NEGADO);

    tela.pedidoDoCadastro().error(new ProgressEvent('error'));
    await tela.assentar();

    expect(tela.todos('sel-cadastro-retirado')).toHaveLength(0);
    expect(tela.texto()).toContain(SEM_PERMISSAO);
    expect(guardados([DIGITADO, ...DADOS_DA_PESSOA])).toEqual([DIGITADO, ...DADOS_DA_PESSOA]);
  });

  it.each([
    ['o arquivo', 403, recusarOArquivo, [TERMINOU, SEM_ACESSO]],
    ['o arquivo', 404, recusarOArquivo, [SAIU, INDISPONIVEL]],
    ['a devolução', 403, recusarADevolucao, [TERMINOU, SEM_ACESSO]],
    ['o CPF', 404, recusarOCpf, [SAIU, INDISPONIVEL]],
  ])(
    'com %s negado e a consulta recusada com %s, descarta e avisa',
    async (_acao, statusDaConsulta, recusar, esperado) => {
      await recusar(403, NEGADO);

      await tela.recusar(tela.pedidoDoCadastro(), statusDaConsulta, {});

      expect(linhas()).toEqual(esperado);
      expect(guardados()).toEqual([]);
    },
  );

  it.each([
    ['o parecer', recusarORegistro, NAO_REGISTRADO],
    ['o CPF', recusarOCpf, TERMINOU],
    ['o arquivo', recusarOArquivo, TERMINOU],
    ['a devolução', recusarADevolucao, TERMINOU],
  ])(
    'com %s recusado a quem tem inscrição, descarta sem consultar nem convidar a voltar',
    async (_acao, recusar, titulo) => {
      await recusar(403, IMPEDIDO);

      expect(linhas()).toEqual([titulo, INSCRITO]);
      expect(guardados()).toEqual([]);
    },
  );

  it.each([
    ['o parecer', recusarORegistro, NAO_REGISTRADO],
    ['a devolução', recusarADevolucao, SAIU],
  ])('com %s sem o cadastro (404), diz só que ele não está disponível', async (...caso) => {
    const [, recusar, titulo] = caso;

    await recusar(404, { code: 'uniplus.selecao.avaliacao.nao_encontrada' });

    expect(linhas()).toEqual([titulo, INDISPONIVEL]);
    expect(guardados()).toEqual([]);
  });

  /** A consulta não traz parecer novo, e a pessoa envia de novo. */
  async function repetirOEnvio(): Promise<void> {
    await preencher();
    await tela.registrar();
    tela.pedidoDoParecer().error(new ProgressEvent('error'));
    await tela.assentar();
    expect(tela.texto()).toContain(AINDA_NAO_SABEMOS);
    expect(tela.texto()).not.toMatch(AFIRMA_QUE_NAO_GRAVOU);
    await tela.responder(cadastroAberto(cadastroDaPessoa()));
    await tela.responder(cadastroAberto(cadastroDaPessoa()));
    await tela.registrar();
  }

  it('a repetição recusada não afirma nada antes de a consulta responder', async () => {
    await repetirOEnvio();

    await tela.recusar(tela.pedidoDoParecer(), 422, { detail: 'Envio não aceito.' });

    expect(tela.texto()).toContain(AINDA_NAO_SABEMOS);
    expect(tela.texto()).not.toMatch(AFIRMA_QUE_NAO_GRAVOU);
    await tela.responder(cadastroAberto(cadastroDaPessoa()));
    await tela.responder(cadastroAberto(cadastroDaPessoa()));
    expect(tela.um('sel-formulario-do-parecer').textContent).toContain('Envio não aceito.');
    expect(tela.um('sel-situacao-do-envio').textContent).toContain(
      'O parecer ainda não aparece como registrado.',
    );
  });

  it('a repetição recusada pela publicação tira o cadastro depois da consulta', async () => {
    await repetirOEnvio();

    await tela.recusar(tela.pedidoDoParecer(), 409, {
      code: 'uniplus.selecao.avaliacao.resultado_publicado',
    });
    expect(tela.texto()).not.toMatch(AFIRMA_QUE_NAO_GRAVOU);
    await tela.responder(cadastroAberto(cadastroDaPessoa()));

    expect(tela.um('sel-cadastro-retirado').textContent).toContain(
      'O resultado foi publicado, e este cadastro não recebe mais alterações.',
    );
    expect(tela.um('sel-texto-nao-registrado').textContent).toContain(DIGITADO);
  });

  it('o acesso perdido com a consulta em curso não afirma que o envio se perdeu', async () => {
    await preencher();
    await tela.registrar();
    tela.pedidoDoParecer().error(new ProgressEvent('error'));
    await tela.assentar();
    const consulta = tela.pedidoDoCadastro();

    await tela.clicar('Mostrar CPF');
    await tela.recusar(pedidoDe('/cpf/revelacao'), 404, {
      code: 'uniplus.selecao.avaliacao.nao_encontrada',
    });
    await tela.recusar(consulta, 404, {});

    expect(tela.um('sel-texto-nao-registrado').textContent).toContain(DIGITADO);
    expect(tela.um('sel-cadastro-retirado').textContent).toContain(
      'Não foi possível confirmar se o parecer foi registrado',
    );
    expect(tela.texto()).not.toMatch(AFIRMA_QUE_NAO_GRAVOU);
  });

  it('o texto conservado some ao abrir outro cadastro e não traz dado da pessoa', async () => {
    await recusarOArquivo(404, {});
    expect(tela.um('sel-texto-nao-registrado').textContent).toContain(DIGITADO);
    expect(guardados()).toEqual([]);

    rota.next(convertToParamMap({ ...PARAMETROS, avaliacaoId: 'a2' }));
    await tela.assentar();
    tela.http
      .expectOne(URL_DO_CADASTRO.replace(/a1$/, 'a2'))
      .flush(cadastroAberto({ avaliacaoId: 'a2' }), { headers: { ETag: '"1"' } });
    await tela.assentar();

    expect(tela.texto()).not.toContain(DIGITADO);
    expect(guardados([DIGITADO])).toEqual([]);
  });

  it('depois do fim do acesso, nenhum endereço de arquivo fica guardado', async () => {
    await preencher();
    await tela.clicar(ABRIR);
    pedidoDe('/acesso').flush({ url: ENDERECO, expiraEm: '' });
    await tela.assentar();

    await tela.clicar('Mostrar CPF');
    await tela.recusar(pedidoDe('/cpf/revelacao'), 404, {
      code: 'uniplus.selecao.avaliacao.nao_encontrada',
    });

    expect(tela.todos('sel-cadastro-retirado')).toHaveLength(1);
    expect(guardados([ENDERECO])).toEqual([]);
  });
});
