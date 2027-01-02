import { convertToParamMap, type ParamMap } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import { PRE_ANALISE_DEVOLVIDA } from './devolucao-da-pre-analise';
import {
  BANCA_1,
  BANCA_2,
  CADASTRO_DE_QUEM_CONDUZ,
  HABILITACAO,
  PreAnalisesNaTela,
  ROTA_DAS_PRE_ANALISES,
  SEGUNDA,
  impedida,
  preAnalise,
  rotaDaDevolucao,
} from './pre-analises.testing';

const PREFIXO = 'uniplus.selecao.';
const PRAZO_VENCEU = 'O prazo de envio terminou, e a pré-análise não pode ser devolvida.';
const JUSTIFICATIVA_RECUSADA = 'A justificativa tem um caractere que não pode ser usado.';
const ENCERRADA = impedida([PRAZO_VENCEU], {
  eTag: '"8"',
  formularios: [{ ...HABILITACAO, prazoEncerrado: true, novoEnvioBloqueadoSeDevolvida: false }],
});

describe('devolução da pré-análise', () => {
  let tela: PreAnalisesNaTela;

  beforeEach(() => {
    tela = new PreAnalisesNaTela();
  });

  afterEach(() => tela.desmontar());

  it('o botão diz de que banca é, e o prazo encerrado não oferece devolver', async () => {
    await tela.ver([preAnalise(), { ...ENCERRADA, preAnaliseId: 'pa2', bancaNome: BANCA_2 }]);

    expect(tela.botaoDa(BANCA_1).getAttribute('aria-label')).toBe(
      `Devolver pré-análise: ${BANCA_1}`,
    );
    expect(tela.botaoDa(BANCA_1).textContent?.trim()).toBe('Devolver pré-análise');
    expect(tela.pre(BANCA_2).querySelector('button')).toBeNull();
  });

  it('o diálogo diz a banca e, ao abrir, descreve o que a devolução impede', async () => {
    await tela.ver([preAnalise()]);

    await tela.acionarNa(BANCA_1);

    const dialogo = tela.dialogoDaDevolucao();
    expect(dialogo.open).toBe(true);
    const descricao = tela.motivoDo(dialogo);
    expect(descricao).toContain(BANCA_1);
    expect(descricao).toContain('A pré-análise volta para quem a concluiu');
    expect(descricao).toContain('não poderá enviar de novo o formulário Habilitação');
    expect(descricao).toContain('02/02/2027, 23:59');
    expect(tela.textoDoDialogo()).toContain('Só quem vai refazer a pré-análise lê este texto.');
  });

  it('com dois formulários bloqueados, o aviso lista o prazo de cada um', async () => {
    const recurso = { ...HABILITACAO, titulo: 'Recurso', fimDoPrazo: null };
    await tela.ver([preAnalise({ formularios: [HABILITACAO, recurso] })]);

    await tela.acionarNa(BANCA_1);

    const prazos = tela.dialogoDaDevolucao().querySelectorAll('ui-alert li');
    expect(Array.from(prazos, (item) => item.textContent?.trim())).toEqual([
      'Habilitação: até 02/02/2027, 23:59, horário de Belém',
      'Recurso: sem data de fim',
    ]);
  });

  it('sem formulário bloqueado, não há aviso', async () => {
    const livre = { ...HABILITACAO, novoEnvioBloqueadoSeDevolvida: false };
    await tela.ver([preAnalise({ formularios: [livre] })]);

    await tela.acionarNa(BANCA_1);

    expect(tela.textoDoDialogo()).not.toContain('não poderá enviar');
  });

  it('sem justificativa, leva o foco ao campo e não envia', async () => {
    await tela.ver([preAnalise()]);
    await tela.acionarNa(BANCA_1);

    await tela.clicarNoDialogo('Confirmar devolução');

    expect(tela.textoDoDialogo()).toContain('Escreva a justificativa.');
    expect(document.activeElement).toBe(tela.campo());
    tela.http.expectNone(rotaDaDevolucao());
  });

  it('devolve com a versão do item, anuncia, leva o foco ao aviso e lê só a lista', async () => {
    await tela.ver([preAnalise(), SEGUNDA]);
    await tela.devolver(BANCA_2, '  Conferir a renda.  ');

    const pedido = tela.pedidoDeDevolucao('pa2');
    expect(pedido.request.body).toEqual({ justificativa: 'Conferir a renda.' });
    expect(pedido.request.headers.get('If-Match')).toBe('"9"');
    expect(pedido.request.headers.get('Idempotency-Key')).toBeTruthy();
    pedido.flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();
    const devolvida = impedida([], { preAnaliseId: 'pa2', bancaNome: BANCA_2, situacao: null });
    await tela.responderLista([preAnalise(), devolvida]);

    expect(tela.dialogoDaDevolucao().open).toBe(false);
    expect(document.activeElement?.textContent).toContain(PRE_ANALISE_DEVOLVIDA);
    expect(tela.pre(BANCA_2).querySelector('button')).toBeNull();
    tela.http.expectNone(URL_DO_CADASTRO);
    tela.http.expectNone(ROTA_DAS_PRE_ANALISES);
  });

  it('enquanto envia, não repete o envio nem deixa fechar', async () => {
    await tela.ver([preAnalise()]);
    await tela.acionarNa(BANCA_1);
    await tela.escrever(tela.campo(), 'Conferir a renda.');

    const confirmar = tela.botaoDoDialogo('Confirmar devolução');
    confirmar.click();
    confirmar.click();
    await tela.assentar();

    expect(tela.textoDoDialogo()).toContain('Aguarde a devolução da pré-análise terminar.');
    expect(confirmar.getAttribute('aria-disabled')).toBe('true');
    await tela.clicarNoDialogo('Cancelar');
    expect(tela.dialogoDaDevolucao().open).toBe(true);
    await tela.aceitar();
    await tela.responderLista([]);
  });

  async function recusar(status: number, corpo: object): Promise<void> {
    await tela.ver([preAnalise()]);
    await tela.devolver();
    await tela.recusar(tela.pedidoDeDevolucao(), status, corpo);
  }

  const focoNaRecusa = () => document.activeElement?.hasAttribute('data-recusa-geral');

  it('no 412, relê, mantém a justificativa e o foco, e reenvia com a versão nova e outra chave', async () => {
    await tela.ver([preAnalise()]);
    await tela.devolver();
    const primeiro = tela.pedidoDeDevolucao();
    const chave = primeiro.request.headers.get('Idempotency-Key');
    await tela.recusar(primeiro, 412, { code: `${PREFIXO}avaliacao.precondicao_falhou` });

    expect(focoNaRecusa()).toBe(true);
    const recusa = document.activeElement;
    await tela.responderLista([preAnalise({ eTag: '"8"' })]);
    expect(document.activeElement).toBe(recusa);
    expect(tela.textoDoDialogo()).toContain('A pré-análise mudou depois que você a abriu.');
    expect(tela.textoDoDialogo()).toContain('Não foi possível devolver a pré-análise');
    expect(tela.campo().value).toBe('Conferir a renda.');

    await tela.clicarNoDialogo('Confirmar devolução');
    const segundo = tela.pedidoDeDevolucao();
    expect(segundo.request.headers.get('If-Match')).toBe('"8"');
    expect(segundo.request.headers.get('Idempotency-Key')).not.toBe(chave);
    segundo.flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();
    await tela.responderLista([]);
  });

  it.each([
    [428, `${PREFIXO}avaliacao.precondicao_requerida`],
    [400, `${PREFIXO}precondicao_malformada`],
  ])('no %s, diz que não conferiu a versão e relê', async (status, code) => {
    await recusar(status, { code });

    expect(tela.textoDoDialogo()).toContain(
      'Não foi possível conferir qual versão da pré-análise você estava vendo.',
    );
    await tela.responderLista([preAnalise()]);
  });

  it('o prazo que vence durante o uso mostra a recusa da API e não deixa confirmar', async () => {
    await recusar(422, { code: `${PREFIXO}pre_analise.prazo_encerrado`, detail: PRAZO_VENCEU });

    expect(tela.textoDoDialogo()).toContain(PRAZO_VENCEU);
    await tela.responderLista([ENCERRADA]);

    expect(focoNaRecusa()).toBe(true);
    const confirmar = tela.botaoDoDialogo('Confirmar devolução');
    expect(confirmar.getAttribute('aria-disabled')).toBe('true');
    expect(tela.motivoDo(confirmar)).toBe(PRAZO_VENCEU);
    expect(tela.textoDoDialogo()).not.toContain('não poderá enviar');
    confirmar.click();
    await tela.assentar();
    tela.http.expectNone(rotaDaDevolucao());
    await tela.clicarNoDialogo('Cancelar');
    expect(document.activeElement).toBe(tela.botao('Atualizar pré-análises'));
  });

  it('a recusa só da justificativa aparece no campo e no aviso, sem reler', async () => {
    const codigo = `${PREFIXO}avaliacao.justificativa_invalida`;
    const causa = { code: codigo, field: 'justificativa', message: JUSTIFICATIVA_RECUSADA };

    await recusar(422, { code: codigo, errors: [causa] });

    expect(focoNaRecusa()).toBe(true);
    expect(tela.campo().getAttribute('aria-invalid')).toBe('true');
    expect(tela.um('sel-devolver-pre-analise-dialog .field__error').textContent).toContain(
      JUSTIFICATIVA_RECUSADA,
    );
    tela.http.expectNone(ROTA_DAS_PRE_ANALISES);
  });

  it('se a releitura falha, não deixa confirmar e, ao fechar, leva o foco a atualizar', async () => {
    await recusar(409, { code: `${PREFIXO}pre_analise.quem_concluiu_fora_de_exercicio` });
    await tela.recusar(tela.pedidoDaLista(), 500, {});

    const confirmar = tela.botaoDoDialogo('Confirmar devolução');
    expect(tela.motivoDo(confirmar)).toBe(
      'Não foi possível atualizar a pré-análise. Feche e atualize a lista.',
    );
    await tela.clicarNoDialogo('Cancelar');
    expect(document.activeElement).toBe(tela.botao('Atualizar pré-análises'));
  });

  it('a pré-análise que sai da lista relida não pode mais ser confirmada', async () => {
    await recusar(409, { code: `${PREFIXO}pre_analise.nao_concluida` });
    await tela.responderLista([]);

    const confirmar = tela.botaoDoDialogo('Confirmar devolução');
    expect(tela.motivoDo(confirmar)).toBe('Não é possível devolver esta pré-análise agora.');
  });

  it('cancelar desiste do texto e devolve o foco ao botão', async () => {
    await tela.ver([preAnalise()]);
    await tela.acionarNa(BANCA_1);
    await tela.escrever(tela.campo(), 'Conferir a renda.');

    await tela.clicarNoDialogo('Cancelar');

    expect(document.activeElement).toBe(tela.botaoDa(BANCA_1));
    await tela.acionarNa(BANCA_1);
    expect(tela.campo().value).toBe('');
  });

  it('no 403, confere o acesso antes de reler a lista', async () => {
    await recusar(403, {});

    expect(tela.textoDoDialogo()).toContain('Você não tem permissão para esta ação.');
    tela.http.expectNone(ROTA_DAS_PRE_ANALISES);
    await tela.responder(CADASTRO_DE_QUEM_CONDUZ);
    await tela.responderLista([preAnalise()]);
    expect(focoNaRecusa()).toBe(true);
  });

  it('perdido o acesso, o cadastro sai da tela e a lista não é relida', async () => {
    await recusar(404, {});
    await tela.recusar(tela.pedidoDoCadastro(), 404, {});

    expect(document.activeElement?.tagName).toBe('SEL-CADASTRO-RETIRADO');
    expect(tela.texto()).not.toContain('Não foi possível confirmar a devolução');
    tela.http.expectNone(ROTA_DAS_PRE_ANALISES);
  });

  async function perderAConfirmacaoDoAcesso(): Promise<void> {
    await recusar(403, {});
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});
  }

  it('sem confirmar o acesso, fecha o diálogo, leva o foco ao aviso e não deixa devolver', async () => {
    await perderAConfirmacaoDoAcesso();

    expect(tela.dialogoDaDevolucao().open).toBe(false);
    expect(document.activeElement?.textContent).toContain('Não foi possível confirmar se você');
    const botao = tela.botaoDa(BANCA_1);
    expect(tela.motivoDo(botao)).toBe('Confirme o seu acesso a este cadastro antes de devolver.');
    await tela.acionarNa(BANCA_1);
    expect(tela.dialogoDaDevolucao().open).toBe(false);
    tela.http.expectNone(ROTA_DAS_PRE_ANALISES);
  });

  it('confirmado o acesso, o diálogo reabre com o texto que a tela não deixou terminar', async () => {
    await perderAConfirmacaoDoAcesso();
    await tela.clicar('Confirmar o acesso de novo');
    await tela.responder(CADASTRO_DE_QUEM_CONDUZ);

    await tela.acionarNa(BANCA_1);

    expect(tela.campo().value).toBe('Conferir a renda.');
    expect(tela.textoDoDialogo()).not.toContain('Você não tem permissão');
  });
});

