import { DOCUMENT } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import { AvisoDeFalhaAoCarregarComponent } from './aviso-de-falha-ao-carregar';

const TITULO = 'O termo não foi carregado';
const TEXTO = 'Verifique sua conexão e recarregue a página.';
const CONTINUAR = 'Continuar sem as ações do perfil protegido';
const SEM_RESPOSTA = 'O sistema não respondeu. Verifique sua conexão e tente de novo.';
const ENDERECO_BASE = 'https://uniplus.example/portal/';
const CONFIG_DO_SERVIDOR = `${ENDERECO_BASE}assets/runtime-config.json`;

function respostaEmAberto(): {
  resolver: (resposta: Response) => void;
  pedido: Promise<Response>;
} {
  let resolver!: (resposta: Response) => void;
  const pedido = new Promise<Response>((concluir) => (resolver = concluir));
  return { resolver, pedido };
}

function pedidoQueEsperaAbortar(_endereco: string, opcoes: RequestInit): Promise<Response> {
  return new Promise<Response>((_resolver, rejeitar) => {
    opcoes.signal?.addEventListener('abort', () =>
      rejeitar(new DOMException('Pedido abortado', 'AbortError')),
    );
  });
}

describe('AvisoDeFalhaAoCarregarComponent', () => {
  let fixture: ComponentFixture<AvisoDeFalhaAoCarregarComponent>;
  let fetchMock: ReturnType<typeof vi.fn>;
  let recarregar: Mock<() => void>;
  let continuar: Mock<() => void>;

  beforeEach(async () => {
    ligarRelogioControlado();
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await TestBed.configureTestingModule({
      imports: [AvisoDeFalhaAoCarregarComponent],
    }).compileComponents();
    const documento = new Proxy(document, {
      get: (alvo, chave) => {
        if (chave === 'baseURI') return ENDERECO_BASE;
        const valor = Reflect.get(alvo, chave) as unknown;
        return typeof valor === 'function' ? valor.bind(alvo) : valor;
      },
    });
    TestBed.overrideComponent(AvisoDeFalhaAoCarregarComponent, {
      add: { providers: [{ provide: DOCUMENT, useValue: documento }] },
    });
    fixture = TestBed.createComponent(AvisoDeFalhaAoCarregarComponent);
    recarregar = vi.fn<() => void>();
    continuar = vi.fn<() => void>();
    fixture.componentInstance.recarregar.subscribe(recarregar);
    fixture.componentInstance.continuar.subscribe(continuar);
    fixture.componentRef.setInput('titulo', TITULO);
    fixture.componentRef.setInput('texto', TEXTO);
    fixture.componentRef.setInput('rotuloDeContinuar', CONTINUAR);
    fixture.componentRef.setInput('aberto', true);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    fixture.detectChanges();
  });

  afterEach(() => {
    (fixture.nativeElement as HTMLElement).remove();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  const tela = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const dialogo = (): HTMLDialogElement => tela().querySelector('dialog') as HTMLDialogElement;
  const botao = (rotulo: string): HTMLButtonElement =>
    [...tela().querySelectorAll('button')].find(
      (item) => (item.getAttribute('aria-label') ?? item.textContent?.trim()) === rotulo,
    ) as HTMLButtonElement;

  async function assentar(): Promise<void> {
    await passarOTempo(0);
    fixture.detectChanges();
  }

  it('confere o servidor antes de recarregar e cobre o botão durante a conferência', async () => {
    fetchMock.mockResolvedValue({ ok: true });
    botao('Recarregar').click();
    fixture.detectChanges();

    expect(fetchMock).toHaveBeenCalledWith(CONFIG_DO_SERVIDOR, {
      cache: 'no-store',
      signal: expect.any(AbortSignal),
    });
    expect(recarregar).not.toHaveBeenCalled();
    expect(tela().querySelector('.uni-dialog__operacao')?.textContent).not.toBe('');
    expect(botao('Fechar').getAttribute('aria-disabled')).toBe('true');
    expect(botao('Recarregar').getAttribute('aria-busy')).toBe('true');

    await assentar();

    expect(recarregar).toHaveBeenCalledOnce();
    expect(botao('Recarregar').hasAttribute('aria-busy')).toBe(false);
  });

  it.each([
    ['responde com erro', () => Promise.resolve({ ok: false, status: 503 } as Response)],
    ['não responde', () => Promise.reject(new TypeError('Failed to fetch'))],
  ])('não recarrega e avisa quando o servidor %s', async (_caso, resposta) => {
    fetchMock.mockImplementation(resposta);
    botao('Recarregar').click();
    await assentar();

    expect(recarregar).not.toHaveBeenCalled();
    expect(dialogo().open).toBe(true);
    expect(tela().querySelector('[role="alert"]')?.textContent).toContain(SEM_RESPOSTA);
  });

  it('desiste depois de 10 segundos e avisa', async () => {
    fetchMock.mockImplementation(pedidoQueEsperaAbortar);
    botao('Recarregar').click();
    await passarOTempo(9_999);
    fixture.detectChanges();
    expect(tela().querySelector('[role="alert"]')).toBeNull();
    expect(recarregar).not.toHaveBeenCalled();

    await passarOTempo(1);
    fixture.detectChanges();

    expect(recarregar).not.toHaveBeenCalled();
    expect(tela().querySelector('[role="alert"]')?.textContent).toContain(SEM_RESPOSTA);
  });

  it('faz uma só conferência para cliques repetidos', async () => {
    const { resolver, pedido } = respostaEmAberto();
    fetchMock.mockReturnValue(pedido);
    botao('Recarregar').click();
    botao('Recarregar').click();
    botao('Recarregar').click();
    await assentar();
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(recarregar).not.toHaveBeenCalled();

    resolver({ ok: true } as Response);
    await assentar();

    expect(recarregar).toHaveBeenCalledOnce();
  });

  it('impede a recarga quando o aviso fecha durante a conferência', async () => {
    const { resolver, pedido } = respostaEmAberto();
    fetchMock.mockReturnValue(pedido);
    botao('Recarregar').click();
    fixture.detectChanges();
    botao('Fechar').click();
    expect(dialogo().open).toBe(true);
    expect(continuar).not.toHaveBeenCalled();

    fixture.componentRef.setInput('aberto', false);
    fixture.detectChanges();
    resolver({ ok: true } as Response);
    await assentar();

    expect(continuar).not.toHaveBeenCalled();
    expect(recarregar).not.toHaveBeenCalled();
  });

  it('recusa continuar enquanto confere o servidor', async () => {
    const { resolver, pedido } = respostaEmAberto();
    fetchMock.mockReturnValue(pedido);
    botao('Recarregar').click();
    botao(CONTINUAR).click();
    fixture.detectChanges();

    expect(continuar).not.toHaveBeenCalled();
    expect(dialogo().open).toBe(true);

    resolver({ ok: true } as Response);
    await assentar();

    expect(recarregar).toHaveBeenCalledOnce();
  });

  it('sem botão de continuar, só sai pelo rodapé e o foco vai para Recarregar', async () => {
    fixture.componentRef.setInput('rotuloDeContinuar', null);
    fixture.detectChanges();
    TestBed.tick();

    expect(botao('Fechar')).toBeUndefined();
    expect(botao(CONTINUAR)).toBeUndefined();
    expect(document.activeElement).toBe(botao('Recarregar'));
    const escape = new Event('cancel', { cancelable: true });
    dialogo().dispatchEvent(escape);
    fixture.detectChanges();
    expect(escape.defaultPrevented).toBe(true);
    expect(dialogo().open).toBe(true);

    fetchMock.mockResolvedValue({ ok: true });
    botao('Recarregar').click();
    await assentar();

    expect(recarregar).toHaveBeenCalledOnce();
  });

  it('fechar pelo botão ou por Esc emite continuar', () => {
    botao('Fechar').click();
    fixture.detectChanges();
    expect(continuar).toHaveBeenCalledOnce();

    fixture.componentRef.setInput('aberto', false);
    fixture.detectChanges();
    fixture.componentRef.setInput('aberto', true);
    fixture.detectChanges();
    dialogo().dispatchEvent(new Event('cancel', { cancelable: true }));
    fixture.detectChanges();
    expect(continuar).toHaveBeenCalledTimes(2);
    expect(recarregar).not.toHaveBeenCalled();
  });

  it('não apresenta violação de acessibilidade', async () => {
    fetchMock.mockResolvedValue({ ok: false });
    botao('Recarregar').click();
    await assentar();
    vi.useRealTimers();

    const resultado = await axe.run(tela(), {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
      rules: { region: { enabled: false } },
    });

    expect(resultado.violations).toEqual([]);
  });
});
