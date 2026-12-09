import { Component, signal, Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DrawerComponent } from './drawer';

describe('DrawerComponent', () => {
  let fixture: ComponentFixture<DrawerComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [DrawerComponent] });
    fixture = TestBed.createComponent(DrawerComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    document.body.classList.remove('uni-drawer-open');
  });

  it('mantém o drawer nativo fechado por padrão', () => {
    const dialog = fixture.debugElement.query(By.css('dialog')).nativeElement as HTMLDialogElement;

    expect(dialog.open).toBe(false);
    expect(document.body.classList.contains('uni-drawer-open')).toBe(false);
  });

  it('abre o drawer e bloqueia a rolagem do body', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();

    const dialog = fixture.debugElement.query(By.css('dialog')).nativeElement as HTMLDialogElement;
    expect(dialog.open).toBe(true);
    expect(document.body.classList.contains('uni-drawer-open')).toBe(true);
  });

  it('remove o bloqueio de rolagem ao fechar pelo botão', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();

    const closeButton = fixture.debugElement.query(By.css('.uni-drawer__header button'))
      .nativeElement as HTMLButtonElement;
    closeButton.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.visible()).toBe(false);
    expect(document.body.classList.contains('uni-drawer-open')).toBe(false);
  });

  it('recusa fechar pelo botão quando closable é false', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.componentRef.setInput('closable', false);
    fixture.detectChanges();

    const closeButton = fixture.debugElement.query(By.css('.uni-drawer__header button'))
      .nativeElement as HTMLButtonElement;
    expect(closeButton.disabled).toBe(true);
    closeButton.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.visible()).toBe(true);
    const dialog = fixture.debugElement.query(By.css('dialog')).nativeElement as HTMLDialogElement;
    expect(dialog.open).toBe(true);
  });

  it('impede o cancelamento durante um envio em andamento', () => {
    let fechamentos = 0;
    fixture.componentInstance.closed.subscribe(() => fechamentos++);
    fixture.componentRef.setInput('visible', true);
    fixture.componentRef.setInput('closable', false);
    fixture.detectChanges();
    const dialog = fixture.debugElement.query(By.css('dialog')).nativeElement as HTMLDialogElement;
    const cancelamento = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancelamento);
    fixture.detectChanges();
    expect(cancelamento.defaultPrevented).toBe(true);
    expect(fixture.componentInstance.visible()).toBe(true);
    expect(dialog.open).toBe(true);
    expect(fechamentos).toBe(0);
  });

  it('pede ao navegador que não o feche quando closable é false', () => {
    const dialog = fixture.debugElement.query(By.css('dialog')).nativeElement as HTMLDialogElement;
    expect(dialog.hasAttribute('closedby')).toBe(false);

    fixture.componentRef.setInput('closable', false);
    fixture.detectChanges();
    expect(dialog.getAttribute('closedby')).toBe('none');

    fixture.componentRef.setInput('closable', true);
    fixture.detectChanges();
    expect(dialog.hasAttribute('closedby')).toBe(false);
  });

  it('usa o id informado pelo consumidor em vez do autogerado', () => {
    fixture.componentRef.setInput('id', 'meu-drawer-fixo');
    fixture.detectChanges();

    const dialog = fixture.debugElement.query(By.css('dialog')).nativeElement as HTMLDialogElement;
    expect(dialog.id).toBe('meu-drawer-fixo');
  });

  it('leva o foco ao botão de fechar por padrão', async () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    await Promise.resolve();

    expect(document.activeElement?.getAttribute('aria-label')).toBe('Fechar');
  });

  it('leva o foco ao título quando focoInicial é "titulo"', async () => {
    fixture.componentRef.setInput('focoInicial', 'titulo');
    fixture.componentRef.setInput('heading', 'Registro Geral');
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    await Promise.resolve();

    expect(document.activeElement?.textContent?.trim()).toBe('Registro Geral');
  });

  it('não foca o botão de fechar quando o painel fecha antes da microtarefa de abertura', async () => {
    const origem = document.createElement('button');
    document.body.append(origem);
    try {
      origem.focus();
      fixture.componentRef.setInput('visible', true);
      fixture.detectChanges();
      fixture.componentRef.setInput('visible', false);
      fixture.detectChanges();
      await Promise.resolve();

      expect(document.activeElement).toBe(origem);
    } finally {
      origem.remove();
    }
  });

  it('devolve o foco ao elemento que abriu o drawer ao fechar', () => {
    const origem = document.createElement('button');
    document.body.appendChild(origem);
    origem.focus();

    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    fixture.componentRef.setInput('visible', false);
    fixture.detectChanges();
    fixture.debugElement.query(By.css('dialog')).nativeElement.dispatchEvent(new Event('close'));

    expect(document.activeElement).toBe(origem);
    origem.remove();
  });

  it('não arranca o foco de quem já seguiu para outro controle quando o fechamento chega', () => {
    const origem = document.createElement('button');
    const outro = document.createElement('button');
    document.body.append(origem, outro);
    origem.focus();

    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    fixture.componentRef.setInput('visible', false);
    fixture.detectChanges();
    outro.focus();
    fixture.debugElement.query(By.css('dialog')).nativeElement.dispatchEvent(new Event('close'));

    expect(document.activeElement).toBe(outro);
    origem.remove();
    outro.remove();
  });
});

