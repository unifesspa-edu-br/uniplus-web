import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it } from 'vitest';

import { DialogComponent } from './dialog';

describe('DialogComponent', () => {
  let fixture: ComponentFixture<DialogComponent>;
  let componente: DialogComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [DialogComponent] });
    fixture = TestBed.createComponent(DialogComponent);
    componente = fixture.componentInstance;
  });

  const elementoDialogo = () =>
    fixture.debugElement.query(By.css('dialog')).nativeElement as HTMLDialogElement;
  const botaoFechar = () =>
    fixture.debugElement.query(By.css('[aria-label="Fechar"]')).nativeElement as HTMLButtonElement;

  /** Um evento `cancel` cancelável, como o que o Esc dispara no `<dialog>`. */
  function esc(): Event {
    const evento = new Event('cancel', { cancelable: true });
    elementoDialogo().dispatchEvent(evento);
    return evento;
  }

  function simularCloseComEventoAtrasado(): void {
    elementoDialogo().close = () => elementoDialogo().removeAttribute('open');
  }

  function abrir(): void {
    componente.visible.set(true);
    fixture.detectChanges();
  }

  function fecharPorEsc(): void {
    esc();
    fixture.detectChanges();
  }

  it('conclui imediatamente e preserva a reabertura diante do evento atrasado', () => {
    abrir();
    simularCloseComEventoAtrasado();
    let fechamentos = 0;
    componente.closed.subscribe(() => fechamentos++);
    fecharPorEsc();
    expect(fechamentos).toBe(1);
    abrir();
    elementoDialogo().dispatchEvent(new Event('close'));
    expect(componente.visible()).toBe(true);
    expect(elementoDialogo().open).toBe(true);
    expect(fechamentos).toBe(1);
  });

  it('ignora dois eventos pendentes após dois fechamentos', () => {
    abrir();
    simularCloseComEventoAtrasado();
    let fechamentos = 0;
    componente.closed.subscribe(() => fechamentos++);
    fecharPorEsc();
    abrir();
    fecharPorEsc();
    abrir();
    elementoDialogo().dispatchEvent(new Event('close'));
    elementoDialogo().dispatchEvent(new Event('close'));
    expect(componente.visible()).toBe(true);
    expect(elementoDialogo().open).toBe(true);
    expect(fechamentos).toBe(2);
  });

  it('conclui uma vez quando close dispara o evento imediatamente', () => {
    abrir();
    let fechamentos = 0;
    componente.closed.subscribe(() => fechamentos++);
    elementoDialogo().close = () => {
      elementoDialogo().removeAttribute('open');
      elementoDialogo().dispatchEvent(new Event('close'));
    };
    fecharPorEsc();
    expect(fechamentos).toBe(1);
  });

  it('conclui fechamento iniciado pelo navegador', () => {
    abrir();
    let fechamentos = 0;
    componente.closed.subscribe(() => fechamentos++);
    elementoDialogo().removeAttribute('open');
    elementoDialogo().dispatchEvent(new Event('close'));
    expect(componente.visible()).toBe(false);
    expect(fechamentos).toBe(1);
  });

  it('fecha por Esc e pelo botão quando não há operação em curso', () => {
    componente.visible.set(true);
    fixture.detectChanges();

    esc();
    expect(componente.visible()).toBe(false);

    componente.visible.set(true);
    fixture.detectChanges();
    botaoFechar().click();
    expect(componente.visible()).toBe(false);
  });

  function conferirClassesDaOperacao(regiao: Element | null): void {
    expect(regiao?.classList.contains('uni-dialog__operacao')).toBe(true);
    expect(regiao?.classList.contains('alert')).toBe(true);
    expect(regiao?.classList.contains('sr-only')).toBe(false);
  }

  it('mantém o botão acessível e descreve a operação', () => {
    fixture.componentRef.setInput('operacaoEmCurso', 'Aguarde.');
    abrir();
    const regiao = elementoDialogo().querySelector('[aria-live="polite"]');
    expect(botaoFechar().disabled).toBe(false);
    expect(botaoFechar().tabIndex).toBeGreaterThanOrEqual(0);
    expect(botaoFechar().getAttribute('aria-disabled')).toBe('true');
    expect(botaoFechar().getAttribute('aria-describedby')).toBe(regiao?.id);
    expect(regiao?.textContent).toBe('Aguarde.');
    conferirClassesDaOperacao(regiao);
    expect(elementoDialogo().querySelectorAll('[aria-live]')).toHaveLength(1);
    expect(regiao?.getAttribute('aria-atomic')).toBe('true');
    expect(regiao?.hasAttribute('role')).toBe(false);
    expect(elementoDialogo().querySelector('[role="status"]')).toBeNull();
  });

  it('recusa clique no botão durante a operação', () => {
    fixture.componentRef.setInput('operacaoEmCurso', 'Aguarde.');
    abrir();
    botaoFechar().click();
    expect(componente.visible()).toBe(true);
  });

  it('recusa Esc e impede fechamento nativo durante a operação', () => {
    fixture.componentRef.setInput('operacaoEmCurso', 'Aguarde.');
    abrir();
    expect(esc().defaultPrevented).toBe(true);
    expect(componente.visible()).toBe(true);
    expect(elementoDialogo().getAttribute('closedby')).toBe('none');
    fixture.componentRef.setInput('operacaoEmCurso', null);
    fixture.detectChanges();
    expect(elementoDialogo().hasAttribute('closedby')).toBe(false);
  });

  it('mantém a região e atualiza a frase da operação', () => {
    abrir();
    const regiao = elementoDialogo().querySelector('[aria-live="polite"]');
    expect(regiao).not.toBeNull();
    expect(regiao?.classList.contains('sr-only')).toBe(true);
    fixture.componentRef.setInput('operacaoEmCurso', 'Aguarde.');
    fixture.detectChanges();
    expect(elementoDialogo().querySelector('[aria-live="polite"]')).toBe(regiao);
    expect(regiao?.textContent).toBe('Aguarde.');
    conferirClassesDaOperacao(regiao);
    fixture.componentRef.setInput('operacaoEmCurso', null);
    fixture.detectChanges();
    expect(elementoDialogo().querySelector('[aria-live="polite"]')).toBe(regiao);
    expect(regiao?.classList.contains('sr-only')).toBe(true);
    expect(regiao?.classList.contains('uni-dialog__operacao')).toBe(false);
    expect(regiao?.textContent).toBe('');
  });

  it('mantém a frase na mesma região sem rodapé', () => {
    fixture.componentRef.setInput('hasFooter', false);
    abrir();
    const regiao = elementoDialogo().querySelector('[aria-live="polite"]');
    expect(regiao).not.toBeNull();
    fixture.componentRef.setInput('operacaoEmCurso', 'Aguarde.');
    fixture.detectChanges();
    expect(elementoDialogo().querySelector('[aria-live="polite"]')).toBe(regiao);
    expect(regiao?.textContent).toBe('Aguarde.');
    conferirClassesDaOperacao(regiao);
  });

  it('restaura o fechamento após a operação', () => {
    fixture.componentRef.setInput('operacaoEmCurso', 'Aguarde.');
    abrir();
    fixture.componentRef.setInput('operacaoEmCurso', null);
    fixture.detectChanges();
    expect(botaoFechar().hasAttribute('aria-disabled')).toBe(false);
    expect(botaoFechar().hasAttribute('aria-describedby')).toBe(false);
    botaoFechar().click();
    expect(componente.visible()).toBe(false);
  });

  it('permite saída apenas pelo rodapé ou pelo controle de visibilidade', () => {
    fixture.componentRef.setInput('saidaSoPeloRodape', true);
    abrir();
    expect(elementoDialogo().querySelector('[aria-label="Fechar"]')).toBeNull();
    expect(esc().defaultPrevented).toBe(true);
    expect(elementoDialogo().getAttribute('closedby')).toBe('none');
    componente.visible.set(false);
    fixture.detectChanges();
    expect(elementoDialogo().open).toBe(false);
  });

  it('focaliza o botão ao abrir durante a operação', async () => {
    fixture.componentRef.setInput('operacaoEmCurso', 'Aguarde.');
    abrir();
    await Promise.resolve();
    expect(document.activeElement).toBe(botaoFechar());
  });

  it('associa o texto de descrição por aria-describedby', () => {
    fixture.detectChanges();
    expect(elementoDialogo().getAttribute('aria-describedby')).toBeNull();

    fixture.componentRef.setInput('describedBy', 'texto-explicativo');
    fixture.detectChanges();
    expect(elementoDialogo().getAttribute('aria-describedby')).toBe('texto-explicativo');
  });

  /** Quem abriu continua no controle: fechar pelo `visible` sempre funciona. */
  it('fecha pelo visible mesmo durante a operação', () => {
    fixture.componentRef.setInput('operacaoEmCurso', 'Aguarde.');
    componente.visible.set(true);
    fixture.detectChanges();

    componente.visible.set(false);
    fixture.detectChanges();

    expect(elementoDialogo().open).toBe(false);
  });

  it('devolve o foco a quem o abriu ao fechar', () => {
    const disparador = document.createElement('button');
    document.body.appendChild(disparador);
    disparador.focus();

    componente.visible.set(true);
    fixture.detectChanges();
    // O foco vai para dentro do diálogo ao abrir; aqui isso é explícito porque
    // o ambiente de teste não executa o comportamento nativo do `<dialog>`.
    botaoFechar().focus();

    componente.visible.set(false);
    fixture.detectChanges();

    expect(document.activeElement).toBe(disparador);
    disparador.remove();
  });

  /**
   * Quando a tela por trás muda durante a interação, o ponto de partida deixa
   * de descrever o que está em tela — e devolver o foco a ele levaria a um
   * lugar que já não é o assunto.
   */
  it('não devolve o foco quando restoreFocus está desligado', () => {
    const disparador = document.createElement('button');
    document.body.appendChild(disparador);
    disparador.focus();

    componente.visible.set(true);
    fixture.detectChanges();
    botaoFechar().focus();

    fixture.componentRef.setInput('restoreFocus', false);
    componente.visible.set(false);
    fixture.detectChanges();

    expect(document.activeElement).not.toBe(disparador);
    disparador.remove();
  });

  it('aplica a variante larga só quando size é "largo"', () => {
    fixture.detectChanges();
    expect(elementoDialogo().classList.contains('uni-dialog--largo')).toBe(false);

    fixture.componentRef.setInput('size', 'largo');
    fixture.detectChanges();
    expect(elementoDialogo().classList.contains('uni-dialog--largo')).toBe(true);
  });
  it('torna o corpo com rolagem uma região nomeada ao abrir', async () => {
    fixture.detectChanges();
    const corpo = fixture.nativeElement.querySelector('.uni-dialog__body') as HTMLElement;
    Object.defineProperty(corpo, 'clientHeight', { configurable: true, value: 100 });
    Object.defineProperty(corpo, 'scrollHeight', { configurable: true, value: 200 });
    componente.visible.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    window.dispatchEvent(new Event('resize'));
    fixture.detectChanges();
    expect(corpo.getAttribute('tabindex')).toBe('0');
    expect(corpo.getAttribute('role')).toBe('region');
    expect(corpo.getAttribute('aria-labelledby')).toBe(
      elementoDialogo().getAttribute('aria-labelledby'),
    );
  });

  it('não adiciona parada de tabulação quando o corpo cabe', async () => {
    componente.visible.set(true);
    fixture.detectChanges();
    const corpo = fixture.nativeElement.querySelector('.uni-dialog__body') as HTMLElement;
    await fixture.whenStable();
    window.dispatchEvent(new Event('resize'));
    fixture.detectChanges();
    expect(corpo.hasAttribute('tabindex')).toBe(false);
    expect(corpo.hasAttribute('role')).toBe(false);
  });

  it('atualiza a região quando o conteúdo cresce com o diálogo aberto', async () => {
    componente.visible.set(true);
    fixture.detectChanges();
    const corpo = fixture.nativeElement.querySelector('.uni-dialog__body') as HTMLElement;
    await fixture.whenStable();
    Object.defineProperty(corpo, 'clientHeight', { configurable: true, value: 100 });
    Object.defineProperty(corpo, 'scrollHeight', { configurable: true, value: 200 });
    corpo.appendChild(document.createElement('p'));
    await new Promise<void>((resolver) => setTimeout(resolver, 0));
    fixture.detectChanges();
    expect(corpo.getAttribute('tabindex')).toBe('0');
    expect(corpo.getAttribute('role')).toBe('region');
  });
});
