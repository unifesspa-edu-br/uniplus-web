import { TestBed } from '@angular/core/testing';
import { SkipLinkComponent } from './skip-link';

describe('SkipLinkComponent', () => {
  let alvo: HTMLElement;

  beforeEach(() => {
    alvo = document.createElement('main');
    alvo.id = 'conteudo-de-teste';
    alvo.tabIndex = -1;
    alvo.scrollIntoView = vi.fn();
    document.body.appendChild(alvo);
  });

  afterEach(() => alvo.remove());

  function acionar(targetId: string): MouseEvent {
    const fixture = TestBed.createComponent(SkipLinkComponent);
    fixture.componentRef.setInput('targetId', targetId);
    fixture.detectChanges();
    const link = (fixture.nativeElement as HTMLElement).querySelector('a.skip-link');
    const clique = new MouseEvent('click', { bubbles: true, cancelable: true });
    link?.dispatchEvent(clique);
    return clique;
  }

  it('leva a tela e o foco ao alvo sem seguir o endereço', () => {
    const clique = acionar(alvo.id);

    expect(clique.defaultPrevented).toBe(true);
    expect(alvo.scrollIntoView).toHaveBeenCalled();
    expect(document.activeElement).toBe(alvo);
  });

  it('volta ao começo do conteúdo quando é o próprio alvo que rola', () => {
    Object.defineProperty(alvo, 'scrollTop', { value: 300, writable: true });

    acionar(alvo.id);

    expect(alvo.scrollTop).toBe(0);
  });

  it('sem o alvo na página, continua sem seguir o endereço', () => {
    const clique = acionar('nao-existe');

    expect(clique.defaultPrevented).toBe(true);
    expect(document.activeElement).not.toBe(alvo);
  });
});
