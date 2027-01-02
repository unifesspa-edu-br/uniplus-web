import type { TestRequest } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import {
  DEVOLUCAO_DA_PRE_ANALISE_SEM_ACESSO,
  PRE_ANALISE_DEVOLVIDA,
} from './devolucao-da-pre-analise';
import {
  BANCA_1,
  BANCA_2,
  CADASTRO_DE_QUEM_CONDUZ,
  PreAnalisesNaTela,
  ROTA_DAS_PRE_ANALISES,
  SEGUNDA,
  impedida,
  preAnalise,
  rotaDaDevolucao,
} from './pre-analises.testing';

const SEM_RESPOSTA =
  'Sem resposta do servidor. Não sabemos se a pré-análise foi devolvida. Repita a devolução: ela não será gravada duas vezes.';
const NAO_CONCLUIDA = impedida(['Ainda não concluída.'], {
  eTag: '"8"',
  situacao: null,
  concluidaEm: null,
});

/** Os dois envios têm de levar a chave, a versão e o corpo: iguais na falta não provaria nada. */
function conferirRepeticao(primeiro: TestRequest, repeticao: TestRequest): void {
  const chave = primeiro.request.headers.get('Idempotency-Key');
  expect(chave).toBeTruthy();
  expect(primeiro.request.headers.get('If-Match')).toBe(preAnalise().eTag);
  expect(primeiro.request.body).toEqual({ justificativa: 'Conferir a renda.' });
  expect(repeticao.request.headers.get('Idempotency-Key')).toBe(chave);
  expect(repeticao.request.headers.get('If-Match')).toBe(preAnalise().eTag);
  expect(repeticao.request.body).toEqual(primeiro.request.body);
}

