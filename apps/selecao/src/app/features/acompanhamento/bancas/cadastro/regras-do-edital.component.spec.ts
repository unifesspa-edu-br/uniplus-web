import { TestBed } from '@angular/core/testing';

import { RegrasDoEditalComponent } from './regras-do-edital.component';

describe('RegrasDoEditalComponent', () => {
  it('mostra cada regra com o seu nome e diz que elas não mudam por banca', async () => {
    const tela = TestBed.createComponent(RegrasDoEditalComponent);
    tela.componentRef.setInput('regras', [
      { termo: 'Modalidades atendidas', texto: 'Somente 2 modalidades', itens: ['AC', 'LB_Q'] },
      { termo: 'Recurso', texto: 'O recurso se encerra na 1ª instância.' },
    ]);
    await tela.whenStable();
    const raiz = tela.nativeElement as HTMLElement;
    const termos = [...raiz.querySelectorAll('dt')].map((termo) => termo.textContent?.trim());

    expect(raiz.textContent).toContain('Estas regras vêm do edital e não mudam por banca.');
    expect(termos).toEqual(['Modalidades atendidas', 'Recurso']);
    expect(raiz.querySelectorAll('li')).toHaveLength(2);
  });
});
