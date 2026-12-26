import { Component } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { MenuPrincipalComponent } from './menu-principal';
import type { ItemDaNavegacao } from './navegacao-do-portal';

@Component({ template: '' })
class TelaVazia {}

const ITENS: readonly ItemDaNavegacao[] = [
  { label: 'Editais', icon: 'pi-calendar', routerLink: '/processos' },
  { label: 'Modelos de documentos', icon: 'pi-file', routerLink: '/modelos-de-documentos' },
  { label: 'Sem destino', icon: 'pi-ban' },
];

describe('MenuPrincipalComponent', () => {
  let fixture: ComponentFixture<MenuPrincipalComponent>;
  let tela: HTMLElement;

  async function assentar(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  const elemento = <T extends Element>(seletor: string): T => {
    const achado = tela.querySelector<T>(seletor);
    if (!achado) throw new Error(`Sem elemento para ${seletor}`);
    return achado;
  };
  const botao = () => elemento<HTMLButtonElement>('.topbar__menu-btn');
  const gaveta = () => elemento<HTMLDialogElement>('dialog');
  const links = () => Array.from(tela.querySelectorAll('a'));

  async function abrir(): Promise<void> {
    botao().focus();
    botao().click();
    await assentar();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'processos', component: TelaVazia },
          { path: 'modelos-de-documentos', component: TelaVazia },
        ]),
      ],
    });
    fixture = TestBed.createComponent(MenuPrincipalComponent);
    fixture.componentRef.setInput('itens', ITENS);
    tela = fixture.nativeElement as HTMLElement;
    document.body.appendChild(tela);
    await assentar();
  });

  afterEach(() => tela.remove());

  it('começa recolhido, com o botão nomeado e ligado à gaveta, e nenhum link na página', () => {
    expect(botao().getAttribute('aria-label')).toBe('Abrir menu');
    expect(botao().getAttribute('aria-expanded')).toBe('false');
    expect(botao().getAttribute('aria-controls')).toBe(gaveta().id);
    expect(gaveta().open).toBe(false);
    expect(links()).toEqual([]);
  });

  it('abre a navegação principal com os destinos em lista e o item atual marcado', async () => {
    await TestBed.inject(Router).navigateByUrl('/modelos-de-documentos');
    await abrir();

    const navegacao = elemento('nav[aria-label="Navegação principal"]');
    expect(gaveta().open).toBe(true);
    expect(botao().getAttribute('aria-expanded')).toBe('true');
    expect(navegacao.querySelectorAll('li')).toHaveLength(3);
    expect(links().map((link) => link.textContent?.trim())).toEqual([
      'Editais',
      'Modelos de documentos',
    ]);
    expect(navegacao.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe(
      'Modelos de documentos',
    );
    expect(navegacao.querySelector('[aria-disabled="true"]')?.textContent?.trim()).toBe(
      'Sem destino',
    );
  });

  it.each([
    ['ao escolher um destino', () => links()[0].click()],
    ['pelo Esc', () => gaveta().dispatchEvent(new Event('cancel', { cancelable: true }))],
    ['pelo botão de fechar', () => elemento<HTMLButtonElement>('dialog button').click()],
  ])('fecha %s e devolve o foco ao botão do menu', async (_caso, fechar) => {
    await abrir();

    fechar();
    await assentar();

    expect(gaveta().open).toBe(false);
    expect(botao().getAttribute('aria-expanded')).toBe('false');
    expect(links()).toEqual([]);
    await vi.waitFor(() => expect(document.activeElement).toBe(botao()));
  });

  it('devolve o foco ao botão, e não ao campo que o tinha na abertura', async () => {
    const campo = document.body.appendChild(document.createElement('input'));
    campo.focus();
    // No Safari o clique não dá o foco ao botão.
    botao().click();
    await assentar();

    elemento<HTMLButtonElement>('dialog button').click();
    await assentar();

    await vi.waitFor(() => expect(document.activeElement).toBe(botao()));
    campo.remove();
  });

  it('leva o foco ao conteúdo se o botão já não o recebe ao fechar, como em tela alargada', async () => {
    const conteudo = document.createElement('main');
    conteudo.id = 'portal-main';
    conteudo.tabIndex = -1;
    conteudo.scrollIntoView = vi.fn();
    document.body.appendChild(conteudo);
    await abrir();
    // Escondido pelo CSS, o botão ignora o pedido de foco.
    vi.spyOn(botao(), 'focus').mockImplementation(() => undefined);

    elemento<HTMLButtonElement>('dialog button').click();
    await assentar();

    await vi.waitFor(() => expect(document.activeElement).toBe(conteudo));
    expect(conteudo.scrollIntoView).toHaveBeenCalled();
    conteudo.remove();
  });
});
