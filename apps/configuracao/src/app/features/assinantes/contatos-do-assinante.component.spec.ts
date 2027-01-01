import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ContatosDoAssinanteDto, type AssinanteDto } from '@uniplus/shared-data/configuracao';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContatosDoAssinanteComponent } from './contatos-do-assinante.component';
import { LeituraDoAssinante } from './leitura-do-assinante';

const assinante = (id: string): AssinanteDto => ({ id, nome: `Pessoa ${id}` }) as AssinanteDto;

describe('ContatosDoAssinanteComponent', () => {
  const falha = signal<string | null>(null);
  const carregando = signal(false);
  const contatos = signal<ContatosDoAssinanteDto | null>(null);
  const reler = vi.fn();
  const fechar = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
    falha.set(null);
    carregando.set(false);
    contatos.set(null);
    TestBed.configureTestingModule({
      imports: [ContatosDoAssinanteComponent],
      providers: [
        {
          provide: LeituraDoAssinante,
          useValue: { contatos, carregando, falha, reler, fechar },
        },
      ],
    });
  });

  function montar() {
    const fixture = TestBed.createComponent(ContatosDoAssinanteComponent);
    fixture.componentRef.setInput('unidadeId', 'u1');
    fixture.detectChanges();
    return fixture;
  }

  it('trocar o assinante durante a nova tentativa recomeça o acompanhamento', async () => {
    const fixture = montar();
    falha.set('Servidor indisponível');
    fixture.componentRef.setInput('assinante', assinante('a'));
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const botao = Array.from(raiz.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Tentar novamente'),
    ) as HTMLButtonElement;
    botao.click();
    fixture.detectChanges();
    expect(reler).toHaveBeenCalledTimes(1);

    carregando.set(true);
    falha.set(null);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    fixture.componentRef.setInput('assinante', assinante('b'));
    carregando.set(false);
    falha.set('Servidor indisponível');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(raiz.textContent).not.toContain('também falhou');
    const tentar = Array.from(raiz.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Tentar novamente'),
    );
    expect(tentar?.getAttribute('aria-disabled')).toBeNull();
  });
});
