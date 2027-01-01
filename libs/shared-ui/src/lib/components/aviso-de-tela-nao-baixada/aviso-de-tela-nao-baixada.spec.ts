import { APP_BASE_HREF, DOCUMENT } from '@angular/common';
import { Component } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { esperarUmTurno } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AvisoDeTelaNaoBaixadaComponent } from './aviso-de-tela-nao-baixada';

@Component({
  selector: 'ui-tela-de-teste',
  standalone: true,
  template: '<p>Tela aberta</p>',
})
class TelaDeTesteComponent {}

interface LocalizacaoFalsa {
  assign: ReturnType<typeof vi.fn>;
  reload: ReturnType<typeof vi.fn>;
  href: string;
}

const MENSAGEM_DO_CHROMIUM = 'Failed to fetch dynamically imported module';
const ENDERECO_BASE = 'https://uniplus.example/portal/';
const TITULO = 'A tela não foi carregada';
const CONTINUAR = 'Continuar nesta tela';
const SEM_RESPOSTA = 'O sistema não respondeu. Verifique sua conexão e tente de novo.';

let liberarNavegacao: (() => void) | null = null;

const ROTAS = [
  { path: 'inicio', component: TelaDeTesteComponent },
  { path: 'outra', component: TelaDeTesteComponent },
  {
    path: 'destino',
    loadComponent: () => Promise.reject(new TypeError(MENSAGEM_DO_CHROMIUM)),
  },
  {
    path: 'falha-comum',
    loadComponent: () => Promise.reject(new TypeError('Failed to fetch')),
  },
  {
    path: 'erro-de-programacao',
    loadComponent: () => Promise.reject(new SyntaxError('Unexpected token <')),
  },
  {
    path: 'em-espera',
    component: TelaDeTesteComponent,
    canActivate: [
      () =>
        new Promise<boolean>((resolver) => {
          liberarNavegacao = () => resolver(true);
        }),
    ],
  },
  { path: '**', component: TelaDeTesteComponent },
];

function documentoCom(localizacao: LocalizacaoFalsa): Document {
  return new Proxy(document, {
    get: (alvo, chave) => {
      if (chave === 'location') return localizacao;
      if (chave === 'baseURI') return ENDERECO_BASE;
      const valor = Reflect.get(alvo, chave) as unknown;
      return typeof valor === 'function' ? valor.bind(alvo) : valor;
    },
  });
}

function respostaEmAberto(): { resolver: (resposta: Response) => void; pedido: Promise<Response> } {
  let resolver!: (resposta: Response) => void;
  const pedido = new Promise<Response>((concluir) => (resolver = concluir));
  return { resolver, pedido };
}

