import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import { DEVOLUCAO_SEM_ACESSO, MENSAGENS_DA_DEVOLUCAO } from '../devolucao/devolucao-do-cadastro';
import { CADASTRO_EM_VOTACAO, TelaDaVotacao, VOTACAO_ABERTA } from './votacao.testing';

const PODE_DEVOLVER = { ...CADASTRO_EM_VOTACAO, podeDevolver: true, impedimentosDaDevolucao: [] };
const ROTA = `${URL_DO_CADASTRO}/devolucoes`;

describe('situação da devolução na votação', () => {
  let tela: TelaDaVotacao;

  beforeEach(() => {
    tela = new TelaDaVotacao();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    tela.desmontar();
  });

  async function enviarSemResposta(): Promise<void> {
    await tela.abrirCom(VOTACAO_ABERTA, PODE_DEVOLVER);
    await tela.clicar('Devolver para nova análise');
    await tela.escrever(tela.um('dialog textarea'), 'Conferir a renda.');
    await tela.clicar('Confirmar devolução');
    tela.http.expectOne(ROTA).error(new ProgressEvent('error'));
    await tela.assentar();
  }

  it('repetição recusada por fim do acesso não afirma que não houve devolução', async () => {
    await enviarSemResposta();
    await tela.responder(PODE_DEVOLVER);
    await tela.responder(PODE_DEVOLVER);
    await tela.responderVotacao(VOTACAO_ABERTA);
    await tela.clicar('Confirmar devolução');
    await tela.recusar(tela.http.expectOne(ROTA), 409, {
      code: 'uniplus.selecao.avaliacao.nao_atribuida_a_voce',
    });

    expect(tela.um('sel-cadastro-retirado').textContent).toContain(DEVOLUCAO_SEM_ACESSO);
    expect(tela.texto()).not.toContain(MENSAGENS_DA_DEVOLUCAO['nao-registrado']);
    tela.http.expectNone(() => true);
  });

  it('consulta que falha mantém a situação desconhecida e impede nova devolução', async () => {
    await enviarSemResposta();
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});

    expect(tela.texto()).toContain(MENSAGENS_DA_DEVOLUCAO['sem-consulta']);
    expect(tela.botao('Consultar de novo')).toBeTruthy();
    const confirmar = tela.botao('Confirmar devolução');
    expect(confirmar.getAttribute('aria-disabled')).toBe('true');
    confirmar.click();
    tela.http.expectNone(() => true);
  });
});
