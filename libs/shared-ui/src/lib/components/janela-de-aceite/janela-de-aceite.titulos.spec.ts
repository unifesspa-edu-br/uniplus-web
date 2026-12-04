import { TestBed } from '@angular/core/testing';
import { JanelaDeAceiteComponent } from './janela-de-aceite.component';

it('exibe titulos do termo sem salto de nivel', () => {
  const fixture = TestBed.createComponent(JanelaDeAceiteComponent);
  fixture.componentRef.setInput('estado', {
    tipo: 'apresentando',
    versao: { id: '1', numero: 1, texto: '## Secao\n\n### Subsecao', resumo: '', ato: '' },
    perfis: ['Gestor'],
    enviando: false,
  });
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  expect(host.querySelector('.uni-dialog__title')?.tagName).toBe('H3');
  expect(host.querySelector('ui-versao-do-texto h4.u-h4')?.textContent).toBe('Secao');
  expect(host.querySelector('ui-versao-do-texto h5.u-h4')?.textContent).toBe('Subsecao');
});
