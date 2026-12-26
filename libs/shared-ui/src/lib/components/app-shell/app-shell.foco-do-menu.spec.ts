import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppShellComponent } from './app-shell';

describe('AppShellComponent: foco depois de fechar o menu', () => {
  let fixture: ComponentFixture<AppShellComponent>;
  let botao: HTMLButtonElement;
  let conteudo: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'cursos', children: [] }])],
    });
    fixture = TestBed.createComponent(AppShellComponent);
    fixture.componentRef.setInput('appName', 'Uni+');
    const host = fixture.nativeElement as HTMLElement;
    document.body.appendChild(host);
    fixture.detectChanges();
    botao = host.querySelector('.sidebar-toggle--compacto') as HTMLButtonElement;
    conteudo = host.querySelector('main') as HTMLElement;
    conteudo.scrollIntoView = vi.fn();
  });

  afterEach(() => fixture.nativeElement.remove());

  /** Abre o menu por clique, que no Safari não dá o foco ao botão, e põe o foco dentro dele. */
  function abrirOMenu(): HTMLElement {
    botao.click();
    fixture.detectChanges();
    const gaveta = fixture.nativeElement.querySelector('dialog.uni-drawer') as HTMLElement;
    (gaveta.querySelector('button') as HTMLButtonElement).focus();
    return gaveta;
  }

  async function fechar(gaveta: HTMLElement): Promise<void> {
    gaveta.dispatchEvent(new Event('cancel', { cancelable: true }));
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('devolve o foco ao botão do menu, mesmo sem o clique o ter focado', async () => {
    await fechar(abrirOMenu());

    expect(document.activeElement).toBe(botao);
  });

  it('devolve o foco ao botão, e não ao campo que o tinha na abertura', async () => {
    const campo = document.body.appendChild(document.createElement('input'));
    campo.focus();

    await fechar(abrirOMenu());

    expect(document.activeElement).toBe(botao);
    campo.remove();
  });

  it('ao escolher um destino, devolve o foco ao botão', async () => {
    fixture.componentRef.setInput('navGroups', [
      { label: 'Cadastros', items: [{ label: 'Cursos', routerLink: '/cursos' }] },
    ]);
    fixture.detectChanges();
    const gaveta = abrirOMenu();

    (gaveta.querySelector('a') as HTMLAnchorElement).click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(document.activeElement).toBe(botao);
  });

  it('leva o foco ao conteúdo se o botão já não o recebe, como em tela alargada', async () => {
    const gaveta = abrirOMenu();
    // Escondido pelo CSS, o botão ignora o pedido de foco.
    vi.spyOn(botao, 'focus').mockImplementation(() => undefined);

    await fechar(gaveta);

    expect(document.activeElement).toBe(conteudo);
  });
});
