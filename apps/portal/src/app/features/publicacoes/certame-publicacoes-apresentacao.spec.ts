import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CertamePublicacoesComponent } from './certame-publicacoes';
import { medicina } from './certame-publicacoes.testing';

describe('apresentações de publicações', () => {
  it('abre o painel solicitado, fecha ao clicar e distingue IDs e referências do mesmo certame', () => {
    TestBed.configureTestingModule({ imports: [CertamePublicacoesComponent] });
    const primeira = TestBed.createComponent(CertamePublicacoesComponent);
    const segunda = TestBed.createComponent(CertamePublicacoesComponent);
    for (const [fixture, id] of [
      [primeira, 'link'],
      [segunda, 'lista'],
    ] as const) {
      fixture.componentRef.setInput('certameId', id + '-certame');
      fixture.componentRef.setInput('abertoInicialmente', true);
      fixture.componentRef.setInput('publicacoes', medicina);
    }
    primeira.detectChanges();
    segunda.detectChanges();
    const hosts = [primeira.nativeElement as HTMLElement, segunda.nativeElement as HTMLElement];
    const ids = hosts.map((host) =>
      Array.from(host.querySelectorAll('[id]'), (elemento) => elemento.id),
    );
    expect(ids[0].some((id) => ids[1].includes(id))).toBe(false);
    for (const host of hosts) {
      for (const elemento of host.querySelectorAll('[aria-labelledby], [aria-controls]')) {
        const id =
          elemento.getAttribute('aria-labelledby') ?? elemento.getAttribute('aria-controls');
        expect(host.querySelector(`[id="${id}"]`)).not.toBeNull();
      }
    }
    const botao = hosts[0].querySelector<HTMLButtonElement>('button') as HTMLButtonElement;
    expect(botao.getAttribute('aria-expanded')).toBe('true');
    botao.click();
    primeira.detectChanges();
    expect(botao.getAttribute('aria-expanded')).toBe('false');
    primeira.componentRef.setInput('certameId', 'outro');
    primeira.detectChanges();
    expect(botao.getAttribute('aria-expanded')).toBe('true');
  });
});
