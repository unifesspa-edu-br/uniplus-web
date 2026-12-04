import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DemonstracaoDoTextoFormatadoPage } from './demonstracao-do-texto-formatado.page';

const exemplo = '# Guia de exemplo';

async function verificarTitulo(titulo: string): Promise<void> {
  TestBed.configureTestingModule({
    providers: [{ provide: ActivatedRoute, useValue: { snapshot: { data: { exemplo } } } }],
  });
  const fixture = TestBed.createComponent(DemonstracaoDoTextoFormatadoPage);
  await vi.waitFor(() => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h2')?.textContent).toBe(titulo);
  });
}

describe('DemonstracaoDoTextoFormatadoPage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('exibe o texto carregado', async () => {
    const buscar = vi.fn().mockResolvedValue({ ok: true, text: async () => '# Termo recebido' });
    vi.stubGlobal('fetch', buscar);
    await verificarTitulo('Termo recebido');
    expect(buscar).toHaveBeenCalledWith('/assets/demonstracao/texto-formatado.md');
  });

  it('exibe o exemplo quando a resposta falha', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    await verificarTitulo('Guia de exemplo');
  });

  it('exibe o exemplo quando ocorre erro de rede', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Erro de rede')));
    await verificarTitulo('Guia de exemplo');
  });
});