const rota = (avaliacaoId: string) =>
  convertToParamMap({ id: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b', avaliacaoId });

describe('troca de cadastro com a devolução aberta', () => {
  let parametros: BehaviorSubject<ParamMap>;
  let tela: PreAnalisesNaTela;

  beforeEach(() => {
    parametros = new BehaviorSubject(rota('a1'));
    tela = new PreAnalisesNaTela(parametros);
  });

  afterEach(() => tela.desmontar());

  it('descarta a lista, a justificativa e o diálogo', async () => {
    await tela.ver([preAnalise()]);
    await tela.acionarNa(BANCA_1);
    await tela.escrever(tela.campo(), 'Conferir a renda.');

    parametros.next(rota('a2'));
    await tela.assentar();
    tela.http
      .expectOne(URL_DO_CADASTRO.replace('/a1', '/a2'))
      .flush(CADASTRO_DE_QUEM_CONDUZ, { headers: { ETag: '"1"' } });
    await tela.assentar();

    expect(tela.dialogoDaDevolucao().open).toBe(false);
    expect(tela.campo().value).toBe('');
    expect(tela.todos('sel-pre-analise-do-convocado')).toHaveLength(0);
    expect(tela.botao('Ver pré-análises')).toBeDefined();
    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(true);
  });
});
