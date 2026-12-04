import { RELOGIO_DO_EDITOR } from './relogio-do-editor';
import { AGENDADOR_DO_EDITOR } from './avisos-do-editor';
import { TestBed } from '@angular/core/testing';
import { EditorDeTextoFormatadoComponent } from './editor-de-texto-formatado';

let pendente: (() => void) | undefined;
function executarAviso() {
  pendente?.();
  pendente = undefined;
}
function montar() {
  TestBed.configureTestingModule({
    providers: [
      { provide: RELOGIO_DO_EDITOR, useValue: () => 0 },
      {
        provide: AGENDADOR_DO_EDITOR,
        useValue: {
          agendar: (fn: () => void) => {
            pendente = fn;
            return () => {
              pendente = undefined;
            };
          },
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(EditorDeTextoFormatadoComponent);
  fixture.componentRef.setInput('campoId', 'texto');
  fixture.componentRef.setInput('rotulo', 'Texto');
  fixture.detectChanges();
  const tela = fixture.nativeElement as HTMLElement;
  return { fixture, tela, campo: tela.querySelector('textarea') as HTMLTextAreaElement };
}
function botao(tela: HTMLElement, texto: string): HTMLButtonElement {
  return Array.from(tela.querySelectorAll('button')).find(
    (item) => item.getAttribute('aria-label') === texto,
  ) as HTMLButtonElement;
}

describe('editor de texto formatado', () => {
  it('omite a obrigatoriedade por padrao', () => {
    const { tela, campo } = montar();
    expect(campo.hasAttribute('aria-required')).toBe(false);
    expect(tela.querySelector('label')?.classList.contains('is-required')).toBe(false);
  });
  it('indica quando o campo e obrigatorio', () => {
    const { fixture, tela, campo } = montar();
    fixture.componentRef.setInput('obrigatorio', true);
    fixture.detectChanges();
    expect(campo.getAttribute('aria-required')).toBe('true');
    expect(tela.querySelector('label')?.classList.contains('is-required')).toBe(true);
  });
  it('propaga alterações e devolve o foco após formatar', () => {
    const { fixture, tela, campo } = montar();
    const mudancas = vi.fn();
    fixture.componentInstance.registerOnChange(mudancas);
    campo.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertText' }));
    campo.value = 'abc';
    campo.setSelectionRange(0, 3);
    campo.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
    fixture.detectChanges();
    botao(tela, 'Negrito').click();
    fixture.detectChanges();
    expect(campo.value).toBe('**abc**');
    expect(document.activeElement).toBe(campo);
    expect(mudancas).toHaveBeenLastCalledWith('**abc**');
  });
  it('desfaz e refaz formatação', () => {
    const { fixture, tela, campo } = montar();
    fixture.componentInstance.writeValue('abc');
    fixture.detectChanges();
    campo.setSelectionRange(0, 3);
    botao(tela, 'Negrito').click();
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
    expect(campo.value).toBe('abc');
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true }));
    expect(campo.value).toBe('**abc**');
  });
  it('notifica quando o campo perde o foco', () => {
    const { fixture, campo } = montar();
    const tocado = vi.fn();
    fixture.componentInstance.registerOnTouched(tocado);
    campo.dispatchEvent(new Event('blur'));
    expect(tocado).toHaveBeenCalled();
  });
  it('limpa o valor sem propagar mudança', () => {
    const { fixture, campo } = montar();
    const mudancas = vi.fn();
    fixture.componentInstance.registerOnChange(mudancas);
    fixture.componentInstance.writeValue('');
    fixture.detectChanges();
    expect(campo.value).toBe('');
    expect(mudancas).not.toHaveBeenCalled();
  });
  it('desabilita o campo', () => {
    const { fixture, campo } = montar();
    fixture.componentInstance.setDisabledState(true);
    fixture.detectChanges();
    expect(campo.disabled).toBe(true);
  });
  it('apresenta avisos atrasados e prévia de destaque', () => {
    const { fixture, tela, campo } = montar();
    fixture.componentInstance.writeValue('![x](y)');
    fixture.detectChanges();
    expect(tela.querySelector('[aria-live="polite"]')?.textContent?.trim()).toBe('');
    executarAviso();
    fixture.detectChanges();
    expect(tela.querySelector('[aria-live="polite"]')?.textContent).toContain('Linha 1');
    fixture.componentInstance.writeValue('');
    fixture.detectChanges();
    botao(tela, 'Atenção').click();
    fixture.detectChanges();
    expect(campo.value).toContain('> [!ATENCAO]');
    expect(tela.querySelector('[role="note"]')?.textContent).toContain('Atenção');
  });
  it.each([
    ['<b>x</b>', ['Linha 1: HTML escrito no texto não é aceito.']],
    [
      '<b>x</b>\n<b>x</b>',
      [
        'Linha 1: HTML escrito no texto não é aceito.',
        'Linha 2: HTML escrito no texto não é aceito.',
      ],
    ],
    [
      '<b>x</b> ![x](y)',
      ['Linha 1: HTML escrito no texto não é aceito.', 'Linha 1: Imagem não é aceita.'],
    ],
  ])('apresenta avisos distintos para %s', (texto, esperados) => {
    const { fixture, tela } = montar();
    fixture.componentInstance.writeValue(texto);
    executarAviso();
    fixture.detectChanges();
    expect(
      Array.from(tela.querySelectorAll('[aria-live] li'), (item) => item.textContent?.trim()),
    ).toEqual(esperados);
  });
  it('formata o contador associado ao campo', () => {
    const { fixture, tela, campo } = montar();
    fixture.componentRef.setInput('limiteDeCaracteres', 1234567);
    fixture.componentInstance.writeValue('x'.repeat(100000));
    fixture.detectChanges();
    expect(campo.getAttribute('aria-describedby')).toBe('texto-contador');
    expect(tela.querySelector('#texto-contador')?.textContent).toContain(
      '100.000 de 1.234.567 caracteres',
    );
  });
  it('expõe atributos e move o foco na barra sem capturar Tab', () => {
    const { fixture, tela, campo } = montar();
    fixture.componentRef.setInput('invalido', true);
    fixture.componentRef.setInput('descritoPor', 'ajuda');
    fixture.componentRef.setInput('limiteDeCaracteres', 50);
    fixture.detectChanges();
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(campo.getAttribute('aria-describedby')).toBe('ajuda texto-contador');
    expect(campo.maxLength).toBe(50);
    const primeiro = botao(tela, 'Título H1');
    primeiro.focus();
    primeiro.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(document.activeElement).toBe(botao(tela, 'Sucesso'));
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.activeElement?.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);
  });
  it('aplica atalhos e respeita composição de texto', () => {
    const { fixture, campo } = montar();
    fixture.componentInstance.writeValue('abc');
    fixture.detectChanges();
    campo.setSelectionRange(0, 3);
    campo.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'b', ctrlKey: true, isComposing: true }),
    );
    expect(campo.value).toBe('abc');
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'i', ctrlKey: true }));
    expect(campo.value).toBe('*abc*');
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey: true }));
    expect(campo.value).toBe('*abc*');
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
    expect(campo.value).toContain('](https://endereco.exemplo.br)');
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true }));
    expect(campo.value).toContain('**https://endereco.exemplo.br**');
  });
  it('percorre a barra por setas e Home', () => {
    const { tela } = montar();
    const titulo = botao(tela, 'Título H1');
    titulo.focus();
    titulo.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(document.activeElement).toBe(botao(tela, 'Subtítulo H2'));
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }),
    );
    expect(document.activeElement).toBe(titulo);
    titulo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    expect(document.activeElement).toBe(botao(tela, 'Desfazer'));
  });
  it.each(['![x](y)', '<b>', '> citação', '> [!OUTRO]'])(
    'anuncia recusa de %s após o atraso',
    (texto) => {
      const { fixture, tela } = montar();
      fixture.componentInstance.writeValue(texto);
      fixture.detectChanges();
      executarAviso();
      fixture.detectChanges();
      expect(tela.querySelector('[aria-live="polite"]')?.textContent).toContain('Linha 1');
      fixture.destroy();
    },
  );

  it('mantém uma parada na barra quando o histórico muda', () => {
    const { fixture, tela, campo } = montar();
    fixture.componentInstance.writeValue('abc');
    fixture.detectChanges();
    botao(tela, 'Título H1').click();
    fixture.detectChanges();
    botao(tela, 'Desfazer').focus();
    botao(tela, 'Desfazer').click();
    fixture.detectChanges();
    expect(botao(tela, 'Desfazer').tabIndex).toBe(0);
    expect(tela.querySelectorAll('button[tabindex="0"]')).toHaveLength(1);
    botao(tela, 'Refazer').focus();
    botao(tela, 'Refazer').click();
    fixture.detectChanges();
    expect(botao(tela, 'Refazer').tabIndex).toBe(0);
    expect(campo.value).toBe('# abc');
  });
});
