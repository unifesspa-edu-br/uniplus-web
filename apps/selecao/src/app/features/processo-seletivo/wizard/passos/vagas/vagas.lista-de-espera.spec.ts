import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { montarPassoDeOpcoes, type PassoDeOpcoesDeCurso } from './vagas.opcoes.testing';

describe('Pedido do curso da lista de espera', () => {
  let passo: PassoDeOpcoesDeCurso;

  beforeEach(async () => {
    passo = await montarPassoDeOpcoes();
  });
  afterEach(() => passo.encerrar());

  it('começa desmarcado e permite marcar e desmarcar com rótulo e ajuda associados', () => {
    const caixa = passo.tela.querySelector<HTMLInputElement>('#f-curso-lista-espera');
    if (caixa === null) throw new Error('Caixa não encontrada');
    expect(caixa.checked).toBe(false);
    expect(caixa.labels?.[0].textContent).toContain('O edital pede o curso da lista de espera');
    expect(caixa.getAttribute('aria-describedby')).toBe('f-curso-lista-espera-ajuda');
    expect(passo.tela.querySelector('#f-curso-lista-espera-ajuda')?.textContent).toContain(
      'O outro curso é descartado para a lista de espera.',
    );
    caixa.click();
    expect(passo.store.draft().opcoesDeCurso.indicaCursoDaListaDeEspera).toBe(true);
    caixa.click();
    expect(passo.store.draft().opcoesDeCurso.indicaCursoDaListaDeEspera).toBe(false);
  });

  it.each([true, false])('mostra a indicação %s em consulta sem caixa editável', (indicacao) => {
    passo.store.patchObjectSection('opcoesDeCurso', { indicaCursoDaListaDeEspera: indicacao });
    passo.store.publicacaoNaoConfirmada.set(true);
    passo.fixture.detectChanges();
    expect(passo.tela.querySelector('#f-curso-lista-espera')).toBeNull();
    expect(passo.tela.textContent).toContain('Pede o curso da lista de espera');
    expect(passo.tela.textContent).toContain(indicacao ? 'Sim' : 'Não');
  });
});
