import { TestBed } from '@angular/core/testing';
import { TextoFormatadoComponent } from './texto-formatado';

describe('semântica da tabela', () => {
  it.each([
    '| Nome | **Prazo** |\n| --- | --- |\n| Ana | Hoje |\n| Bia | Amanhã |',
    '| *Nome* | [Prazo](mailto:contato@example.org) | **Situação** |\n| --- | --- | --- |\n| Ana | Hoje | Aberta |',
  ])('mantém cabeçalhos de coluna e células na tabela', (texto) => {
    const fixture = TestBed.createComponent(TextoFormatadoComponent);
    fixture.componentRef.setInput('texto', texto);
    fixture.detectChanges();
    const regiao = (fixture.nativeElement as HTMLElement).querySelector('[role="region"]');
    expect(regiao?.getAttribute('tabindex')).toBe('0');
    expect(regiao?.getAttribute('aria-label')).toBeTruthy();
    const tabela = regiao?.querySelector('table');
    expect(tabela?.querySelector('thead')).not.toBeNull();
    expect(tabela?.querySelectorAll('thead th[scope="col"]').length).toBeGreaterThan(0);
    expect(tabela?.querySelectorAll('tbody td').length).toBeGreaterThan(0);
    expect(regiao?.classList.contains('table-responsive')).toBe(false);
  });
});
