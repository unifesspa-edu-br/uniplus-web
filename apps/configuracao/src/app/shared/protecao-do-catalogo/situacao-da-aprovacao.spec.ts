import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SituacaoDaAprovacaoComponent } from './situacao-da-aprovacao';

describe('Situação da aprovação', () => {
  it('exibe o rótulo recebido da API, com a variante associada ao código', () => {
    const fixture = TestBed.createComponent(SituacaoDaAprovacaoComponent);
    fixture.componentRef.setInput('situacao', {
      codigo: 'SOLICITADA',
      rotulo: 'Enviada para análise',
    });
    fixture.detectChanges();

    const elemento: HTMLElement = fixture.nativeElement;
    const tag = elemento.querySelector('ui-tag .tag');
    expect(tag?.textContent?.trim()).toBe('Enviada para análise');
    expect(tag?.classList.contains('tag--info')).toBe(true);
  });
});
