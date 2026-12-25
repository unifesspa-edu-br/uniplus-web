import { resolve } from 'node:path';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import {
  AuthService,
  PerfisDeAcessoService,
  UserContextService,
} from '@uniplus/shared-auth/bootstrap';
import { BackToTopComponent } from '@uniplus/shared-ui/components';
import { PortalShellComponent } from './portal-shell';
import { declaracoesDaRegra, lerFolhaDeEstilo } from '@uniplus/shared-testing';

const isAuthenticated = signal(false);
const authServiceStub = { logout: () => undefined, login: () => undefined };
const perfisStub = { estado: signal('carregada'), rotulos: signal([]), perfis: signal([]) };
const userContextStub = {
  user: signal(null),
  displayName: signal(''),
  firstDisplayName: signal(''),
  isAuthenticated,
};

async function montar(): Promise<ComponentFixture<PortalShellComponent>> {
  await TestBed.configureTestingModule({
    imports: [PortalShellComponent],
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: authServiceStub },
      { provide: UserContextService, useValue: userContextStub },
      { provide: PerfisDeAcessoService, useValue: perfisStub },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(PortalShellComponent);
  fixture.detectChanges();
  return fixture;
}

/**
 * "Minhas inscrições" leva a uma rota autenticada (`authGuard` em
 * app.routes.ts) — o item de menu tem de espelhar isso, ou candidato
 * anônimo vê um link que só serve para jogá-lo em `/acesso-negado`.
 */
describe('PortalShellComponent — navegação por autenticação', () => {
  beforeEach(async () => {
    isAuthenticated.set(false);
    await TestBed.configureTestingModule({
      imports: [PortalShellComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceStub },
        { provide: UserContextService, useValue: userContextStub },
        { provide: PerfisDeAcessoService, useValue: perfisStub },
      ],
    }).compileComponents();
  });

  function rotulosDeNavegacao(): string[] {
    const fixture = TestBed.createComponent(PortalShellComponent);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    return Array.from(host.querySelectorAll('nav.portal-nav a, nav.portal-nav span'))
      .map((el) => el.textContent?.trim() ?? '')
      .filter((texto) => texto.length > 0);
  }

  it('esconde "Minhas inscrições" de quem não está autenticado', () => {
    isAuthenticated.set(false);
    const rotulos = rotulosDeNavegacao().join(' | ');

    expect(rotulos).not.toContain('Minhas inscrições');
    expect(rotulos).toContain('Editais');
  });

  it('exibe "Minhas inscrições" para quem está autenticado', () => {
    isAuthenticated.set(true);
    const rotulos = rotulosDeNavegacao().join(' | ');

    expect(rotulos).toContain('Minhas inscrições');
  });

  it('esconde "Minhas inscrições" também no rodapé de quem não está autenticado', () => {
    isAuthenticated.set(false);
    const fixture = TestBed.createComponent(PortalShellComponent);
    fixture.detectChanges();
    const footer = (fixture.nativeElement as HTMLElement).querySelector('.portal-footer');

    expect(footer?.textContent).not.toContain('Minhas inscrições');
  });

  it('exibe "Minhas inscrições" no rodapé para quem está autenticado', () => {
    isAuthenticated.set(true);
    const fixture = TestBed.createComponent(PortalShellComponent);
    fixture.detectChanges();
    const footer = (fixture.nativeElement as HTMLElement).querySelector('.portal-footer');

    expect(footer?.textContent).toContain('Minhas inscrições');
  });

  it.each([
    ['de quem não entrou, em lugar nenhum', false, []],
    ['de quem entrou, no topo e no rodapé', true, ['nav', 'footer']],
  ])('oferece "Meus agendamentos": %s', (_caso, autenticada, lugares) => {
    isAuthenticated.set(autenticada);
    const fixture = TestBed.createComponent(PortalShellComponent);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;

    const ligados = Array.from(tela.querySelectorAll('a[href="/meus-agendamentos"]'));

    expect(ligados.map((link) => link.textContent?.trim())).toEqual(
      lugares.map(() => 'Meus agendamentos'),
    );
    expect(ligados.map((link) => link.closest('nav, footer')?.tagName.toLowerCase())).toEqual(
      lugares,
    );
  });

  it('liga a declaração no rodapé e mantém mapa e privacidade indisponíveis', () => {
    const fixture = TestBed.createComponent(PortalShellComponent);
    fixture.detectChanges();
    const rodape = (fixture.nativeElement as HTMLElement).querySelector('footer');

    const links = Array.from(rodape?.querySelectorAll('a') ?? []);
    const item = links.find((link) => link.textContent?.trim() === 'Acessibilidade');
    const faixa = links.find((link) => link.textContent?.includes('WCAG 2.1 AA'));
    expect(item?.getAttribute('href')).toBe('/acessibilidade');
    expect(faixa?.getAttribute('href')).toBe('/acessibilidade');
    expect(faixa?.getAttribute('aria-label')).toBe(
      'WCAG 2.1 AA · e-MAG 3.1: declaração de acessibilidade',
    );
    expect(faixa?.textContent).not.toContain('Gov.br DS');
    for (const rotulo of ['Mapa do site', 'Política de privacidade']) {
      expect(
        Array.from(rodape?.querySelectorAll('span.is-disabled') ?? []).some(
          (span) => span.textContent?.trim() === rotulo,
        ),
      ).toBe(true);
    }
  });

  it('não apresenta Ajuda na navegação principal', () => {
    expect(rotulosDeNavegacao()).not.toContain('Ajuda');
  });

  it.each([
    ['Centro de Processos Seletivos', 'https://ceps.unifesspa.edu.br'],
    ['Centro de Gestão Acadêmica', 'https://cga.unifesspa.edu.br'],
    [
      'Calendário acadêmico',
      'https://cga.unifesspa.edu.br/documentos/calend%C3%A1rio-acad%C3%AAmico.html',
    ],
  ])('abre %s em uma nova aba', (rotulo, endereco) => {
    const fixture = TestBed.createComponent(PortalShellComponent);
    fixture.detectChanges();
    const links = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('footer a'));
    const link = links.find((elemento) => elemento.textContent?.trim() === rotulo);

    expect(link?.getAttribute('href')).toBe(endereco);
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(link?.getAttribute('aria-label')).toBe(`${rotulo} (abre em nova aba)`);
  });
});

