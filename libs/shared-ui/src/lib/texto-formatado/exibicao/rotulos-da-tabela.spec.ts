import { TestBed } from '@angular/core/testing';
import { TextoFormatadoComponent } from './texto-formatado';

describe('rótulos das células', () => {
  it.each([
    '| Nome | **Prazo** |\n| --- | --- |\n| Ana | Hoje |\n| Bia | Amanhã |',
    '| *Nome* | [Prazo](mailto:contato@example.org) | **Situação** |\n| --- | --- | --- |\n| Ana | Hoje | Aberta |',
  ])('associa cada célula ao texto do cabeçalho', (texto) => {
    const fixture = TestBed.createComponent(TextoFormatadoComponent);
    fixture.componentRef.setInput('texto', texto);
    fixture.detectChanges();
    const tabela = (fixture.nativeElement as HTMLElement).querySelector('table');
    expect(tabela).not.toBeNull();
    if (!tabela) throw new Error('Tabela não encontrada');
    const cabecalhos = Array.from(tabela.querySelectorAll('th'), (th) => th.textContent?.trim());
    for (const linha of tabela.querySelectorAll('tbody tr')) {
      Array.from(linha.querySelectorAll('td')).forEach((celula, indice) => {
        expect(celula.getAttribute('data-label')).toBe(cabecalhos[indice]);
      });
    }
  });
});
