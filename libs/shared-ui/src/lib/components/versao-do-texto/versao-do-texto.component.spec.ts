import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { VersaoDoTextoComponent } from './versao-do-texto.component';

describe('VersaoDoTextoComponent', () => {
  function montar(aceite: FormControl<boolean>) {
    const fixture = TestBed.createComponent(VersaoDoTextoComponent);
    fixture.componentRef.setInput('versao', {
      numero: 1,
      ato: 'Ato',
      resumo: 'abc',
      texto: 'Termo',
    });
    fixture.componentRef.setInput('aceite', aceite);
    fixture.componentRef.setInput('tentou', true);
    fixture.detectChanges();
    return fixture;
  }

  it('apresenta texto formatado e preserva o espaço do número', () => {
    const fixture = montar(new FormControl(false, { nonNullable: true }));
    fixture.componentRef.setInput('versao', {
      numero: 2,
      ato: 'Ato',
      resumo: 'abc',
      texto: '# Título\n\n**Termo** nº 12',
    });
    fixture.detectChanges();
    const regiao = fixture.nativeElement.querySelector('[role="region"]') as HTMLElement;
    expect(regiao.querySelector('h3')?.textContent).toBe('Título');
    expect(regiao.querySelector('strong')?.textContent).toBe('Termo');
    expect(regiao.textContent).not.toContain('**');
    expect(regiao.textContent).toContain('nº\u00a012');
  });

  it('mostra a quebra simples do texto como um parágrafo corrido', () => {
    const fixture = montar(new FormControl(false, { nonNullable: true }));
    fixture.componentRef.setInput('versao', {
      numero: 2,
      ato: 'Ato',
      resumo: 'abc',
      texto: 'Ao aceitar este Termo, fico autenticado(a)\ncom a minha conta',
    });
    fixture.detectChanges();
    const regiao = fixture.nativeElement.querySelector('[role="region"]') as HTMLElement;
    expect(regiao.querySelectorAll('p')).toHaveLength(1);
    expect(regiao.querySelector('br')).toBeNull();
    expect(regiao.textContent).toContain('autenticado(a) com a minha conta');
  });

  it('identifica a região e permite receber foco', () => {
    const fixture = montar(new FormControl(false, { nonNullable: true }));
    const regiao = fixture.nativeElement.querySelector('[role="region"]') as HTMLElement;
    expect(regiao.getAttribute('aria-label')).toBe(
      'Texto do termo de confidencialidade e responsabilidade, versão 1',
    );
    expect(regiao.getAttribute('tabindex')).toBe('0');
  });

  it('apresenta o código de verificação com explicação', () => {
    const fixture = montar(new FormControl(false, { nonNullable: true }));
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain('Código de verificação do texto');
    expect(tela.textContent).toContain('Identifica o texto exato deste termo');
    expect(tela.querySelector('ui-codigo-de-verificacao code')?.textContent).toBe('abc');
    expect(tela.textContent).not.toMatch(/SHA-256|Resumo do texto/u);
  });

  it('acompanha a marcação feita por código: o erro e o aria-invalid saem e voltam', async () => {
    const aceite = new FormControl(false, { nonNullable: true });
    const fixture = montar(aceite);
    const host = fixture.nativeElement as HTMLElement;
    const caixa = () => host.querySelector<HTMLInputElement>('input[type="checkbox"]');
    expect(caixa()?.getAttribute('aria-invalid')).toBe('true');
    const id = caixa()?.getAttribute('aria-describedby');
    expect(host.querySelector(`#${id}`)?.textContent).toContain('Erro: Marque');

    aceite.setValue(true);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(caixa()?.getAttribute('aria-invalid')).toBeNull();
    expect(host.textContent).not.toContain('Marque o aceite do termo para continuar.');

    aceite.setValue(false);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(host.textContent).toContain('Marque o aceite do termo para continuar.');
  });
});
