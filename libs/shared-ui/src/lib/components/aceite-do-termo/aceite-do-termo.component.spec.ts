import { DOCUMENT } from '@angular/common';
import {
  type ComponentFixture,
  DeferBlockBehavior,
  DeferBlockState,
  TestBed,
} from '@angular/core/testing';
import { esperarUmTurno } from '@uniplus/shared-testing';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EstadoDaJanelaDeAceite } from '../janela-de-aceite/janela-de-aceite.component';
import { AceiteDoTermoComponent } from './aceite-do-termo.component';

const CONTINUAR = 'Continuar sem as ações do perfil protegido';
const INDISPONIVEL: EstadoDaJanelaDeAceite = { tipo: 'indisponivel' };
const FECHADA: EstadoDaJanelaDeAceite = { tipo: 'fechada' };

describe('AceiteDoTermoComponent quando a janela do termo não chega', () => {
  const recarregar = vi.fn();
  const continuarSem = vi.fn();
  let fixture: ComponentFixture<AceiteDoTermoComponent>;

  beforeEach(async () => {
    recarregar.mockReset();
    continuarSem.mockReset();
    const documento = new Proxy(document, {
      get: (alvo, chave) => {
        if (chave === 'location') return { reload: recarregar };
        const valor = Reflect.get(alvo, chave) as unknown;
        return typeof valor === 'function' ? valor.bind(alvo) : valor;
      },
    });
    TestBed.configureTestingModule({
      imports: [AceiteDoTermoComponent],
      deferBlockBehavior: DeferBlockBehavior.Manual,
    });
    TestBed.overrideComponent(AceiteDoTermoComponent, {
      add: { providers: [{ provide: DOCUMENT, useValue: documento }] },
    });
    fixture = TestBed.createComponent(AceiteDoTermoComponent);
    fixture.componentInstance.continuarSem.subscribe(continuarSem);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    mostrar(INDISPONIVEL);
    const [janela] = await fixture.getDeferBlocks();
    await janela.render(DeferBlockState.Error);
    fixture.detectChanges();
  });

  afterEach(() => {
    (fixture.nativeElement as HTMLElement).remove();
    vi.unstubAllGlobals();
  });

  const tela = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const dialogo = (): HTMLDialogElement => tela().querySelector('dialog') as HTMLDialogElement;
  const botao = (rotulo: string): HTMLButtonElement =>
    [...tela().querySelectorAll('button')].find(
      (item) => (item.getAttribute('aria-label') ?? item.textContent?.trim()) === rotulo,
    ) as HTMLButtonElement;

  function mostrar(estado: EstadoDaJanelaDeAceite): void {
    fixture.componentRef.setInput('estado', estado);
    fixture.detectChanges();
  }

  it('avisa, com o texto ligado ao diálogo, que recarregar descarta o que não foi salvo', () => {
    const texto = tela().querySelector(`#${dialogo().getAttribute('aria-describedby')}`);

    expect(dialogo().open).toBe(true);
    expect(dialogo().querySelector('h3')?.textContent).toContain('O termo não foi carregado');
    expect(texto?.textContent).toContain('recarregue a página');
    expect(texto?.textContent).toContain('não salvou se perde');
    expect(recarregar).not.toHaveBeenCalled();
  });

  it('recarrega a página só pelo botão, depois de o servidor responder', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    botao('Recarregar').click();
    await esperarUmTurno();

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(recarregar).toHaveBeenCalledOnce();
    expect(continuarSem).not.toHaveBeenCalled();
  });

  it('recusa seguir sem o termo enquanto confere o servidor', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));

    botao('Recarregar').click();
    botao(CONTINUAR).click();
    await esperarUmTurno();

    expect(continuarSem).not.toHaveBeenCalled();
    expect(recarregar).toHaveBeenCalledOnce();
  });

  it('não recarrega o termo quando o servidor não responde', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    botao('Recarregar').click();
    await esperarUmTurno();
    fixture.detectChanges();

    expect(recarregar).not.toHaveBeenCalled();
    expect(tela().querySelector('[role="alert"]')?.textContent).toContain(
      'O sistema não respondeu. Verifique sua conexão e tente de novo.',
    );
  });

  it.each([
    ['o botão de continuar', () => botao(CONTINUAR).click()],
    ['o botão de fechar', () => botao('Fechar').click()],
    ['a tecla Esc', () => dialogo().dispatchEvent(new Event('cancel', { cancelable: true }))],
  ])('com %s segue sem o termo, uma vez só', (_como, fechar) => {
    fechar();
    fixture.detectChanges();
    mostrar(FECHADA);

    expect(continuarSem).toHaveBeenCalledOnce();
    expect(dialogo().open).toBe(false);
    expect(recarregar).not.toHaveBeenCalled();
  });

  it('volta a avisar quando o termo é pedido de novo, e não antes de saber se há termo', () => {
    mostrar(FECHADA);
    mostrar({ tipo: 'carregando' });
    expect(dialogo().open).toBe(false);

    mostrar(INDISPONIVEL);

    expect(dialogo().open).toBe(true);
  });

  it('não apresenta violação de acessibilidade', async () => {
    const resultado = await axe.run(tela());

    expect(resultado.violations).toEqual([]);
  });
});
