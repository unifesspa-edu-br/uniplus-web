import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PagerComponent } from './pager';
import { TEXTO_DA_ACAO_EM_ANDAMENTO } from './texto-da-acao-em-andamento';

const PRIMEIRA_PAGINA = 'Você já está na primeira página.';
const ULTIMA_PAGINA = 'Você já está na última página.';

describe('PagerComponent (motivo da indisponibilidade)', () => {
  let fixture: ComponentFixture<PagerComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [PagerComponent] });
    fixture = TestBed.createComponent(PagerComponent);
    document.body.appendChild(fixture.nativeElement);
  });

  afterEach(() => {
    fixture.nativeElement.remove();
    document.getElementById('frase-da-tela')?.remove();
  });

  function entrada(nome: string, valor: unknown): void {
    fixture.componentRef.setInput(nome, valor);
    fixture.detectChanges();
  }

  function controle(papel: 'prev' | 'next' | 'page-size'): HTMLElement {
    return fixture.debugElement.query(By.css(`[data-pager="${papel}"]`)).nativeElement;
  }

  function motivoDe(papel: 'prev' | 'next' | 'page-size'): string | null {
    const id = controle(papel).getAttribute('aria-describedby');
    if (id === null) return null;
    return document.getElementById(id)?.textContent?.trim() ?? 'REFERÊNCIA SEM NÓ';
  }

  it('Anterior indisponível na primeira página diz que já é a primeira', () => {
    entrada('hasNext', true);
    expect(motivoDe('prev')).toBe(PRIMEIRA_PAGINA);
  });

  it('Próximo indisponível na última página diz que já é a última', () => {
    entrada('hasPrevious', true);
    expect(motivoDe('next')).toBe(ULTIMA_PAGINA);
  });

  it('botão disponível não aponta para motivo', () => {
    entrada('hasPrevious', true);
    entrada('hasNext', true);
    expect(controle('prev').getAttribute('aria-describedby')).toBeNull();
    expect(controle('next').getAttribute('aria-describedby')).toBeNull();
  });

  it('a frase de borda desaparece quando a página passa a existir', () => {
    entrada('hasNext', true);
    entrada('hasPrevious', true);
    expect(fixture.nativeElement.textContent).not.toContain(PRIMEIRA_PAGINA);
  });

  it('durante a operação, os três controles dizem a frase do próprio paginador', () => {
    entrada('pageSizeOptions', [10, 25]);
    entrada('hasPrevious', true);
    entrada('hasNext', true);
    entrada('isDisabled', true);
    expect(motivoDe('prev')).toBe(TEXTO_DA_ACAO_EM_ANDAMENTO);
    expect(motivoDe('next')).toBe(TEXTO_DA_ACAO_EM_ANDAMENTO);
    expect(motivoDe('page-size')).toBe(TEXTO_DA_ACAO_EM_ANDAMENTO);
  });

  it('a operação em andamento vence o motivo de borda', () => {
    entrada('isDisabled', true);
    expect(motivoDe('prev')).toBe(TEXTO_DA_ACAO_EM_ANDAMENTO);
    expect(motivoDe('next')).toBe(TEXTO_DA_ACAO_EM_ANDAMENTO);
    expect(fixture.nativeElement.textContent).not.toContain(PRIMEIRA_PAGINA);
  });

  it('seletor de itens por página disponível não aponta para motivo', () => {
    entrada('pageSizeOptions', [10, 25]);
    expect(controle('page-size').getAttribute('aria-describedby')).toBeNull();
  });

  function frasePublicadaPelaTela(): HTMLElement {
    const frase = document.createElement('p');
    frase.id = 'frase-da-tela';
    frase.textContent = 'Carregando os processos.';
    document.body.appendChild(frase);
    return frase;
  }

  it('com descritoPor, os controles apontam para a frase da tela e o pager não cria a própria', () => {
    const frase = frasePublicadaPelaTela();
    entrada('pageSizeOptions', [10, 25]);
    entrada('descritoPor', frase.id);
    entrada('isDisabled', true);
    expect(['prev', 'next', 'page-size'].map((c) => motivoDe(c as 'prev'))).toEqual(
      Array(3).fill('Carregando os processos.'),
    );
    expect(fixture.nativeElement.textContent).not.toContain(TEXTO_DA_ACAO_EM_ANDAMENTO);
    frase.remove();
  });

  it('descritoPor não vale enquanto nada está em andamento', () => {
    entrada('descritoPor', 'frase-da-tela');
    expect(motivoDe('prev')).toBe(PRIMEIRA_PAGINA);
  });

  function regiao(): HTMLElement {
    return fixture.nativeElement.querySelector('[id$="-acao-em-andamento"]');
  }

  it('sem operação mantém uma região vazia e escondida sem referências dos controles', () => {
    entrada('pageSizeOptions', [10, 25]);
    const no = regiao();
    expect(no).toBeTruthy();
    expect(
      fixture.nativeElement.querySelectorAll('.pager [aria-live="polite"]:not(.pager__status)'),
    ).toHaveLength(1);
    expect(no.getAttribute('aria-live')).toBe('polite');
    expect(no.getAttribute('aria-atomic')).toBe('true');
    expect(no.textContent?.trim()).toBe('');
    expect(no.classList.contains('sr-only')).toBe(true);
    for (const papel of ['prev', 'next', 'page-size'] as const)
      expect(controle(papel).getAttribute('aria-describedby')).not.toBe(no.id);
  });

  it('durante operação mostra o mesmo nó e descreve os três controles', () => {
    entrada('pageSizeOptions', [10, 25]);
    const no = regiao();
    entrada('isDisabled', true);
    expect(regiao()).toBe(no);
    expect(no.textContent?.trim()).toBe(TEXTO_DA_ACAO_EM_ANDAMENTO);
    expect(
      ['alert', 'alert--info', 'pager__operacao'].every((classe) => no.classList.contains(classe)),
    ).toBe(true);
    expect(no.classList.contains('sr-only')).toBe(false);
    for (const papel of ['prev', 'next', 'page-size'] as const)
      expect(controle(papel).getAttribute('aria-describedby')).toBe(no.id);
  });

  it('ao terminar esvazia o mesmo nó e restaura os motivos de borda', () => {
    entrada('isDisabled', true);
    const no = regiao();
    entrada('isDisabled', false);
    expect(regiao()).toBe(no);
    expect(no.textContent?.trim()).toBe('');
    expect(no.classList.contains('sr-only')).toBe(true);
    expect(motivoDe('prev')).toBe(PRIMEIRA_PAGINA);
    expect(motivoDe('next')).toBe(ULTIMA_PAGINA);
  });

  it('com motivo externo mantém a região própria vazia e escondida', () => {
    const frase = frasePublicadaPelaTela();
    entrada('pageSizeOptions', [10, 25]);
    entrada('descritoPor', frase.id);
    entrada('isDisabled', true);
    expect(regiao().textContent?.trim()).toBe('');
    expect(regiao().classList.contains('sr-only')).toBe(true);
    for (const papel of ['prev', 'next', 'page-size'] as const)
      expect(motivoDe(papel)).toBe('Carregando os processos.');
    expect(document.body.textContent).not.toContain(TEXTO_DA_ACAO_EM_ANDAMENTO);
    frase.remove();
  });

  it('alterna entre a frase do próprio paginador e a externa sem referências vazias ou frases duplicadas', () => {
    const frase = frasePublicadaPelaTela();
    entrada('pageSizeOptions', [10, 25]);
    entrada('isDisabled', true);
    const no = regiao();
    entrada('descritoPor', frase.id);
    expect(regiao()).toBe(no);
    expect(no.textContent?.trim()).toBe('');
    for (const papel of ['prev', 'next', 'page-size'] as const)
      expect(motivoDe(papel)).toBe('Carregando os processos.');
    entrada('descritoPor', null);
    expect(regiao()).toBe(no);
    expect(no.textContent?.trim()).toBe(TEXTO_DA_ACAO_EM_ANDAMENTO);
    expect(
      fixture.nativeElement.querySelectorAll('.pager [aria-live="polite"]:not(.pager__status)'),
    ).toHaveLength(1);
    for (const papel of ['prev', 'next', 'page-size'] as const)
      expect(motivoDe(papel)).toBe(TEXTO_DA_ACAO_EM_ANDAMENTO);
  });

  it('dois pagers ociosos mantêm regiões próprias com ids distintos', () => {
    const outro = TestBed.createComponent(PagerComponent);
    fixture.detectChanges();
    outro.detectChanges();
    const primeira = regiao();
    const segunda = outro.nativeElement.querySelector('[id$="-acao-em-andamento"]') as HTMLElement;
    expect(primeira).toBeTruthy();
    expect(segunda).toBeTruthy();
    expect(primeira.id).not.toBe(segunda.id);
    outro.destroy();
  });

  it('dois pagers na mesma página não repetem id', () => {
    const outro = TestBed.createComponent(PagerComponent);
    document.body.append(fixture.nativeElement, outro.nativeElement);
    outro.componentRef.setInput('isDisabled', true);
    outro.detectChanges();
    entrada('isDisabled', true);

    const ids = [...document.querySelectorAll('[id]')].map((no) => no.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.some((id) => id === controle('prev').getAttribute('aria-describedby'))).toBe(true);
    outro.nativeElement.remove();
  });
});
