import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { MotivoDoBotaoComponent } from './motivo-do-botao.component';

it('apresenta o texto informado e o identificador', () => {
  const tela = TestBed.createComponent(MotivoDoBotaoComponent);
  tela.componentRef.setInput('identificador', 'motivo');
  tela.componentRef.setInput('texto', 'Outro motivo.');
  tela.detectChanges();
  const paragrafo = tela.nativeElement.querySelector('p') as HTMLParagraphElement;
  expect(paragrafo.id).toBe('motivo');
  expect(paragrafo.textContent).toBe('Outro motivo.');
});
