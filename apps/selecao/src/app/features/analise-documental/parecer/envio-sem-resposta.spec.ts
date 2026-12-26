import type { TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  ResultadoDoDocumentoCodigo,
  SituacaoDoCadastroCodigo,
  type CadastroAbertoDto,
  type ParecerVigenteDto,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { CadastroAbertoComponent } from '../cadastro/cadastro-aberto.component';
import { DADOS_DA_PESSOA, cadastroDaPessoa } from '../cadastro/dados-da-pessoa.testing';
import { dadosGuardados } from '../cadastro/dados-guardados.testing';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { PARECER, ParecerNaTela, cadastroAberto } from './parecer.testing';

const CRIADO = { status: 201, statusText: 'Created' };
const AINDA_NAO_SABEMOS = 'Ainda não sabemos se o parecer foi registrado';
const REGISTRADO = 'O parecer foi registrado.';
const NAO_REGISTRADO =
  'O parecer ainda não aparece como registrado. Consulte de novo antes de tentar outra vez.';
const JA_HA_OUTRO =
  /Já há um parecer registrado neste cadastro por Pessoa Exemplo em 05\/02\/2027[^.]*\. Confira abaixo o que vale\./;
const DECISAO_REPETIDA = {
  code: 'uniplus.selecao.parecer_da_banca.repetido',
  detail: 'Mude alguma decisão ou algum texto para registrar de novo.',
};
const SEM_ACESSO =
  'Não foi possível confirmar se o parecer foi registrado, porque você não tem mais acesso a este cadastro. Volte aos cadastros da banca para continuar.';
const TALVEZ_REGISTRADO = 'O parecer pode já ter sido registrado. Sair mesmo assim?';
const ESCOLHAS_PERDIDAS =
  'As escolhas e os textos que você não enviou serão perdidos. Sair mesmo assim?';
const COM_OUTRA_PESSOA = { code: 'uniplus.selecao.avaliacao.nao_atribuida_a_voce' };

const ENVIADO: ParecerVigenteDto = {
  ...PARECER,
  parecerId: 'r2',
  motivoFavoravelId: 'favoravel',
  textoDoAceite: 'Os documentos comprovam a condição.',
  itens: ['i1', 'i2'].map((itemId) => ({
    itemId,
    resultado: ResultadoDoDocumentoCodigo.ACEITO,
    itensDoEdital: [],
  })),
  marcacoes: [],
};

function comParecer(parecerVigente: ParecerVigenteDto): CadastroAbertoDto {
  return cadastroAberto({
    situacao: SituacaoDoCadastroCodigo.CONCLUIDA,
    parecerVigente,
  });
}

describe('envio do parecer sem resultado conhecido', () => {
  let tela: ParecerNaTela;
  let confirmar: ReturnType<typeof vi.fn<(mensagem: string) => boolean>>;

  beforeEach(() => {
    tela = new ParecerNaTela();
    confirmar = vi.fn<(mensagem: string) => boolean>(() => false);
    vi.spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar').mockImplementation(confirmar);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    tela.desmontar();
  });

  const sair = () => tela.fixture.componentInstance.confirmarSaida();
  const botao = () => tela.botao(tela.nomeDoBotaoDeEnviar());

  async function enviar(cadastro = cadastroAberto()): Promise<TestRequest> {
    await tela.abrir(cadastro);
    await tela.aceitarTudo();
    await tela.registrar();
    return tela.pedidoDoParecer();
  }

  async function perderAResposta(pedido: TestRequest): Promise<void> {
    pedido.error(new ProgressEvent('error'));
    await tela.assentar();
  }

  /** A consulta da situação e a releitura que atualiza a tela. */
  async function consultaMostra(cadastro: CadastroAbertoDto, etag = '"1"'): Promise<void> {
    await tela.responder(cadastro, etag);
    await tela.responder(cadastro, etag);
  }

  async function consultaRecusada(status: number): Promise<void> {
    await tela.recusar(tela.pedidoDoCadastro(), status, {});
  }

  it('consulta a API e, com o parecer registrado, não oferece enviar de novo', async () => {
    await perderAResposta(await enviar());

    expect(tela.texto()).toContain(AINDA_NAO_SABEMOS);
    expect(botao().getAttribute('aria-disabled')).toBe('true');
    expect(tela.motivoDo(botao())).toContain('é preciso saber se o parecer foi registrado');
    await consultaMostra(comParecer(ENVIADO), '"2"');

    expect(tela.texto()).toContain(REGISTRADO);
    expect(tela.texto()).not.toContain(AINDA_NAO_SABEMOS);
    expect(tela.texto()).not.toContain('Repetir envio');
    expect(sair()).toBe(true);
    tela.http.expectNone(() => true);
  });

  it('com o parecer não registrado, mantém as escolhas e repete o mesmo pedido', async () => {
    const primeiro = await enviar();
    await perderAResposta(primeiro);

    await consultaMostra(cadastroAberto());

    expect(tela.texto()).toContain(NAO_REGISTRADO);
    expect(document.activeElement?.getAttribute('role')).toBe('status');
    expect(tela.opcao('Comprovante de renda', 'Aceito').checked).toBe(true);
    await tela.registrar();
    const segundo = tela.pedidoDoParecer();
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    expect(segundo.request.headers.get('If-Match')).toBe('"1"');
    expect(segundo.request.body).toEqual(primeiro.request.body);
    segundo.flush({}, CRIADO);
    await tela.assentar();
    await tela.responder(comParecer(ENVIADO), '"2"');
  });

  it('consultado de novo, mostra o parecer que a API terminou de gravar depois', async () => {
    await perderAResposta(await enviar());
    await consultaMostra(cadastroAberto());

    await tela.clicar('Consultar de novo');
    await consultaMostra(comParecer(ENVIADO), '"2"');

    expect(tela.texto()).toContain(REGISTRADO);
    expect(tela.texto()).not.toContain(NAO_REGISTRADO);
    tela.http.expectNone(() => true);
  });

  it('mudada uma decisão antes de consultar de novo, ela não se perde nem consta como enviada', async () => {
    await perderAResposta(await enviar());
    await consultaMostra(cadastroAberto());
    await tela.naoAceitar('Documento de identidade', 'Falta o verso.');

    await tela.clicar('Consultar de novo');
    await consultaMostra(comParecer(ENVIADO), '"2"');

    expect(tela.texto()).toContain(
      `${REGISTRADO} O que você mudou depois do envio não foi incluído.`,
    );
    expect(tela.opcao('Documento de identidade', 'Não aceito').checked).toBe(true);
    expect(tela.documento('Documento de identidade').querySelector('textarea')?.value).toBe(
      'Falta o verso.',
    );
    expect(sair()).toBe(false);
  });

  it('com o cadastro mudado e sem parecer novo, envia com a versão nova e outra chave', async () => {
    const primeiro = await enviar();
    await perderAResposta(primeiro);

    await consultaMostra(cadastroAberto(), '"2"');

    expect(tela.texto()).toContain(NAO_REGISTRADO);
    await tela.registrar();
    const segundo = tela.pedidoDoParecer();
    expect(segundo.request.headers.get('If-Match')).toBe('"2"');
    expect(segundo.request.headers.get('Idempotency-Key')).not.toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    segundo.flush({}, CRIADO);
    await tela.assentar();
    await tela.responder(comParecer(ENVIADO), '"3"');
  });

  it('com parecer diferente já registrado, mostra o que vale e nada envia por cima', async () => {
    await perderAResposta(await enviar());

    await consultaMostra(comParecer(PARECER), '"2"');

    expect(tela.texto()).toMatch(JA_HA_OUTRO);
    expect(botao().textContent?.trim()).toBe('Alterar parecer');
    expect(tela.um('sel-parecer-registrado').textContent).toContain('Indeferida');
    expect(tela.texto()).not.toContain(REGISTRADO);
    tela.http.expectNone(() => true);
  });

  it('novo envio depois do registro que deu certo mostra a decisão repetida', async () => {
    (await enviar()).flush({}, CRIADO);
    await tela.assentar();
    await tela.responder(comParecer(ENVIADO), '"2"');

    await tela.registrar();
    await tela.recusar(tela.pedidoDoParecer(), 409, DECISAO_REPETIDA);
    await tela.responder(comParecer(ENVIADO), '"2"');

    expect(tela.texto()).toContain(DECISAO_REPETIDA.detail);
    expect(botao().textContent?.trim()).toBe('Alterar parecer');
    tela.http.expectNone(() => true);
  });

  it('nova tentativa recusada como repetida reconhece o parecer já registrado', async () => {
    await perderAResposta(await enviar());
    await consultaMostra(cadastroAberto(), '"2"');

    await tela.registrar();
    await tela.recusar(tela.pedidoDoParecer(), 409, DECISAO_REPETIDA);
    await consultaMostra(comParecer(ENVIADO), '"3"');

    expect(tela.texto()).toContain(REGISTRADO);
    tela.http.expectNone(() => true);
  });

  it('se a consulta também falha, o envio fica bloqueado até consultar de novo', async () => {
    await perderAResposta(await enviar());

    tela.pedidoDoCadastro().error(new ProgressEvent('error'));
    await tela.assentar();

    expect(tela.texto()).toContain('porque a consulta também falhou');
    expect(botao().getAttribute('aria-disabled')).toBe('true');
    botao().click();
    tela.http.expectNone(() => true);
    expect(sair()).toBe(false);
    expect(confirmar).toHaveBeenLastCalledWith(TALVEZ_REGISTRADO);
    await tela.clicar('Consultar de novo');
    await consultaMostra(comParecer(ENVIADO), '"2"');
    expect(tela.texto()).toContain(REGISTRADO);
  });

  async function repetirDepoisDeNaoConstar(): Promise<TestRequest> {
    await perderAResposta(await enviar(cadastroAberto(cadastroDaPessoa())));
    await consultaMostra(cadastroAberto(cadastroDaPessoa()));
    await tela.registrar();
    return tela.pedidoDoParecer();
  }

  function esperarFimDoAcesso(): void {
    expect(tela.um('sel-cadastro-retirado').textContent).toContain(SEM_ACESSO);
    expect(tela.texto()).not.toContain(NAO_REGISTRADO);
    expect(dadosGuardados(tela.fixture.componentRef, DADOS_DA_PESSOA)).toEqual([]);
    expect(sair()).toBe(true);
    expect(confirmar).not.toHaveBeenCalled();
  }

  it('repetição recusada por fim do acesso não afirma que nada foi registrado', async () => {
    const repetido = await repetirDepoisDeNaoConstar();

    await tela.recusar(repetido, 409, COM_OUTRA_PESSOA);

    esperarFimDoAcesso();
  });

  it('consulta recusada por falta de acesso descarta os dados', async () => {
    await perderAResposta(await enviar(cadastroAberto(cadastroDaPessoa())));

    await consultaRecusada(404);

    esperarFimDoAcesso();
  });

  async function relerDuranteOEnvio(cadastro: CadastroAbertoDto): Promise<void> {
    const aberto = tela.fixture.debugElement.query(By.directive(CadastroAbertoComponent));
    aberto.injector.get(LeituraDoCadastro).reler();
    await tela.assentar();
    await tela.responder(cadastro, '"2"');
  }

  const COM_OUTRA = cadastroAberto({ atribuidaAMim: false });

  it('o aceite vale com o formulário já fora da tela', async () => {
    const pedido = await enviar();
    await relerDuranteOEnvio(COM_OUTRA);
    expect(tela.todos('sel-formulario-do-parecer')).toHaveLength(0);

    pedido.flush({}, CRIADO);
    await tela.assentar();
    await tela.responder(COM_OUTRA, '"3"');

    expect(tela.texto()).toContain('Parecer registrado.');
  });

  it('a recusa vale com o formulário já fora da tela', async () => {
    const pedido = await enviar();
    await relerDuranteOEnvio(COM_OUTRA);

    await tela.recusar(pedido, 409, COM_OUTRA_PESSOA);

    expect(tela.um('sel-cadastro-retirado').textContent).toContain('O parecer não foi registrado');
  });

  async function perderOAcesso(): Promise<void> {
    await tela.clicar('Mostrar CPF');
    const revelacao = tela.http.expectOne((pedido) => pedido.url.endsWith('/cpf/revelacao'));
    await tela.recusar(revelacao, 404, { code: 'uniplus.selecao.avaliacao.nao_encontrada' });
  }

  it('acesso perdido durante o envio: o aceite que chega é informado', async () => {
    const pedido = await enviar(cadastroAberto(cadastroDaPessoa()));
    await perderOAcesso();

    pedido.flush({}, CRIADO);
    await tela.assentar();

    expect(tela.um('sel-cadastro-retirado').textContent).toContain(REGISTRADO);
    tela.http.expectNone(() => true);
  });

  it('acesso perdido durante o envio: sem resposta, diz que não dá para confirmar', async () => {
    const pedido = await enviar(cadastroAberto(cadastroDaPessoa()));
    await perderOAcesso();

    await perderAResposta(pedido);

    esperarFimDoAcesso();
    tela.http.expectNone(() => true);
  });

  it('sair com envio em andamento pede confirmação, também ao fechar a página', async () => {
    const pedido = await enviar();
    const evento = new Event('beforeunload', { cancelable: true });

    const saiu = sair();
    window.dispatchEvent(evento);

    expect(saiu).toBe(false);
    expect(confirmar).toHaveBeenCalledExactlyOnceWith(TALVEZ_REGISTRADO);
    expect(evento.defaultPrevented).toBe(true);
    pedido.flush({}, CRIADO);
    await tela.assentar();
    await tela.responder(comParecer(ENVIADO), '"2"');
  });

  it.each([
    ['o resultado', async () => tela.decidir('Comprovante de renda', 'Aceito')],
    [
      'uma marcação',
      async () => {
        tela.um<HTMLInputElement>('sel-lista-de-conferencia input[type="radio"]').click();
        await tela.assentar();
      },
    ],
  ])('sair com só %s não enviado pede confirmação', async (_escolha, escolher) => {
    await tela.abrir(
      cadastroAberto({ itensDeConferencia: [{ chave: 'legivel', texto: 'Arquivo legível' }] }),
    );
    expect(sair()).toBe(true);

    await escolher();

    expect(sair()).toBe(false);
    expect(confirmar).toHaveBeenCalledExactlyOnceWith(ESCOLHAS_PERDIDAS);
  });
});