@Component({
  standalone: true,
  imports: [DrawerComponent],
  template: `
    <button type="button" class="origem" (click)="aberto.set(true)">Abrir</button>
    <ui-drawer [visible]="aberto()" (closed)="aoFechar()" />
  `,
})
class TelaQueOuveOFechamentoComponent {
  readonly aberto = signal(false);
  fechamentos = 0;

  aoFechar(): void {
    this.fechamentos++;
    this.aberto.set(false);
  }
}

@Component({
  standalone: true,
  imports: [DrawerComponent],
  template: `
    <button type="button" class="origem" (click)="aberto.set(true)">Abrir</button>
    <ui-drawer [(visible)]="aberto" />
  `,
})
class TelaComVinculoDuploComponent {
  readonly aberto = signal(false);
}

type Tela = TelaQueOuveOFechamentoComponent | TelaComVinculoDuploComponent;

describe('DrawerComponent — acionamento logo depois de fechar', () => {
  let tela: ComponentFixture<Tela>;

  function montar(tipo: Type<Tela>): void {
    tela = TestBed.createComponent(tipo);
    document.body.append(tela.nativeElement);
    tela.detectChanges();
    simularCloseComEventoAtrasado();
  }

  function elemento<T extends HTMLElement>(seletor: string): T {
    return tela.nativeElement.querySelector(seletor) as T;
  }

  function painel(): HTMLDialogElement {
    return elemento<HTMLDialogElement>('dialog');
  }

  /** O navegador fecha o elemento na hora e entrega o evento `close` só depois. */
  function simularCloseComEventoAtrasado(): void {
    painel().close = () => painel().removeAttribute('open');
  }

  function entregarEventoAtrasado(): void {
    painel().dispatchEvent(new Event('close'));
    tela.detectChanges();
  }

  function acionarOrigem(): void {
    elemento('.origem').focus();
    elemento('.origem').click();
    tela.detectChanges();
  }

  function fecharPorEsc(): void {
    painel().dispatchEvent(new Event('cancel', { cancelable: true }));
    tela.detectChanges();
  }

  function fecharPeloBotao(): void {
    elemento('.uni-drawer__header button').click();
    tela.detectChanges();
  }

  afterEach(() => {
    tela.nativeElement.remove();
    tela.destroy();
    document.body.classList.remove('uni-drawer-open');
  });

  describe.each([
    ['ouve o fechamento', TelaQueOuveOFechamentoComponent],
    ['usa vínculo duplo', TelaComVinculoDuploComponent],
  ])('na tela que %s', (_descricao, tipo: Type<Tela>) => {
    it.each([
      ['por Esc', fecharPorEsc],
      ['pelo botão de fechar', fecharPeloBotao],
    ])('reabre o painel fechado %s antes de o evento chegar', (_forma, fechar) => {
      montar(tipo);
      acionarOrigem();
      elemento<HTMLButtonElement>('.uni-drawer__header button').focus();
      fechar();
      expect(document.activeElement).toBe(elemento('.origem'));
      (document.activeElement as HTMLButtonElement).click();
      tela.detectChanges();
      entregarEventoAtrasado();

      expect(tela.componentInstance.aberto()).toBe(true);
      expect(painel().open).toBe(true);
      expect(document.body.classList.contains('uni-drawer-open')).toBe(true);
    });
  });

  it('avisa o fechamento uma única vez, com o foco de volta na origem', () => {
    montar(TelaQueOuveOFechamentoComponent);
    acionarOrigem();
    painel().querySelector<HTMLButtonElement>('button')?.focus();
    fecharPorEsc();
    entregarEventoAtrasado();

    expect((tela.componentInstance as TelaQueOuveOFechamentoComponent).fechamentos).toBe(1);
    expect(document.activeElement).toBe(elemento('.origem'));
    expect(document.body.classList.contains('uni-drawer-open')).toBe(false);
  });

  it('conclui o fechamento iniciado pelo navegador quando o evento chega', () => {
    montar(TelaQueOuveOFechamentoComponent);
    acionarOrigem();
    painel().removeAttribute('open');
    entregarEventoAtrasado();

    expect(tela.componentInstance.aberto()).toBe(false);
    expect((tela.componentInstance as TelaQueOuveOFechamentoComponent).fechamentos).toBe(1);
  });
});
