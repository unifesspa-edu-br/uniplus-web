import { TestBed } from '@angular/core/testing';
import { EditorDeTextoFormatadoComponent } from './editor-de-texto-formatado';

function montar() {
  const fixture = TestBed.createComponent(EditorDeTextoFormatadoComponent);
  fixture.componentRef.setInput('campoId', 'texto');
  fixture.componentRef.setInput('rotulo', 'Texto');
  fixture.componentRef.setInput('limiteDeCaracteres', 3);
  fixture.componentInstance.writeValue('abc');
  fixture.detectChanges();
  const tela = fixture.nativeElement as HTMLElement;
  const campo = tela.querySelector('textarea') as HTMLTextAreaElement;
  campo.focus();
  campo.setSelectionRange(0, 2, 'backward');
  campo.dispatchEvent(new Event('select'));
  return { fixture, tela, campo };
}
function botao(tela: HTMLElement, nome: string): HTMLButtonElement {
  const encontrado = [...tela.querySelectorAll('button')].find(
    (item) => item.getAttribute('aria-label') === nome || item.textContent?.trim() === nome,
  );
  if (!encontrado) throw new Error('Botão ausente');
  return encontrado;
}
function selecionar(campo: HTMLTextAreaElement): void {
  campo.dispatchEvent(new Event('select'));
}
function aviso(tela: HTMLElement): string {
  return tela.querySelector('#texto-aviso-acao')?.textContent?.trim() ?? '';
}
function preencherEndereco(tela: HTMLElement): void {
  const campo = tela.querySelector('#texto-endereco-link') as HTMLInputElement;
  campo.value = 'https://example.org';
  campo.dispatchEvent(new Event('input'));
}

it('mantém aviso de formatação ao restaurar seleção invertida e limpa em outra faixa', () => {
  const { fixture, tela, campo } = montar();
  const controle = botao(tela, 'Negrito');
  controle.focus();
  controle.click();
  fixture.detectChanges();
  const esperado = 'O limite de 3 caracteres impede esta formatação.';
  expect([campo.selectionStart, campo.selectionEnd, campo.selectionDirection]).toEqual([
    0,
    2,
    'backward',
  ]);
  expect(aviso(tela)).toBe(esperado);
  selecionar(campo);
  fixture.detectChanges();
  expect(aviso(tela)).toBe(esperado);
  campo.setSelectionRange(1, 2);
  selecionar(campo);
  fixture.detectChanges();
  expect(aviso(tela)).toBe('');
});

it('mantém aviso de link grande após restaurar a seleção', () => {
  const { fixture, tela, campo } = montar();
  botao(tela, 'Link').click();
  fixture.detectChanges();
  preencherEndereco(tela);
  botao(tela, 'Inserir link').click();
  fixture.detectChanges();
  expect(tela.querySelector('dialog')).toBeNull();
  expect(document.activeElement).toBe(campo);
  expect([campo.selectionStart, campo.selectionEnd, campo.selectionDirection]).toEqual([
    0,
    2,
    'backward',
  ]);
  expect(aviso(tela)).toBe('O limite de 3 caracteres impede esta formatação.');
  selecionar(campo);
  fixture.detectChanges();
  expect(aviso(tela)).toBe('O limite de 3 caracteres impede esta formatação.');
});

it('mantém aviso de colagem com seleção invertida até mudar a faixa', () => {
  const { fixture, tela, campo } = montar();
  const evento = new Event('paste', { cancelable: true });
  Object.defineProperty(evento, 'clipboardData', { value: { getData: () => 'abcd' } });
  campo.dispatchEvent(evento);
  expect(evento.defaultPrevented).toBe(true);
  selecionar(campo);
  fixture.detectChanges();
  expect(campo.selectionDirection).toBe('backward');
  expect(aviso(tela)).toBe('O limite de 3 caracteres impede a colagem.');
  campo.setSelectionRange(1, 2);
  selecionar(campo);
  fixture.detectChanges();
  expect(aviso(tela)).toBe('');
});