describe('PortalShellComponent — rolagem e impressão', () => {
  const folha = lerFolhaDeEstilo(resolve(__dirname, 'portal-shell.css'));
  const regra = (seletor: string, midia?: string) => declaracoesDaRegra(folha, seletor, midia);

  it('mantém a faixa no fluxo após a área de rolagem em telas estreitas', async () => {
    const media = '(max-width: 479px)';
    const faixa = regra('.portal-faixa-inferior', media);
    expect(faixa.get('display')).toBe('flex');
    expect(faixa.get('flex')).toBe('none');
    expect(faixa.has('position')).toBe(false);
    expect(faixa.get('height')).toContain('var(--faixa-inferior-height');
    expect(regra('.portal-scroll', media).has('padding-bottom')).toBe(false);
    const host = (await montar()).nativeElement as HTMLElement;
    expect(host.querySelector('.portal-area-de-rolagem')?.nextElementSibling).toBe(
      host.querySelector('.portal-faixa-inferior'),
    );
  });
  it('em tela de celular, rola o topo junto com o conteúdo', async () => {
    const media = '(max-width: 767px)';
    expect(regra('.portal-area-de-rolagem', media).get('overflow-y')).toBe('auto');
    expect(regra('.portal-scroll', media).get('overflow-y')).toBe('visible');
    const area = (await montar()).nativeElement.querySelector('.portal-area-de-rolagem');
    expect(
      Array.from((area as HTMLElement).children, (filho) => filho.tagName.toLowerCase()),
    ).toEqual(['ui-institutional-bar', 'header', 'nav', 'div']);
    // Área rolável sem tabindex entraria na ordem do Tab no Firefox.
    expect(area?.getAttribute('tabindex')).toBe('-1');
  });
  it('abaixo de 1024 px, troca a navegação em linha pelo menu do topo', async () => {
    expect(regra('.portal-nav', '(max-width: 1023px)').get('display')).toBe('none');
    const host = (await montar()).nativeElement as HTMLElement;
    expect(host.querySelector('.topbar .topbar__menu-btn')).not.toBeNull();
  });
  it('mantém os controles na faixa identificada e fora da impressão', async () => {
    const fixture = await montar();
    const host = fixture.nativeElement as HTMLElement;
    const faixa = host.querySelector('footer.portal-faixa-inferior.u-no-print');
    expect(faixa?.getAttribute('aria-label')).toBe('Ações de acessibilidade e navegação');
    expect(Array.from(faixa?.children ?? []).map((filho) => filho.tagName.toLowerCase())).toEqual([
      'ui-vlibras-loader',
      'ui-back-to-top',
    ]);
    expect(faixa?.querySelector('[vw-access-button]')?.getAttribute('aria-label')).toBe(
      'Abrir VLibras',
    );
    expect(faixa?.querySelector('.uni-back-to-top')?.getAttribute('aria-label')).toBe(
      'Voltar ao topo do conteúdo',
    );
  });

  it('reserva 80 px à direita somente entre 480 e 1279 px', () => {
    const media = 'screen and (min-width: 480px) and (max-width: 1279px)';
    for (const seletor of ['.portal-main', '.portal-footer__top', '.portal-footer__bottom']) {
      expect(regra(seletor, media).get('padding-right')).toBe('80px');
      expect(regra(seletor, '(max-width: 479px)').has('padding-right')).toBe(false);
      expect(regra(seletor, '(max-width: 479px)').has('padding-inline-end')).toBe(false);
    }
  });
  const janelaBaixa = '(max-height: 500px)';
  const indiceDaMidia = (condicao: string) =>
    folha.nodes.findIndex(
      (no) => no.type === 'atrule' && no.name === 'media' && no.params === condicao,
    );

  it('permite rolagem vertical e ancora o conteúdo', () => {
    expect(regra('.portal-scroll').get('overflow-y')).toBe('auto');
    expect(regra('.portal-scroll').get('position')).toBe('relative');
    const base = folha.nodes.findIndex(
      (no) => no.type === 'rule' && no.selectors.includes('.portal-scroll'),
    );
    expect(base).toBeGreaterThanOrEqual(0);
    expect(indiceDaMidia(janelaBaixa)).toBeGreaterThan(base);
  });

  it('em janela baixa libera a rolagem vertical sem corte horizontal', () => {
    expect(regra('.portal-scroll', janelaBaixa).get('flex')).toBe('1 0 auto');
    for (const seletor of [':host', '.portal-scroll']) {
      expect(regra(seletor, janelaBaixa).get('overflow-y')).toBe('visible');
      expect(['clip', 'hidden']).toContain(regra(seletor, janelaBaixa).get('overflow-x'));
    }
  });

  it('na impressão libera a altura e desfaz as restrições da janela baixa', () => {
    expect(indiceDaMidia('print')).toBeGreaterThan(indiceDaMidia(janelaBaixa));
    for (const seletor of [':host', '.portal-scroll']) {
      expect(regra(seletor, 'print').get('height')).toBe('auto');
      expect(regra(seletor, 'print').get('overflow')).toBe('visible');
    }
    expect(regra(':host', 'print').get('min-height')).toBe('auto');
    expect(regra('.portal-scroll', 'print').get('flex')).toBe('none');
    expect(regra('.portal-main', 'print').get('padding')).toBe('0');
  });

  it('cabeçalho, navegação, rodapé e controles flutuantes não vão para o papel', async () => {
    await TestBed.configureTestingModule({
      imports: [PortalShellComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceStub },
        { provide: UserContextService, useValue: userContextStub },
        { provide: PerfisDeAcessoService, useValue: perfisStub },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(PortalShellComponent);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    for (const seletor of [
      'ui-skip-link',
      'ui-institutional-bar',
      'header.portal-topbar',
      'nav.portal-nav',
      'footer.portal-footer',
      'ui-back-to-top',
      'ui-vlibras-loader',
    ]) {
      expect(host.querySelector(seletor)?.classList.contains('u-no-print'), seletor).toBe(true);
    }
    expect(host.querySelector('main')?.closest('.u-no-print')).toBeNull();
  });

  it('mostra a marca institucional da Unifesspa no cabeçalho, no lugar do monograma', async () => {
    const fixture = await montar();
    const cabecalho = (fixture.nativeElement as HTMLElement).querySelector('header.portal-topbar');
    expect(cabecalho?.querySelector('ui-marca-institucional.topbar__marca')).not.toBeNull();
    expect(cabecalho?.textContent).not.toContain('U+');
  });

  it('rotula a marca da Unifesspa para o VLibras sinalizar pelo alt da imagem', async () => {
    const fixture = await montar();
    const imagens = (fixture.nativeElement as HTMLElement).querySelectorAll(
      'header.portal-topbar a.topbar__link-marca img',
    );
    expect(imagens.length).toBeGreaterThan(0);
    for (const img of Array.from(imagens)) {
      expect(img.getAttribute('alt')).toContain('Unifesspa');
    }
  });
});

/**
 * Quem rola muda com a tela: o `.portal-scroll` em tela larga, a área do shell em tela de celular e
 * o `<html>` em tela baixa. O `ui-back-to-top` observa quem estiver rolando.
 */
describe('PortalShellComponent — contêiner de rolagem do "Voltar ao topo"', () => {
  const matchMediaOriginal = window.matchMedia;
  let ouvintes: ((e: MediaQueryListEvent) => void)[] = [];
  let removidos: ((e: MediaQueryListEvent) => void)[] = [];

  const JANELA_BAIXA = '(max-height: 500px)';
  const CELULAR = '(max-width: 767px)';

  function stubMatchMedia(...atendidas: string[]): void {
    ouvintes = [];
    removidos = [];
    window.matchMedia = ((consulta: string) => ({
      matches: atendidas.includes(consulta),
      media: consulta,
      addEventListener: (_: string, ouvinte: (e: MediaQueryListEvent) => void) =>
        ouvintes.push(ouvinte),
      removeEventListener: (_: string, ouvinte: (e: MediaQueryListEvent) => void) =>
        removidos.push(ouvinte),
    })) as unknown as typeof window.matchMedia;
  }

  function mudarTelaBaixa(matches: boolean): void {
    ouvintes[0]({ matches } as MediaQueryListEvent);
  }

  function containerObservado(fixture: ComponentFixture<PortalShellComponent>): HTMLElement {
    const voltarAoTopo = fixture.debugElement.query(By.directive(BackToTopComponent));
    return (voltarAoTopo.componentInstance as BackToTopComponent).defaultContainer() as HTMLElement;
  }

  afterEach(() => {
    document.documentElement.scrollTop = 0;
    window.matchMedia = matchMediaOriginal;
  });

  it.each([
    ['o <html> em tela baixa', [JANELA_BAIXA], 'html'],
    ['o <html> em tela baixa e estreita', [JANELA_BAIXA, CELULAR], 'html'],
    ['a área do shell em tela de celular', [CELULAR], '.portal-area-de-rolagem'],
    ['o .portal-scroll em tela larga e alta', [], '.portal-scroll'],
  ])('observa %s', async (_caso, atendidas, seletor) => {
    stubMatchMedia(...atendidas);

    expect(containerObservado(await montar()).matches(seletor)).toBe(true);
  });

  it('troca o contêiner observado quando a altura da janela cruza o limiar', async () => {
    stubMatchMedia();
    const fixture = await montar();

    mudarTelaBaixa(true);
    fixture.detectChanges();
    expect(containerObservado(fixture)).toBe(document.documentElement);

    mudarTelaBaixa(false);
    fixture.detectChanges();
    expect(containerObservado(fixture).classList.contains('portal-scroll')).toBe(true);
  });

  it('remove os ouvintes das media queries ao destruir o shell', async () => {
    stubMatchMedia();
    const fixture = await montar();

    fixture.destroy();

    expect(ouvintes).toHaveLength(2);
    expect(removidos).toEqual(ouvintes);
  });
});