describe('devolução da pré-análise sem resposta', () => {
  let tela: PreAnalisesNaTela;

  beforeEach(() => {
    tela = new PreAnalisesNaTela();
  });

  afterEach(() => tela.desmontar());

  async function perderAResposta(): Promise<TestRequest> {
    await tela.ver([preAnalise(), SEGUNDA]);
    await tela.devolver();
    const pedido = tela.pedidoDeDevolucao();
    pedido.error(new ProgressEvent('error'));
    await tela.assentar();
    return pedido;
  }

  async function concluir(pedido: TestRequest): Promise<void> {
    pedido.flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();
    await tela.responderLista([NAO_CONCLUIDA, SEGUNDA]);
  }

  it('diz que não sabe, leva o foco ao aviso, trava o texto e repete o mesmo envio', async () => {
    const primeiro = await perderAResposta();

    expect(tela.textoDoDialogo()).toContain(SEM_RESPOSTA);
    expect(document.activeElement?.textContent?.replace(/\s+/g, ' ').trim()).toContain(
      SEM_RESPOSTA,
    );
    expect(tela.dialogoDaDevolucao().querySelector('textarea')).toBeNull();
    expect(tela.textoDoDialogo()).toContain('Conferir a renda.');
    tela.http.expectNone(ROTA_DAS_PRE_ANALISES);

    await tela.clicarNoDialogo('Repetir devolução');
    const repeticao = tela.pedidoDeDevolucao();
    conferirRepeticao(primeiro, repeticao);
    await concluir(repeticao);
    expect(tela.dialogoDaDevolucao().open).toBe(false);
  });

  it('fechado, o item oferece repetir, os outros esperam e o foco volta ao botão', async () => {
    await perderAResposta();

    await tela.clicarNoDialogo('Cancelar');

    expect(document.activeElement).toBe(tela.botaoDa(BANCA_1));
    expect(tela.pre(BANCA_1).textContent).toContain('A devolução ficou sem confirmação.');
    expect(tela.botaoDa(BANCA_1).getAttribute('aria-label')).toBe(`Repetir devolução: ${BANCA_1}`);
    const outro = tela.botaoDa(BANCA_2);
    expect(outro.getAttribute('aria-disabled')).toBe('true');
    expect(tela.motivoDo(outro)).toBe('Termine antes a devolução que ficou sem confirmação.');
    await tela.acionarNa(BANCA_2);
    expect(tela.dialogoDaDevolucao().open).toBe(false);
  });

  it('reaberto depois de atualizar a lista, repete com a mesma chave e a mesma versão', async () => {
    const primeiro = await perderAResposta();
    await tela.clicarNoDialogo('Cancelar');
    await tela.clicar('Atualizar pré-análises');
    await tela.responderLista([NAO_CONCLUIDA, SEGUNDA]);

    await tela.acionarNa(BANCA_1);
    await tela.clicarNoDialogo('Repetir devolução');

    const repeticao = tela.pedidoDeDevolucao();
    conferirRepeticao(primeiro, repeticao);
    await concluir(repeticao);
  });

  it('o envio ainda em processamento continua sem confirmação', async () => {
    const primeiro = await perderAResposta();
    await tela.clicarNoDialogo('Repetir devolução');
    await tela.recusar(tela.pedidoDeDevolucao(), 409, {
      code: 'uniplus.idempotency.processing_conflict',
    });

    expect(tela.textoDoDialogo()).toContain(SEM_RESPOSTA);
    tela.http.expectNone(ROTA_DAS_PRE_ANALISES);
    await tela.clicarNoDialogo('Repetir devolução');
    const repeticao = tela.pedidoDeDevolucao();
    conferirRepeticao(primeiro, repeticao);
    await concluir(repeticao);
  });

  it('a recusa da repetição não afirma que o primeiro envio não foi gravado', async () => {
    await perderAResposta();
    await tela.clicarNoDialogo('Repetir devolução');

    await tela.recusar(tela.pedidoDeDevolucao(), 403, {});
    await tela.responder(CADASTRO_DE_QUEM_CONDUZ);
    await tela.responderLista([NAO_CONCLUIDA, SEGUNDA]);

    expect(tela.textoDoDialogo()).toContain('Não foi possível confirmar a devolução');
    expect(tela.textoDoDialogo()).toContain('Confira a situação da pré-análise na lista.');
    expect(document.activeElement?.hasAttribute('data-recusa-geral')).toBe(true);
    tela.http.expectNone(rotaDaDevolucao());
  });

  it('perdido o acesso sem confirmação, o cadastro sai da tela e diz isso', async () => {
    await perderAResposta();
    await tela.clicarNoDialogo('Repetir devolução');

    await tela.recusar(tela.pedidoDeDevolucao(), 404, {});
    await tela.recusar(tela.pedidoDoCadastro(), 404, {});

    const retirado = tela.um('sel-cadastro-retirado');
    expect(retirado.textContent).toContain(DEVOLUCAO_DA_PRE_ANALISE_SEM_ACESSO);
    expect(retirado.textContent?.split(DEVOLUCAO_DA_PRE_ANALISE_SEM_ACESSO)).toHaveLength(2);
    expect(document.activeElement).toBe(retirado);
    tela.http.expectNone(ROTA_DAS_PRE_ANALISES);
  });
});

