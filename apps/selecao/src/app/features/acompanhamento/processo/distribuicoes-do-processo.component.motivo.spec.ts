import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { CenarioDasDistribuicoes, ID_A, rota } from './distribuicoes-do-processo.setup';

const FRASE = 'Carregando distribuições…';

function verificarMotivoEFoco(c: CenarioDasDistribuicoes): void {
  const botao = c.botao('Atualizar')!;
  const id = botao.getAttribute('aria-describedby')!;
  expect(botao.getAttribute('aria-disabled')).toBe('true');
  expect(botao.hasAttribute('disabled')).toBe(false);
  expect(id).toBeTruthy();
  document.body.appendChild(c.tela);
  expect(document.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
  expect(c.tela.querySelector(`[id="${id}"]`)?.textContent).toContain(FRASE);
  expect(botao.tabIndex).not.toBe(-1);
  botao.focus();
  expect(document.activeElement).toBe(botao);
}

function verificarFoco(c: CenarioDasDistribuicoes, botao: HTMLButtonElement): void {
  expect(c.botao('Atualizar')).toBe(botao);
  expect(document.activeElement).toBe(botao);
}

function verificarDisponivel(c: CenarioDasDistribuicoes, botao: HTMLButtonElement): void {
  expect(c.consulta.situacao().estado).toBe('lido');
  verificarFoco(c, botao);
  expect(botao.hasAttribute('aria-disabled')).toBe(false);
  expect(botao.hasAttribute('aria-describedby')).toBe(false);
  expect(botao.hasAttribute('disabled')).toBe(false);
}

async function verificarDuranteLeitura(
  c: CenarioDasDistribuicoes,
  botao: HTMLButtonElement,
): Promise<void> {
  botao.click();
  await c.atualizarTela();
  expect(c.consulta.situacao().estado).toBe('lendo');
  verificarFoco(c, botao);
  expect(botao.getAttribute('aria-disabled')).toBe('true');
  expect(botao.getAttribute('aria-describedby')).toBeTruthy();
}

describe('Motivo da atualização das distribuições', () => {
  let c: CenarioDasDistribuicoes;
  beforeEach(() => {
    c = new CenarioDasDistribuicoes();
  });
  afterEach(() => {
    c.tela.remove();
    c.http.verify({ ignoreCancelled: true });
  });

  it.each(['aguardando', 'lendo'])('explica e bloqueia a atualização em %s', async (estado) => {
    if (estado === 'aguardando') c.estadoDasPermissoes.set('carregando');
    else c.codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    await c.mostrar(ID_A);
    expect(c.consulta.situacao().estado).toBe(estado);
    const pedido = estado === 'lendo' ? c.http.expectOne(rota(ID_A)) : null;
    verificarMotivoEFoco(c);
    const botao = c.botao('Atualizar')!;
    botao.click();
    await c.atualizarTela();
    c.http.expectNone(rota(ID_A));
    expect(pedido?.cancelled).not.toBe(true);
    c.tela.remove();
  });

  it('mantém o foco no mesmo botão durante a atualização', async () => {
    c.codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    await c.mostrar(ID_A);
    await c.responder(ID_A);
    document.body.appendChild(c.tela);
    const botao = c.botao('Atualizar')!;
    botao.focus();
    verificarDisponivel(c, botao);
    await verificarDuranteLeitura(c, botao);
    await c.responder(ID_A);
    verificarDisponivel(c, botao);
  });
});
