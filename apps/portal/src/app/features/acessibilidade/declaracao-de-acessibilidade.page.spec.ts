import { TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { DeclaracaoDeAcessibilidadePage } from './declaracao-de-acessibilidade.page';

describe('Declaração de acessibilidade', () => {
  function montar(): HTMLElement {
    const fixture = TestBed.createComponent(DeclaracaoDeAcessibilidadePage);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('apresenta o título e as seis seções na ordem', () => {
    const pagina = montar();
    expect(pagina.querySelector('h1')?.textContent?.trim()).toBe('Acessibilidade');
    expect(Array.from(pagina.querySelectorAll('h2'), (h2) => h2.textContent?.trim())).toEqual([
      'Nosso compromisso',
      'Situação de conformidade',
      'Recursos de acessibilidade',
      'Limitações conhecidas',
      'Como o portal foi avaliado',
      'Relatar uma barreira de acessibilidade',
    ]);
  });

  it('informa conformidade, data e contato sem mencionar sessão', () => {
    const pagina = montar();
    expect(pagina.textContent).toContain('é conforme');
    expect(pagina.textContent).not.toContain('parcialmente');
    expect(pagina.textContent?.toLowerCase()).not.toContain('sessão');
    expect(pagina.textContent).toContain('2 de dezembro de 2026');
    expect(pagina.querySelector('a')?.getAttribute('href')).toBe(
      'mailto:uniplus-suporte@unifesspa.edu.br',
    );
  });

  it('não apresenta violação de acessibilidade', async () => {
    const resultado = await axe.run(montar(), { rules: { region: { enabled: false } } });
    expect(resultado.violations).toEqual([]);
  });
});
