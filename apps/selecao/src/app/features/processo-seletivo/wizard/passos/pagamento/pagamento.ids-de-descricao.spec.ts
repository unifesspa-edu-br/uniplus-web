import { HttpTestingController } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { montarPagamento } from './pagamento.testing';

describe('PagamentoPassoComponent: ids que descrevem os campos', () => {
  let componente: Awaited<ReturnType<typeof montarPagamento>>['componente'];
  let controller: HttpTestingController;
  let host: HTMLElement;
  let detectar: () => void;

  beforeEach(async () => {
    let store: Awaited<ReturnType<typeof montarPagamento>>['store'];
    ({ componente, store, controller, host, detectar } = await montarPagamento());
    store.patchObjectSection('pagamento', { cobra: true, valor: '10', fundamentos: [] });
    detectar();
  });

  afterEach(() => controller.verify());

  function descritoPor(seletor: string): string | null {
    const elemento = host.querySelector(seletor);
    expect(elemento).not.toBeNull();
    return elemento?.getAttribute('aria-describedby') ?? null;
  }

  it('descreve o valor só pela dica quando o servidor não recusou o valor', () => {
    expect(descritoPor('#f-valor-taxa')).toBe('f-valor-taxa-hint');
  });

  it('descreve o valor pela dica e depois pela recusa do servidor', () => {
    componente.recusas.set(new Map([['valor', ['Valor recusado.']]]));
    detectar();
    expect(descritoPor('#f-valor-taxa')).toBe('f-valor-taxa-hint recusa-valor');
  });

  it('descreve a lista de fundamentos pela dica e pelo bloco das recusas', () => {
    expect(descritoPor('ul.pagamento-fundamentos')).toBe('f-fundamentos-hint recusa-fundamentos');
  });

  it('acrescenta o erro da falta de fundamento entre a dica e o bloco das recusas', () => {
    componente.fundamentosInvalidos.set(true);
    detectar();
    expect(descritoPor('ul.pagamento-fundamentos')).toBe(
      'f-fundamentos-hint f-fundamentos-erro recusa-fundamentos',
    );
  });

  it('descreve cada fundamento pela descrição dele e pelo bloco das recusas', () => {
    expect(descritoPor('input[type="checkbox"]')).toBe('f-desc-CADASTRO_UNICO recusa-fundamentos');
  });
});