describe('devolução sem confirmação quando a lista não traz a pré-análise', () => {
  const AVISO = `${BANCA_1}: a devolução ficou sem confirmação.`;
  let tela: PreAnalisesNaTela;

  beforeEach(() => {
    tela = new PreAnalisesNaTela();
  });

  afterEach(() => tela.desmontar());

  const vezesNaSecao = (texto: string) => tela.textoDaSecao().split(texto).length - 1;
  const botaoDeRepetir = () => tela.botao(`Repetir devolução: ${BANCA_1}`);

  async function perderARespostaEAtualizar(): Promise<TestRequest> {
    await tela.ver([preAnalise(), SEGUNDA]);
    await tela.devolver();
    const pedido = tela.pedidoDeDevolucao();
    pedido.error(new ProgressEvent('error'));
    await tela.assentar();
    await tela.clicarNoDialogo('Cancelar');
    await tela.clicar('Atualizar pré-análises');
    return pedido;
  }

  async function abrirPeloAviso(): Promise<void> {
    botaoDeRepetir().focus();
    await tela.clicar(`Repetir devolução: ${BANCA_1}`);
  }

  it('a leitura que falha mantém o aviso, também enquanto se tenta de novo', async () => {
    await perderARespostaEAtualizar();
    await tela.recusar(tela.pedidoDaLista(), 500, {});

    expect(vezesNaSecao(AVISO)).toBe(1);
    await tela.clicar('Tentar novamente');
    expect(vezesNaSecao(AVISO)).toBe(1);
    await tela.responderLista([preAnalise(), SEGUNDA]);
    expect(botaoDeRepetir()).toBeDefined();
  });

  it.each([
    ['sem aquela pré-análise', [SEGUNDA]],
    ['vazia', []],
  ])('a lista %s mantém o aviso com a banca', async (_caso, lista) => {
    await perderARespostaEAtualizar();

    await tela.responderLista(lista);

    expect(vezesNaSecao(AVISO)).toBe(1);
    expect(botaoDeRepetir().getAttribute('aria-disabled')).toBeNull();
  });

  it('com a pré-análise na lista, o aviso aparece uma vez só, no item', async () => {
    await perderARespostaEAtualizar();
    await tela.recusar(tela.pedidoDaLista(), 500, {});
    expect(vezesNaSecao(AVISO)).toBe(1);
    await tela.clicar('Atualizar pré-análises');
    await tela.responderLista([preAnalise(), SEGUNDA]);

    expect(vezesNaSecao(AVISO)).toBe(0);
    expect(vezesNaSecao('devolução ficou sem confirmação.')).toBe(1);
    expect(tela.pre(BANCA_1).textContent).toContain('A devolução ficou sem confirmação.');
    expect(tela.todos(`button[aria-label="Repetir devolução: ${BANCA_1}"]`)).toHaveLength(1);
  });

  it('repete pelo aviso com a mesma chave, o mesmo corpo e a mesma versão', async () => {
    const primeiro = await perderARespostaEAtualizar();
    await tela.responderLista([]);

    await abrirPeloAviso();
    expect(tela.textoDoDialogo()).toContain(BANCA_1);
    await tela.clicarNoDialogo('Repetir devolução');

    const repeticao = tela.pedidoDeDevolucao();
    conferirRepeticao(primeiro, repeticao);
    repeticao.flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();
    await tela.responderLista([]);
    expect(vezesNaSecao('ficou sem confirmação')).toBe(0);
    expect(document.activeElement?.textContent).toContain(PRE_ANALISE_DEVOLVIDA);
  });

  it('fechado o diálogo aberto pelo aviso, o foco volta ao botão dele', async () => {
    await perderARespostaEAtualizar();
    await tela.responderLista([]);
    await abrirPeloAviso();

    await tela.clicarNoDialogo('Cancelar');

    expect(document.activeElement).toBe(botaoDeRepetir());
  });

  async function perderOAcessoPelaDevolucaoDoCadastro(): Promise<void> {
    await tela.clicar('Devolver para nova análise');
    const dialogo = tela.um('sel-devolver-cadastro-dialog');
    await tela.escrever(dialogo.querySelector('textarea') as HTMLTextAreaElement, 'Rever.');
    const botoes = Array.from(dialogo.querySelectorAll('button'));
    botoes.find((botao) => botao.textContent?.trim() === 'Confirmar devolução')?.click();
    await tela.assentar();
    await tela.recusar(tela.http.expectOne(`${URL_DO_CADASTRO}/devolucoes`), 403, {});
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});
  }

  it('sem confirmar o acesso, o botão do aviso fica indisponível e diz por quê', async () => {
    await perderARespostaEAtualizar();
    await tela.responderLista([]);

    await perderOAcessoPelaDevolucaoDoCadastro();

    const botao = botaoDeRepetir();
    expect(tela.motivoDo(botao)).toBe('Confirme o seu acesso a este cadastro antes de devolver.');
    await abrirPeloAviso();
    expect(tela.dialogoDaDevolucao().open).toBe(false);
  });

  it('recusada a repetição, o aviso sai e o foco, ao fechar, vai a atualizar', async () => {
    await perderARespostaEAtualizar();
    await tela.responderLista([]);
    await abrirPeloAviso();
    await tela.clicarNoDialogo('Repetir devolução');

    await tela.recusar(tela.pedidoDeDevolucao(), 403, {});
    await tela.responder(CADASTRO_DE_QUEM_CONDUZ);
    await tela.responderLista([preAnalise(), SEGUNDA]);

    expect(vezesNaSecao('ficou sem confirmação')).toBe(0);
    await tela.clicarNoDialogo('Cancelar');
    expect(document.activeElement).toBe(tela.botao('Atualizar pré-análises'));
  });
});
