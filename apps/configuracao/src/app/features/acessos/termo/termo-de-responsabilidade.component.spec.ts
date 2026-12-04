import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { acompanharLeitura } from '@uniplus/shared-ui/components';
import { TermoDeResponsabilidadeComponent } from './termo-de-responsabilidade.component';

describe('TermoDeResponsabilidadeComponent', () => {
  it('apresenta o texto formatado abaixo do título da seção', () => {
    const fixture = TestBed.createComponent(TermoDeResponsabilidadeComponent);
    fixture.componentRef.setInput('versao', {
      numero: 1,
      ato: 'Ato',
      resumo: 'abc',
      texto: '# Título\n\n**Termo**',
    });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('h2')).not.toBeNull();
    expect(host.querySelector('ui-versao-do-texto h3')?.textContent).toBe('Título');
    expect(host.querySelector('ui-versao-do-texto strong')?.textContent).toBe('Termo');
    expect(host.querySelector('ui-versao-do-texto')?.textContent).not.toContain('**');
  });

  it('com a leitura em falha, mostra a falha com "Tentar novamente" e repete a leitura', async () => {
    const recarregar = vi.fn(() => true);
    const leitura = TestBed.runInInjectionContext(() =>
      acompanharLeitura({
        falha: signal('Não foi possível carregar o termo.'),
        pendente: signal(false),
        recarregar,
        destino: () => null,
      }),
    );
    const fixture = TestBed.createComponent(TermoDeResponsabilidadeComponent);
    fixture.componentRef.setInput('leitura', leitura);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('ui-falha-de-leitura')?.textContent).toContain(
      'Não foi possível carregar o termo.',
    );
    [...host.querySelectorAll('button')]
      .find((b) => b.textContent?.trim() === 'Tentar novamente')
      ?.click();

    expect(recarregar).toHaveBeenCalledTimes(1);
  });
});
