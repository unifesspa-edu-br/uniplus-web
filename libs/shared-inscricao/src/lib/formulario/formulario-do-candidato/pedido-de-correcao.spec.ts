import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { PedidoDeCorrecaoComponent } from './pedido-de-correcao';

const PEDIDO = {
  campo: 'exigencia-1',
  nome: 'Comprovante de renda',
  pessoa: null,
  motivo: null,
  texto: null,
};

describe('o pedido de reenvio no cartão do documento', () => {
  it.each([
    [null, 'Pedido sobre Comprovante de renda'],
    ['Maria', 'Pedido sobre Comprovante de renda, de Maria'],
  ])('com a pessoa %s, diz «%s»', (pessoa, frase) => {
    const fixture = TestBed.createComponent(PedidoDeCorrecaoComponent);
    fixture.componentRef.setInput('pedido', { ...PEDIDO, pessoa });
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent?.trim()).toBe(frase);
  });
});
