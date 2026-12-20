import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { PedidoResumoComponent } from './pedido-resumo.component';
import { pedido } from './testes';

describe('descrição do prazo do pedido', () => {
  it.each([false, true])('associa a dica e o erro conforme a validade: %s', (invalido) => {
    const fixture = TestBed.createComponent(PedidoResumoComponent);
    const prazo = new FormControl('', { nonNullable: true });
    if (invalido) {
      prazo.setErrors({ prazoNoPassado: true });
      prazo.markAsTouched();
    }
    fixture.componentRef.setInput('pedido', pedido());
    fixture.componentRef.setInput('nomeDoEscopo', () => 'Escopo');
    fixture.componentRef.setInput('prazo', prazo);
    fixture.componentRef.setInput('informaPrazo', true);
    fixture.componentRef.setInput('podeAceitar', false);
    fixture.componentRef.setInput('podeDecidir', true);
    fixture.componentRef.setInput('decisaoIndisponivel', false);
    fixture.componentRef.setInput('podeCancelar', false);
    fixture.componentRef.setInput('podeAnexar', false);
    fixture.componentRef.setInput('aguardandoDocumento', false);
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector('input[type="date"]');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe(
      invalido ? 'cfg-pedido-prazo-dica cfg-pedido-prazo-erro' : 'cfg-pedido-prazo-dica',
    );
  });
});
