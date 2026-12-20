import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { MotivoDaIndisponibilidadeComponent } from './motivo-da-indisponibilidade.component';

it('apresenta o texto informado e o identificador', () => {
  const tela = TestBed.createComponent(MotivoDaIndisponibilidadeComponent);
  tela.componentRef.setInput('identificador', 'motivo');
  tela.componentRef.setInput('texto', 'Outro motivo.');
  tela.detectChanges();
  const paragrafo = tela.nativeElement.querySelector('p') as HTMLParagraphElement;
  expect(paragrafo.id).toBe('motivo');
  expect(paragrafo.textContent).toBe('Outro motivo.');
});
