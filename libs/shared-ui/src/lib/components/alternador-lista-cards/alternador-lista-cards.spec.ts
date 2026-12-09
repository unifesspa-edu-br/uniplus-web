import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AlternadorListaCardsComponent } from './alternador-lista-cards';

const chave = 'preferencia-de-teste';
let aoMudar: (evento: Pick<MediaQueryListEvent, 'matches'>) => void;
let titulo: HTMLHeadingElement;

function montar(estreita = false) {
  const matchMedia = vi.fn(() => ({
    matches: estreita,
    addEventListener: vi.fn(
      (_tipo: string, ouvinte: (evento: Pick<MediaQueryListEvent, 'matches'>) => void) => {
        aoMudar = ouvinte;
      },
    ),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal('matchMedia', matchMedia);
  const fixture = TestBed.createComponent(AlternadorListaCardsComponent);
  fixture.componentRef.setInput('chaveDeArmazenamento', chave);
  fixture.detectChanges();
  return fixture;
}

describe('AlternadorListaCardsComponent', () => {
  beforeEach(() => {
    localStorage.clear();
    titulo = document.createElement('h1');
    titulo.tabIndex = -1;
    document.body.append(titulo);
    TestBed.configureTestingModule({ imports: [AlternadorListaCardsComponent] });
  });
  afterEach(() => {
    titulo.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('começa em Lista', () => {
    const fixture = montar();
    expect(fixture.componentInstance.modo()).toBe('lista');
    expect(fixture.nativeElement.querySelector('[aria-pressed="true"]').textContent).toContain(
      'Lista',
    );
  });

  it('lembra Cards na montagem seguinte', () => {
    const fixture = montar();
    const botoes = fixture.nativeElement.querySelectorAll(
      'button',
    ) as NodeListOf<HTMLButtonElement>;
    botoes[1].click();
    fixture.detectChanges();
    expect(localStorage.getItem(chave)).toBe('cards');
    fixture.destroy();
    expect(montar().componentInstance.modo()).toBe('cards');
  });

  it('usa Lista e esconde o controle em tela estreita', () => {
    localStorage.setItem(chave, 'cards');
    const fixture = montar(true);
    expect(fixture.componentInstance.modo()).toBe('lista');
    expect(fixture.nativeElement.querySelector('ui-segmented')).toBeNull();
    expect(localStorage.getItem(chave)).toBe('cards');
  });

  it('ao estreitar com o foco no controle, leva o foco ao título', async () => {
    const fixture = montar();
    document.body.append(fixture.nativeElement);
    (fixture.nativeElement.querySelectorAll('button')[1] as HTMLButtonElement).focus();
    aoMudar({ matches: true });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(document.activeElement).toBe(titulo);
    expect(fixture.nativeElement.querySelector('ui-segmented')).toBeNull();
    fixture.nativeElement.remove();
  });

  it('ao estreitar com o foco fora do controle, não move o foco', async () => {
    const fixture = montar();
    document.body.append(fixture.nativeElement);
    const outro = document.createElement('button');
    document.body.append(outro);
    outro.focus();
    aoMudar({ matches: true });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(document.activeElement).toBe(outro);
    outro.remove();
    fixture.nativeElement.remove();
  });

  it('funciona quando o armazenamento está indisponível', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error();
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error();
    });
    const fixture = montar();
    expect(fixture.componentInstance.modo()).toBe('lista');
    (fixture.nativeElement.querySelectorAll('button')[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.modo()).toBe('cards');
  });
});
