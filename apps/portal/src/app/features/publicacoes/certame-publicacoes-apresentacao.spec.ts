import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CertamePublicacoesComponent } from './certame-publicacoes';
import { medicina } from './certame-publicacoes.testing';

describe('apresentações de publicações', () => {
  it('distingue os ids e as referências de duas listas de publicações do mesmo processo', () => {
    TestBed.configureTestingModule({ imports: [CertamePublicacoesComponent] });
    const primeira = TestBed.createComponent(CertamePublicacoesComponent);
    const segunda = TestBed.createComponent(CertamePublicacoesComponent);
    for (const [fixture, id] of [
      [primeira, 'link'],
      [segunda, 'lista'],
    ] as const) {
      fixture.componentRef.setInput('certameId', id + '-certame');
      fixture.componentRef.setInput('publicacoes', medicina);
    }
    primeira.detectChanges();
    segunda.detectChanges();
    for (const fixture of [primeira, segunda]) {
      (fixture.nativeElement as HTMLElement).querySelector('button')?.click();
      fixture.detectChanges();
    }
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
  });
});
