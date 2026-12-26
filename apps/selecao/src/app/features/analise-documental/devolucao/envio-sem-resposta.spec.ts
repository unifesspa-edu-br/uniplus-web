import type { TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { type CadastroAbertoDto, SituacaoDoCadastroCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { CadastroAbertoComponent } from '../cadastro/cadastro-aberto.component';
import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { PARECER, ParecerNaTela, cadastroAberto } from '../parecer/parecer.testing';
import {
  CADASTRO_DEVOLVIDO,
  DEVOLUCAO_SEM_ACESSO,
  DEVOLUCAO_TALVEZ_REGISTRADA,
  MENSAGENS_DA_DEVOLUCAO,
} from './devolucao-do-cadastro';

const BOTAO = 'Devolver para nova análise';
const ROTA = `${URL_DO_CADASTRO}/devolucoes`;
const CONFIRMAR = 'Confirmar devolução';

const CONCLUIDO = cadastroAberto({
  situacao: SituacaoDoCadastroCodigo.CONCLUIDA,
  atribuidaAMim: false,
  parecerVigente: PARECER,
  podeDevolver: true,
  impedimentosDaDevolucao: [],
});

const DEVOLVIDO = cadastroAberto({
  podeDevolver: false,
  ultimaDevolucao: { justificativa: 'Conferir a renda.', devolvidaEm: '2027-02-06T12:00:00Z' },
});

const COM_OUTRO_PARECER = cadastroAberto({
  ...CONCLUIDO,
  parecerVigente: { ...PARECER, parecerId: 'r2', numero: 3 },
});

describe('devolução sem resultado conhecido', () => {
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
  const dialogo = () => tela.um<HTMLDialogElement>('dialog');

  async function enviar(): Promise<TestRequest> {
    await tela.abrir(CONCLUIDO);
    await tela.clicar(BOTAO);
    await tela.escrever(tela.um('dialog textarea'), 'Conferir a renda.');
    await tela.clicar(CONFIRMAR);
    return tela.http.expectOne(ROTA);
  }

  async function perderAResposta(pedido: TestRequest): Promise<void> {
    pedido.error(new ProgressEvent('error'));
    await tela.assentar();
  }

  /** A consulta da situação e a releitura que atualiza a tela. */
  async function consultaMostra(cadastro: CadastroAbertoDto): Promise<void> {
    await tela.responder(cadastro);
    await tela.responder(cadastro);
  }

  it('com o cadastro devolvido, informa e não oferece repetir', async () => {
    await perderAResposta(await enviar());

    expect(tela.texto()).toContain(MENSAGENS_DA_DEVOLUCAO.consultando);
    await consultaMostra(DEVOLVIDO);

    expect(tela.texto()).toContain(CADASTRO_DEVOLVIDO);
    expect(tela.todos('dialog[open]')).toHaveLength(0);
    expect(sair()).toBe(true);
    tela.http.expectNone(() => true);
  });

  it('com o cadastro não devolvido, mantém a justificativa e repete o mesmo pedido', async () => {
    const primeiro = await enviar();
    await perderAResposta(primeiro);

    await consultaMostra(CONCLUIDO);

    expect(tela.texto()).toContain(MENSAGENS_DA_DEVOLUCAO['nao-registrado']);
    expect(tela.um<HTMLTextAreaElement>('dialog textarea').value).toBe('Conferir a renda.');
    await tela.clicar(CONFIRMAR);
    const segundo = tela.http.expectOne(ROTA);
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    segundo.flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();
    await tela.responder(DEVOLVIDO);
  });

  it('repetida a devolução e recusada pela API, consulta e mostra que já foi devolvido', async () => {
    await perderAResposta(await enviar());
    await consultaMostra(CONCLUIDO);

    await tela.clicar(CONFIRMAR);
    await tela.recusar(tela.http.expectOne(ROTA), 409, {
      code: 'uniplus.selecao.avaliacao.nao_concluida',
    });
    await consultaMostra(DEVOLVIDO);

    expect(tela.texto()).toContain(CADASTRO_DEVOLVIDO);
    expect(tela.todos('dialog[open]')).toHaveLength(0);
    tela.http.expectNone(() => true);
  });

  it('justificativa mudada antes de consultar de novo fica na tela para copiar', async () => {
    await perderAResposta(await enviar());
    await consultaMostra(CONCLUIDO);
    await tela.escrever(tela.um('dialog textarea'), 'Conferir também a identidade.');

    await tela.clicar('Consultar de novo');
    await consultaMostra(DEVOLVIDO);

    expect(tela.texto()).toContain(CADASTRO_DEVOLVIDO);
    expect(tela.um('sel-escritos-por-copiar').textContent).toContain(
      'Conferir também a identidade.',
    );
    expect(sair()).toBe(false);
  });

  it('quem deixa de conduzir depois da consulta tem a justificativa para copiar', async () => {
    await perderAResposta(await enviar());

    await consultaMostra({ ...CONCLUIDO, podeDevolver: null });

    expect(tela.um('sel-escritos-por-copiar').textContent).toContain('Conferir a renda.');
    expect(tela.todos('dialog[open]')).toHaveLength(0);
  });

  it('com parecer novo, não confirma a devolução, mostra o que vale e não reenvia', async () => {
    await perderAResposta(await enviar());

    await consultaMostra(COM_OUTRO_PARECER);

    expect(tela.texto()).toContain(MENSAGENS_DA_DEVOLUCAO.diferente);
    expect(tela.um('sel-escritos-por-copiar').textContent).toContain('Conferir a renda.');
    expect(tela.texto()).not.toContain(MENSAGENS_DA_DEVOLUCAO['nao-registrado']);
    expect(tela.todos('dialog[open]')).toHaveLength(0);
    tela.http.expectNone(() => true);
  });

  it('com a consulta sem resposta, só libera depois de consultar de novo', async () => {
    await perderAResposta(await enviar());

    await tela.recusar(tela.pedidoDoCadastro(), 500, {});

    expect(tela.texto()).toContain(MENSAGENS_DA_DEVOLUCAO['sem-consulta']);
    expect(tela.botao(CONFIRMAR).getAttribute('aria-disabled')).toBe('true');
    expect(tela.motivoDo(tela.botao(CONFIRMAR))).toContain('é preciso saber se o cadastro');
    expect(sair()).toBe(false);
    expect(confirmar).toHaveBeenCalledWith(`${DEVOLUCAO_TALVEZ_REGISTRADA} Sair mesmo assim?`);

    await tela.clicar('Consultar de novo');
    await consultaMostra(CONCLUIDO);
    expect(tela.texto()).toContain(MENSAGENS_DA_DEVOLUCAO['nao-registrado']);
  });

  it('reaberto o diálogo, consulta mesmo que o cadastro já não possa ser devolvido', async () => {
    await perderAResposta(await enviar());
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});
    await tela.clicar('Cancelar');
    const aberto = tela.fixture.debugElement.query(By.directive(CadastroAbertoComponent));
    aberto.injector.get(LeituraDoCadastro).reler();
    await tela.assentar();
    await tela.responder(cadastroAberto({ podeDevolver: false }), '"2"');

    await tela.clicar(BOTAO);
    expect(tela.texto()).toContain(MENSAGENS_DA_DEVOLUCAO['sem-consulta']);
    await tela.clicar('Consultar de novo');
    await consultaMostra(DEVOLVIDO);

    expect(tela.texto()).toContain(CADASTRO_DEVOLVIDO);
  });

  async function negarAConfirmacaoDoAcesso(): Promise<void> {
    const aberto = tela.fixture.debugElement.query(By.directive(CadastroAbertoComponent));
    void aberto.injector.get(LeituraDoCadastro).conferirAcesso();
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});
  }

  const MUDADO = 'Conferir também a identidade.';
  const copia = () => tela.um('sel-escritos-por-copiar').textContent;

  async function reabrirSemResultadoComOTextoMudadoGuardado(): Promise<void> {
    await perderAResposta(await enviar());
    await consultaMostra(CONCLUIDO);
    await tela.escrever(tela.um('dialog textarea'), MUDADO);
    await tela.clicar('Consultar de novo');
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});
    await negarAConfirmacaoDoAcesso();
    await tela.clicar('Confirmar o acesso de novo');
    await tela.responder(CONCLUIDO);
    await tela.clicar(BOTAO);
  }

  it('reaberto sem resultado conhecido, o texto mudado continua na página para copiar', async () => {
    await reabrirSemResultadoComOTextoMudadoGuardado();

    expect(copia()).toContain(MUDADO);
  });

  it('fechado de novo sem o acesso confirmado, o texto mudado não é trocado pelo enviado', async () => {
    await reabrirSemResultadoComOTextoMudadoGuardado();

    await negarAConfirmacaoDoAcesso();

    expect(copia()).toContain(MUDADO);
  });

  it.each([
    ['o parecer é outro', COM_OUTRO_PARECER],
    ['a pessoa deixa de conduzir', { ...CONCLUIDO, podeDevolver: null }],
    ['a devolução aparece registrada', DEVOLVIDO],
  ])('o texto mudado continua guardado quando a consulta mostra que %s', async (_caso, lido) => {
    await reabrirSemResultadoComOTextoMudadoGuardado();

    await tela.clicar('Consultar de novo');
    await consultaMostra(lido);

    expect(copia()).toContain(MUDADO);
  });

  const campo = () => tela.um<HTMLTextAreaElement>('dialog textarea').value;

  it('liberado o campo, traz o texto mudado, e é ele que confirmar envia', async () => {
    await reabrirSemResultadoComOTextoMudadoGuardado();
    await tela.clicar('Consultar de novo');
    await consultaMostra(CONCLUIDO);

    expect(campo()).toBe(MUDADO);
    await tela.clicar(CONFIRMAR);
    const segundo = tela.http.expectOne(ROTA);

    expect(segundo.request.body).toEqual({ justificativa: MUDADO });
    segundo.flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();
    await tela.responder(DEVOLVIDO);
    expect(tela.todos('sel-escritos-por-copiar')).toHaveLength(0);
  });

  async function cancelarSemSaberOResultado(): Promise<void> {
    await perderAResposta(await enviar());
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});
    await tela.clicar('Cancelar');
  }

  it('cancelado sem resultado, o texto enviado fica para copiar se o parecer for outro', async () => {
    await cancelarSemSaberOResultado();

    await tela.clicar('Consultar de novo');
    await consultaMostra(COM_OUTRO_PARECER);

    expect(copia()).toContain('Conferir a renda.');
    expect(sair()).toBe(false);
  });

  it('cancelado sem resultado e não registrado, o texto enviado volta ao campo', async () => {
    await cancelarSemSaberOResultado();
    await tela.clicar('Consultar de novo');
    await consultaMostra(CONCLUIDO);

    await tela.clicar(BOTAO);

    expect(campo()).toBe('Conferir a renda.');
  });

  it('cancelado sem resultado e registrado, não sobra texto para copiar', async () => {
    await cancelarSemSaberOResultado();

    await tela.clicar('Consultar de novo');
    await consultaMostra(DEVOLVIDO);

    expect(tela.todos('sel-escritos-por-copiar')).toHaveLength(0);
    expect(sair()).toBe(true);
  });

  it('sem resultado, quem deixa de conduzir consulta pela página, sem botão que não abre', async () => {
    await cancelarSemSaberOResultado();

    const aberto = tela.fixture.debugElement.query(By.directive(CadastroAbertoComponent));
    aberto.injector.get(LeituraDoCadastro).reler();
    await tela.assentar();
    await tela.responder({ ...CONCLUIDO, podeDevolver: null }, '"2"');

    expect(tela.texto()).not.toContain(BOTAO);
    expect(tela.texto()).toContain('Consultar de novo');
    expect(copia()).toContain('Conferir a renda.');
  });

  it('a releitura que falha e é repetida não troca o que se escrevia pelo enviado', async () => {
    await perderAResposta(await enviar());
    await tela.responder(CONCLUIDO);
    await tela.escrever(tela.um('dialog textarea'), MUDADO);
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});

    await tela.clicar('Tentar novamente');
    await tela.responder(CONCLUIDO);

    expect(campo()).toBe(MUDADO);
  });

  it('cancelar com o campo liberado desiste também do que estava guardado', async () => {
    await cancelarSemSaberOResultado();
    await tela.clicar(BOTAO);
    await tela.clicar('Consultar de novo');
    await consultaMostra(CONCLUIDO);

    await tela.clicar('Cancelar');

    expect(tela.todos('sel-escritos-por-copiar')).toHaveLength(0);
    expect(sair()).toBe(true);
  });

  it('recusado o envio com o diálogo reaberto, cancelar não deixa texto para copiar', async () => {
    const pedido = await enviar();
    await negarAConfirmacaoDoAcesso();
    await tela.clicar('Confirmar o acesso de novo');
    await tela.responder(CONCLUIDO);
    await tela.clicar(BOTAO);
    await tela.recusar(pedido, 422, {});
    await tela.responder(CONCLUIDO);

    await tela.clicar('Cancelar');

    expect(tela.todos('sel-escritos-por-copiar')).toHaveLength(0);
    expect(sair()).toBe(true);
  });

  it('registrada a devolução, o texto enviado guardado pela tela não fica para copiar', async () => {
    const pedido = await enviar();
    await negarAConfirmacaoDoAcesso();

    pedido.flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();
    await tela.responder(DEVOLVIDO);

    expect(tela.todos('sel-escritos-por-copiar')).toHaveLength(0);
    expect(sair()).toBe(true);
  });

  it('com o acesso encerrado, não afirma que o cadastro não foi devolvido', async () => {
    await perderAResposta(await enviar());

    await tela.recusar(tela.pedidoDoCadastro(), 404, {});

    expect(tela.um('sel-cadastro-retirado').textContent).toContain(DEVOLUCAO_SEM_ACESSO);
    expect(tela.texto()).not.toContain(MENSAGENS_DA_DEVOLUCAO['nao-registrado']);
    expect(sair()).toBe(true);
    tela.http.expectNone(() => true);
  });

  it('com o envio em andamento, sair avisa e o diálogo não fecha', async () => {
    const pedido = await enviar();

    expect(sair()).toBe(false);
    expect(confirmar).toHaveBeenCalledWith(`${DEVOLUCAO_TALVEZ_REGISTRADA} Sair mesmo assim?`);
    await tela.clicar('Cancelar');
    expect(dialogo().open).toBe(true);

    pedido.flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();
    await tela.responder(DEVOLVIDO);
    expect(tela.texto()).toContain('Cadastro devolvido para nova análise.');
  });
});
