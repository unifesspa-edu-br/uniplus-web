import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  AVISO,
  COM_MOMENTO,
  configurarPagina,
  DETALHE,
  elemento,
  gravar,
  gravarAteOPreenchimento,
  irPara,
  MOMENTO,
  montar,
  pedido,
  processo,
  revisao,
  SEM_CONTEUDO,
  SEM_MOMENTO,
  type Montagem,
} from './processo-seletivo.page.gravacao-das-vagas.testing';
import type { SinalDeRequisicoes } from './sinal-de-requisicoes.testing';

const GRAVADO = { ...COM_MOMENTO, ordemDeOcupacao: ['ORDEM_GRAVADA'] };
const RELIDO = { ...COM_MOMENTO, ordemDeOcupacao: ['ORDEM_RELIDA'] };

/**
 * A publicação sem resposta, ou cuja leitura do processo falha, deixa a tela em consulta com o que
 * já se sabia do processo.
 */
function consultaSemOProcessoRelido(m: Montagem): string {
  m.store.publicacaoNaoConfirmada.set(true);
  irPara(m, 'Vagas');
  return elemento(m, '#preenchimento-das-vagas').textContent ?? '';
}

/** Com uma leitura anterior sem resposta, a rota já está em uso: espera o pedido seguinte. */
const leituraNova = (m: Montagem) => vi.waitFor(() => m.http.expectOne(DETALHE));

describe('Preenchimento das vagas na tela, depois de gravado', () => {
  let requisicoes: SinalDeRequisicoes;

  beforeEach(async () => {
    requisicoes = await configurarPagina();
  });

  function montarComAOrdemEscolhida() {
    const m = montar(requisicoes, { ...SEM_MOMENTO, ordemDeOcupacao: ['ORDEM_ANTERIOR'] });
    m.escolha.escolher('momento', MOMENTO);
    return m;
  }

  it('em consulta mostra o que foi gravado, e não o que havia na abertura', async () => {
    const m = montarComAOrdemEscolhida();
    await gravar(m, GRAVADO);

    const secao = consultaSemOProcessoRelido(m);

    expect(secao).toContain('ORDEM_GRAVADA');
    expect(secao).not.toContain('ORDEM_ANTERIOR');
  });

  it('em consulta mostra o que traz a leitura pedida depois da gravação', async () => {
    const m = montarComAOrdemEscolhida();
    await gravar(m, GRAVADO);

    const relendo = m.releitura.reler();
    (await pedido(m, DETALHE)).flush(processo(RELIDO));
    await relendo;

    expect(consultaSemOProcessoRelido(m)).toContain('ORDEM_RELIDA');
  });

  it('a Revisão não volta a pedir a regra quando a leitura atrasada responde', async () => {
    const m = montarComAOrdemEscolhida();
    const relendo = m.releitura.reler();
    const atrasada = await pedido(m, DETALHE);
    const { preenchimento, concluir } = await gravarAteOPreenchimento(m);
    preenchimento.flush(null, SEM_CONTEUDO);
    (await leituraNova(m)).flush(processo(COM_MOMENTO));
    (await leituraNova(m)).flush(processo(COM_MOMENTO));
    await concluir();

    atrasada.flush(processo(SEM_MOMENTO));

    await expect(relendo).resolves.toBe('superada');
    expect(revisao(m)).not.toContain(AVISO);
  });
});
