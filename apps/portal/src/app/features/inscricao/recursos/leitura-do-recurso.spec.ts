import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  CLASSIFICACAO,
  CenarioDoRecurso,
  FORMULARIO_DO_RECURSO,
  IDENTIFICACAO,
  JUSTIFICATIVA,
  NOTA,
  PRAZO_TERMINADO,
  TERMO,
  naLista,
  naListaComRecurso,
  recursoGravado,
  recusar,
} from './recurso.testing';

describe('LeituraDoRecurso', () => {
  let cenario: CenarioDoRecurso;

  beforeEach(() => {
    cenario = CenarioDoRecurso.preparar();
  });

  afterEach(() => cenario.api.verify());

  it('abre para apresentar com o formulário vazio e a decisão única marcada', () => {
    const { leitura } = cenario;
    leitura.carregar(IDENTIFICACAO);
    expect(leitura.estado()).toBe('carregando');
    cenario.responderLista(naLista());
    cenario.responderFormulario();

    expect(leitura.estado()).toBe('pronto');
    expect(leitura.modo()).toBe('apresentar');
    expect(leitura.partida()).toMatchObject({
      formulario: FORMULARIO_DO_RECURSO,
      inicial: { respostas: {}, grupos: {} },
      termosAceitos: [],
      decisoesMarcadas: [CLASSIFICACAO.decisao],
    });
    expect(leitura.fimDoPrazo()).toBe('até as 23h59 de 28/01/2027 (horário de Belém)');
    expect(leitura.versaoGravada()).toBeNull();
    expect(leitura.avisoDeSoLeitura()).toBeNull();
  });

  it('abre para alterar com o que a última versão tem, e a decisão nova sem marca', () => {
    const { leitura } = cenario;
    cenario.abrirParaAlterar(
      2,
      naListaComRecurso(2, { decisoesContestaveis: [CLASSIFICACAO, NOTA] }),
    );

    expect(leitura.modo()).toBe('alterar');
    expect(leitura.eTag()).toBe('"2"');
    expect(leitura.versaoGravada()?.numero).toBe(2);
    expect(leitura.decisoesJaContestadas()).toEqual([CLASSIFICACAO]);
    expect(leitura.decisoesMarcaveis()).toEqual([NOTA]);
    expect(leitura.partida()).toMatchObject({
      inicial: { respostas: { [JUSTIFICATIVA]: 'Texto gravado na versão 2.' } },
      termosAceitos: [TERMO.codigo],
      decisoesMarcadas: [],
    });
  });

  it('com o prazo terminado e recurso enviado, só consulta, sem pedir o formulário', () => {
    const { leitura } = cenario;
    leitura.carregar(IDENTIFICACAO);
    const contestada = { ...CLASSIFICACAO, contestada: true };
    cenario.responderLista(
      naListaComRecurso(3, { ...PRAZO_TERMINADO, decisoesContestaveis: [contestada, NOTA] }),
    );

    expect(leitura.modo()).toBe('soLeitura');
    expect(leitura.partida()).toBeNull();
    expect(leitura.prazoEncerrado()).toBe(true);
    expect(leitura.avisoDeSoLeitura()).toBe(
      'O prazo do recurso terminou. Vale a versão 3, enviada em 27/01/2027, 11:05, horário de Belém.',
    );
    expect(leitura.decisoesJaContestadas()).toEqual([contestada]);
    expect(leitura.decisoesMarcaveis()).toEqual([]);
  });

  it('com o prazo terminado sem recurso, diz que nenhum foi enviado', () => {
    cenario.leitura.carregar(IDENTIFICACAO);
    cenario.responderLista(naLista(PRAZO_TERMINADO));

    expect(cenario.leitura.avisoDeSoLeitura()).toBe(
      'O prazo do recurso terminou. Nenhum recurso foi enviado.',
    );
  });

  it('outro impedimento aparece com o texto da API', () => {
    const mensagem = 'O sistema ainda não consegue identificar as decisões.';
    cenario.leitura.carregar(IDENTIFICACAO);
    cenario.responderLista(
      naLista({ podeApresentar: false, impedimento: { codigo: 'outro', mensagem } }),
    );

    expect(cenario.leitura.prazoEncerrado()).toBe(false);
    expect(cenario.leitura.avisoDeSoLeitura()).toBe(mensagem);
  });

  it('o prazo que termina entre a lista e a leitura do recurso abre só para consulta', () => {
    cenario.leitura.carregar(IDENTIFICACAO);
    cenario.responderLista(naListaComRecurso(1));
    cenario.responderRecurso(recursoGravado(1, { podeAlterar: false }));
    cenario.responderFormulario();

    expect(cenario.leitura.modo()).toBe('soLeitura');
    expect(cenario.leitura.prazoEncerrado()).toBe(true);
    expect(cenario.leitura.partida()).toBeNull();
  });

  it('o prazo que não está na lista da pessoa é falha definitiva', () => {
    cenario.leitura.carregar(IDENTIFICACAO);
    cenario.responderLista(naLista({ prazoDeRecursoId: 'outro-prazo' }));

    expect(cenario.leitura.estado()).toBe('falha');
    expect(cenario.leitura.falha()?.definitiva).toBe(true);
  });

  it('a falha passageira permite tentar de novo', () => {
    const { leitura } = cenario;
    leitura.carregar(IDENTIFICACAO);
    cenario.pedidoDaLista().error(new ProgressEvent('error'));
    expect(leitura.falha()?.definitiva).toBe(false);

    leitura.tentarDeNovo();
    expect(leitura.estado()).toBe('carregando');
    cenario.responderLista(naLista());
    cenario.responderFormulario();

    expect(leitura.estado()).toBe('pronto');
  });

  it('a recusa do formulário aparece com o motivo da API', () => {
    cenario.leitura.carregar(IDENTIFICACAO);
    cenario.responderLista(naLista());
    recusar(cenario.pedidoDoFormulario(), { status: 422, detail: 'Você não participou.' });

    expect(cenario.leitura.falha()?.mensagem).toBe('Você não participou.');
  });

  it('a última versão sem ETag conta como falha: a alteração seria recusada', () => {
    cenario.leitura.carregar(IDENTIFICACAO);
    cenario.responderLista(naListaComRecurso(1));
    cenario.pedidoDoRecurso().flush(recursoGravado(1));
    cenario.responderFormulario();

    expect(cenario.leitura.estado()).toBe('falha');
  });

  it('com o recurso na tela, tentar de novo não refaz a leitura', () => {
    cenario.abrirParaApresentar();
    const partida = cenario.leitura.partida();

    cenario.leitura.tentarDeNovo();

    expect(cenario.leitura.partida()).toBe(partida);
  });

  it('a releitura troca a versão, o modo e as decisões, e não toca na partida', async () => {
    const { leitura } = cenario;
    cenario.abrirParaApresentar();
    const partida = leitura.partida();

    const releitura = leitura.relerGravado();
    await cenario.responderConferencia(naListaComRecurso(1), recursoGravado(1));

    expect(await releitura).toBe(true);
    expect(leitura.modo()).toBe('alterar');
    expect(leitura.eTag()).toBe('"1"');
    expect(leitura.decisoesJaContestadas()).toEqual([CLASSIFICACAO]);
    expect(leitura.decisoesMarcaveis()).toEqual([]);
    expect(leitura.partida()).toBe(partida);
  });

  it('a releitura que falha mantém a situação de antes', async () => {
    cenario.abrirParaAlterar(1);

    const releitura = cenario.leitura.relerGravado();
    cenario.responderLista(naListaComRecurso(2));
    cenario.pedidoDoRecurso().error(new ProgressEvent('error'));

    expect(await releitura).toBe(false);
    expect(cenario.leitura.eTag()).toBe('"1"');
  });
});
