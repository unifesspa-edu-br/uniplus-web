import { APP_BASE_HREF } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CopiarLinkPublicacoesComponent } from './copiar-link-publicacoes';

const clipboardOriginal = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

afterEach(() => {
  if (clipboardOriginal) Object.defineProperty(navigator, 'clipboard', clipboardOriginal);
  else Reflect.deleteProperty(navigator, 'clipboard');
});

describe('cópia do link de publicações', () => {
  it.each(['/', '/portal/'])('copia URL absoluta com base %s', async (base) => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    TestBed.configureTestingModule({
      imports: [CopiarLinkPublicacoesComponent],
      providers: [provideRouter([]), { provide: APP_BASE_HREF, useValue: base }],
    });
    const fixture = TestBed.createComponent(CopiarLinkPublicacoesComponent);
    fixture.componentRef.setInput('identificador', 'processo 1');
    fixture.componentRef.setInput('nome', 'Processo 1');
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelector('button')?.click();
    await Promise.resolve();
    fixture.detectChanges();
    expect(writeText).toHaveBeenCalledWith(
      `${location.origin}${base}processos?publicacoes=processo%201`,
    );
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role=status]')?.textContent,
    ).toContain('Link copiado');
  });

  it.each(['falha', 'ausente'])(
    'oferece endereço selecionável quando a área de transferência está %s',
    async (cenario) => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value:
          cenario === 'falha' ? { writeText: vi.fn().mockRejectedValue(new Error()) } : undefined,
      });
      TestBed.configureTestingModule({
        imports: [CopiarLinkPublicacoesComponent],
        providers: [provideRouter([]), { provide: APP_BASE_HREF, useValue: '/' }],
      });
      const fixture = TestBed.createComponent(CopiarLinkPublicacoesComponent);
      fixture.componentRef.setInput('identificador', 'outro');
      fixture.componentRef.setInput('nome', 'Outro');
      fixture.detectChanges();
      (fixture.nativeElement as HTMLElement).querySelector('button')?.click();
      await Promise.resolve();
      fixture.detectChanges();
      const campo = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input');
      expect(campo?.readOnly).toBe(true);
      expect(campo?.value).toContain('/processos?publicacoes=outro');
    },
  );
  it('omite o fragmento ao copiar', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const rota = { snapshot: { fragment: 'certames-lista' } };
    TestBed.configureTestingModule({
      imports: [CopiarLinkPublicacoesComponent],
      providers: [
        provideRouter([]),
        { provide: APP_BASE_HREF, useValue: '/portal/' },
        { provide: ActivatedRoute, useValue: rota },
      ],
    });
    const fixture = TestBed.createComponent(CopiarLinkPublicacoesComponent);
    fixture.componentRef.setInput('identificador', 'certame');
    fixture.componentRef.setInput('nome', 'Certame');
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelector('button')?.click();
    await Promise.resolve();
    expect(writeText).toHaveBeenCalledWith(
      `${location.origin}/portal/processos?publicacoes=certame`,
    );
    rota.snapshot.fragment = 'outro';
    (fixture.nativeElement as HTMLElement).querySelector('button')?.click();
    await Promise.resolve();
    expect(writeText).toHaveBeenLastCalledWith(
      `${location.origin}/portal/processos?publicacoes=certame`,
    );
  });
});
