import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';

import { CampoDeEtiquetasComponent } from './campo-de-etiquetas';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, CampoDeEtiquetasComponent],
  template: `
    <form [formGroup]="formulario">
      <ui-campo-de-etiquetas
        formControlName="palavras"
        fieldLabel="Palavras-chave"
        [maximoPorItem]="10"
        [hint]="dica()"
        [errorMessage]="erro()"
        [(textoPendente)]="pendente"
      />
      <button type="button" id="fora">Outro controle</button>
    </form>
  `,
})
export class AnfitriaoComponent {
  readonly dica = signal('');
  readonly erro = signal('');
  readonly pendente = signal('');
  readonly formulario = new FormGroup({
    palavras: new FormControl<readonly string[]>([], { nonNullable: true }),
  });
}

export class CampoNaTela {
  readonly fixture: ComponentFixture<AnfitriaoComponent> =
    TestBed.createComponent(AnfitriaoComponent);
  readonly elemento = this.fixture.nativeElement as HTMLElement;

  constructor() {
    document.body.appendChild(this.elemento);
    this.fixture.detectChanges();
  }

  get controle(): FormControl<readonly string[]> {
    return this.fixture.componentInstance.formulario.controls.palavras;
  }

  get campo(): HTMLInputElement {
    return this.um('input') as HTMLInputElement;
  }

  um(seletor: string): HTMLElement {
    const achado = this.elemento.querySelector<HTMLElement>(seletor);
    if (!achado) throw new Error(`Nada corresponde a ${seletor}`);
    return achado;
  }

  textos(seletor: string): string[] {
    return [...this.elemento.querySelectorAll(seletor)].map((no) => no.textContent?.trim() ?? '');
  }

  etiquetas(): string[] {
    return this.textos('.campo-de-etiquetas__texto');
  }

  recusas(): string[] {
    return this.textos('.field__error');
  }

  anuncio(): string {
    return this.textos('ui-regiao-de-aviso')[0];
  }

  /**
   * O navegador entrega o valor novo do campo e um evento `input`. Digitando, o evento traz só o
   * que acabou de entrar, aqui o último caractere; colando, o conteúdo vem do evento `paste`.
   * `inserido` é o que foi colado, quando não é o campo inteiro.
   */
  escrever(texto: string, tipo = 'insertText', inserido = texto): void {
    if (tipo === 'insertFromPaste') this.avisarInsercao('paste', inserido);
    this.campo.value = texto;
    const data = tipo === 'insertText' ? texto.slice(-1) : null;
    this.campo.dispatchEvent(new InputEvent('input', { inputType: tipo, data }));
    this.fixture.detectChanges();
  }

  /**
   * Cola ou arrasta como o navegador: sem o componente tratar, o texto entra no trecho
   * selecionado já sem as quebras de linha, que o campo de uma linha descarta.
   */
  inserirDeFora(origem: 'paste' | 'drop', texto: string): void {
    const evento = this.avisarInsercao(origem, texto);
    if (!evento.defaultPrevented) {
      const { selectionStart, selectionEnd } = this.campo;
      const linha = texto.replace(/[\r\n]/g, '');
      this.campo.setRangeText(linha, selectionStart ?? 0, selectionEnd ?? 0, 'end');
      const inputType = origem === 'paste' ? 'insertFromPaste' : 'insertFromDrop';
      this.campo.dispatchEvent(new InputEvent('input', { inputType }));
    }
    this.fixture.detectChanges();
  }

  /** O jsdom não monta a área de transferência: o evento leva só o que o componente lê. */
  private avisarInsercao(origem: 'paste' | 'drop', texto: string): Event {
    const evento = new Event(origem, { cancelable: true });
    const dados = origem === 'paste' ? 'clipboardData' : 'dataTransfer';
    Object.defineProperty(evento, dados, { value: { getData: () => texto } });
    this.campo.dispatchEvent(evento);
    return evento;
  }

  teclar(tecla: string, opcoes: KeyboardEventInit = {}): KeyboardEvent {
    const evento = new KeyboardEvent('keydown', { key: tecla, cancelable: true, ...opcoes });
    this.campo.dispatchEvent(evento);
    this.fixture.detectChanges();
    return evento;
  }

  incluir(texto: string): void {
    this.escrever(texto);
    this.teclar('Enter');
  }

  botaoDeRetirar(item: string): HTMLButtonElement {
    const botoes = [...this.elemento.querySelectorAll<HTMLButtonElement>('li button')];
    const botao = botoes.find((candidato) => candidato.textContent?.trim() === `Retirar ${item}`);
    if (!botao) throw new Error(`Sem botão para retirar ${item}`);
    return botao;
  }

  focar(elemento: HTMLElement): void {
    elemento.focus();
    this.fixture.detectChanges();
  }

  retirar(item: string): void {
    const botao = this.botaoDeRetirar(item);
    this.focar(botao);
    botao.click();
    this.fixture.detectChanges();
  }

  desmontar(): void {
    this.elemento.remove();
  }
}