describe('AvisoDeTelaNaoBaixadaComponent', () => {
  let fixture: ComponentFixture<AvisoDeTelaNaoBaixadaComponent> | null = null;

  beforeEach(() => {
    liberarNavegacao = null;
    document.head.querySelector('base')?.remove();
    const base = document.createElement('base');
    base.setAttribute('href', '/portal/');
    document.head.appendChild(base);
  });

  afterEach(() => {
    liberarNavegacao?.();
    liberarNavegacao = null;
    fixture?.nativeElement.remove();
    fixture = null;
    document.head.querySelector('base')?.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const tela = (): HTMLElement => fixture?.nativeElement as HTMLElement;
  const dialogo = (): HTMLDialogElement => tela().querySelector('dialog') as HTMLDialogElement;
  const botao = (rotulo: string): HTMLButtonElement | undefined =>
    [...tela().querySelectorAll('button')].find(
      (item) => (item.getAttribute('aria-label') ?? item.textContent?.trim()) === rotulo,
    );

  async function montar(): Promise<{ router: Router; localizacao: LocalizacaoFalsa }> {
    await TestBed.configureTestingModule({
      imports: [AvisoDeTelaNaoBaixadaComponent],
      providers: [provideRouter(ROTAS), { provide: APP_BASE_HREF, useValue: '/portal/' }],
    }).compileComponents();
    const localizacao: LocalizacaoFalsa = {
      assign: vi.fn(),
      reload: vi.fn(),
      href: 'http://localhost:3000/portal/',
    };
    TestBed.overrideComponent(AvisoDeTelaNaoBaixadaComponent, {
      add: { providers: [{ provide: DOCUMENT, useValue: documentoCom(localizacao) }] },
    });
    fixture = TestBed.createComponent(AvisoDeTelaNaoBaixadaComponent);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    fixture.detectChanges();
    return { router: TestBed.inject(Router), localizacao };
  }

  async function navegarAte(router: Router, url: string, falha: boolean): Promise<void> {
    const resultado = router.navigateByUrl(url).catch(() => false);
    await resultado;
    await esperarUmTurno();
    fixture?.detectChanges();
    if (falha) expect(dialogo().open).toBe(true);
  }

  it('avisa ao abrir um endereço, sem continuar e com o foco em Recarregar', async () => {
    const { router, localizacao } = await montar();

    await navegarAte(router, '/destino?passo=2#secao', true);
    TestBed.tick();

    expect(tela().querySelector('h3')?.textContent).toBe(TITULO);
    expect(tela().textContent).toContain('O que você preencheu e não salvou se perde.');
    expect(tela().textContent).not.toContain('/destino');
    expect(tela().textContent).not.toContain('passo=2');
    expect(botao('Fechar')).toBeUndefined();
    expect(botao(CONTINUAR)).toBeUndefined();
    expect(document.activeElement).toBe(botao('Recarregar'));
    expect(localizacao.assign).not.toHaveBeenCalled();
    expect(localizacao.reload).not.toHaveBeenCalled();
  });

  it('com o aplicativo aberto, recarregar leva à tela pedida sob o base href', async () => {
    const { router, localizacao } = await montar();
    await navegarAte(router, '/inicio', false);
    await navegarAte(router, '/destino?passo=2#secao', true);
    TestBed.tick();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));

    expect(botao(CONTINUAR)).toBeDefined();
    expect(document.activeElement).toBe(botao('Fechar'));
    botao('Recarregar')?.click();
    fixture?.detectChanges();
    await esperarUmTurno();
    fixture?.detectChanges();

    expect(localizacao.assign).toHaveBeenCalledOnce();
    expect(localizacao.assign).toHaveBeenCalledWith('/portal/destino?passo=2#secao');
    expect(localizacao.reload).not.toHaveBeenCalled();
  });

  it.each([
    ['outro fragmento', '#antigo'],
    ['o mesmo fragmento', '#novo'],
  ])(
    'quando o destino tem fragmento na mesma página (%s), recarrega depois de assign',
    async (_caso, fragmentoDaBarra) => {
      const { router, localizacao } = await montar();
      await navegarAte(router, '/inicio', false);
      localizacao.href = `http://localhost:3000/portal/destino?passo=2${fragmentoDaBarra}`;
      await navegarAte(router, '/destino?passo=2#novo', true);
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));

      botao('Recarregar')?.click();
      fixture?.detectChanges();
      await esperarUmTurno();
      fixture?.detectChanges();

      expect(localizacao.assign).toHaveBeenCalledWith('/portal/destino?passo=2#novo');
      expect(localizacao.reload).toHaveBeenCalledOnce();
    },
  );

  it('quando o destino não tem fragmento, só faz assign', async () => {
    const { router, localizacao } = await montar();
    await navegarAte(router, '/inicio', false);
    localizacao.href = 'http://localhost:3000/portal/destino?passo=2#antigo';
    await navegarAte(router, '/destino?passo=2', true);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));

    botao('Recarregar')?.click();
    fixture?.detectChanges();
    await esperarUmTurno();
    fixture?.detectChanges();

    expect(localizacao.assign).toHaveBeenCalledWith('/portal/destino?passo=2');
    expect(localizacao.reload).not.toHaveBeenCalled();
  });

  it('não recarrega quando o servidor responde com erro', async () => {
    const { router, localizacao } = await montar();
    await navegarAte(router, '/inicio', false);
    await navegarAte(router, '/destino', true);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }));

    botao('Recarregar')?.click();
    fixture?.detectChanges();
    await esperarUmTurno();
    fixture?.detectChanges();

    expect(localizacao.assign).not.toHaveBeenCalled();
    expect(tela().querySelector('[role="alert"]')?.textContent).toContain(SEM_RESPOSTA);
  });

  it.each([
    ['falha comum de pedido', 'falha-comum'],
    ['erro de programação', 'erro-de-programacao'],
  ])('continua sem avisar para %s', async (_caso, rota) => {
    const { router, localizacao } = await montar();
    await navegarAte(router, '/inicio', false);

    await router.navigateByUrl(`/${rota}`).catch(() => false);
    await esperarUmTurno();
    fixture?.detectChanges();

    expect(dialogo().open).toBe(false);
    expect(localizacao.assign).not.toHaveBeenCalled();
    expect(localizacao.reload).not.toHaveBeenCalled();
  });

  it('some quando a pessoa consegue abrir outra tela', async () => {
    const { router } = await montar();
    await navegarAte(router, '/inicio', false);
    await navegarAte(router, '/destino', true);

    await navegarAte(router, '/outra', false);

    expect(dialogo().open).toBe(false);
  });

  it('continuar fecha o aviso sem recarregar e ele reabre se a tela falhar de novo', async () => {
    const { router, localizacao } = await montar();
    await navegarAte(router, '/inicio', false);
    await navegarAte(router, '/destino', true);

    botao(CONTINUAR)?.click();
    fixture?.detectChanges();
    expect(dialogo().open).toBe(false);
    expect(localizacao.assign).not.toHaveBeenCalled();

    await navegarAte(router, '/destino', true);
    expect(dialogo().open).toBe(true);
  });

  it('espera em suspenso e aparece quando o outro diálogo fecha', async () => {
    const { router } = await montar();
    await navegarAte(router, '/inicio', false);
    fixture?.componentRef.setInput('suspenso', true);
    fixture?.detectChanges();

    await router.navigateByUrl('/destino').catch(() => false);
    await esperarUmTurno();
    fixture?.detectChanges();
    expect(dialogo().open).toBe(false);

    fixture?.componentRef.setInput('suspenso', false);
    fixture?.detectChanges();
    expect(dialogo().open).toBe(true);
  });

  it('clicar duas vezes confere uma vez e fechar durante a conferência impede a recarga', async () => {
    const { router, localizacao } = await montar();
    await navegarAte(router, '/inicio', false);
    await navegarAte(router, '/destino', true);
    const { resolver, pedido } = respostaEmAberto();
    const fetchMock = vi.fn().mockReturnValue(pedido);
    vi.stubGlobal('fetch', fetchMock);

    botao('Recarregar')?.click();
    botao('Recarregar')?.click();
    fixture?.detectChanges();
    expect(fetchMock).toHaveBeenCalledOnce();
    fixture?.componentRef.setInput('suspenso', true);
    fixture?.detectChanges();
    resolver({ ok: true } as Response);
    await esperarUmTurno();
    fixture?.detectChanges();

    expect(localizacao.assign).not.toHaveBeenCalled();
  });

  it('uma navegação nova descarta a falha antiga, mesmo com o aviso suspenso', async () => {
    const { router } = await montar();
    await navegarAte(router, '/inicio', false);
    fixture?.componentRef.setInput('suspenso', true);
    fixture?.detectChanges();
    await router.navigateByUrl('/destino').catch(() => false);
    await esperarUmTurno();
    fixture?.detectChanges();
    expect(dialogo().open).toBe(false);

    await router.navigateByUrl('/falha-comum').catch(() => false);
    await esperarUmTurno();
    fixture?.componentRef.setInput('suspenso', false);
    fixture?.detectChanges();

    expect(dialogo().open).toBe(false);
  });

  it('voltar durante a conferência cancela a conferência e não recarrega', async () => {
    const { router, localizacao } = await montar();
    await navegarAte(router, '/inicio', false);
    await navegarAte(router, '/destino', true);
    const { resolver, pedido } = respostaEmAberto();
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(pedido));
    botao('Recarregar')?.click();
    fixture?.detectChanges();

    const volta = router.navigateByUrl('/em-espera').catch(() => false);
    await esperarUmTurno();
    fixture?.detectChanges();
    expect(dialogo().open).toBe(false);
    resolver({ ok: true } as Response);
    await esperarUmTurno();
    fixture?.detectChanges();
    expect(localizacao.assign).not.toHaveBeenCalled();

    liberarNavegacao?.();
    await volta;
  });

  it('não põe o endereço em registro nem em mensagem', async () => {
    const registros = (['log', 'warn', 'error'] as const).map((meio) =>
      vi.spyOn(console, meio).mockImplementation(() => undefined),
    );
    const { router } = await montar();
    await navegarAte(router, '/inicio', false);
    await navegarAte(router, '/destino?segredo=42#secao', true);

    expect(tela().textContent).not.toContain('segredo=42');
    expect(tela().textContent).not.toContain('/destino');
    for (const registro of registros) {
      expect(JSON.stringify(registro.mock.calls)).not.toContain('segredo=42');
      expect(JSON.stringify(registro.mock.calls)).not.toContain('#secao');
    }
  });
});
