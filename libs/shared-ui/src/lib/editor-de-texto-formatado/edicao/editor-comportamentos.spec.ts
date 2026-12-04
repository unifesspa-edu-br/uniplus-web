import { RELOGIO_DO_EDITOR } from './relogio-do-editor';
import { TestBed } from '@angular/core/testing';
import contrato from '../../texto-formatado/leitura/casos-comuns-com-a-api.json';
import { AGENDADOR_DO_EDITOR } from './avisos-do-editor';
import { EditorDeTextoFormatadoComponent } from './editor-de-texto-formatado';

let tarefa: (() => void) | undefined;
function agendar(fn: () => void) {
  tarefa = fn;
  return () => {
    tarefa = undefined;
  };
}
function montar() {
  TestBed.configureTestingModule({
    providers: [
      { provide: RELOGIO_DO_EDITOR, useValue: () => 0 },
      { provide: AGENDADOR_DO_EDITOR, useValue: { agendar } },
    ],
  });
  const fixture = TestBed.createComponent(EditorDeTextoFormatadoComponent);
  fixture.componentRef.setInput('campoId', 'editor');
  fixture.componentRef.setInput('rotulo', 'Texto');
  fixture.detectChanges();
  return fixture;
}
function botao(tela: HTMLElement, nome: string): HTMLButtonElement {
  return Array.from(tela.querySelectorAll('button')).find(
    (b) => b.getAttribute('aria-label') === nome,
  ) as HTMLButtonElement;
}

it.each([
  ['Informação', 'INFORMACAO'],
  ['Erro', 'ERRO'],
  ['Atenção', 'ATENCAO'],
  ['Sucesso', 'SUCESSO'],
])('insere e mostra %s', (nome, marcador) => {
  const fixture = montar();
  const tela = fixture.nativeElement as HTMLElement;
  botao(tela, nome).click();
  fixture.detectChanges();
  expect(tela.querySelector('textarea')?.value).toContain(`> [!${marcador}]`);
  expect(tela.querySelector('[role="note"]')?.textContent).toContain(nome);
});
function verificarDesfazer(
  fixture: ReturnType<typeof montar>,
  tela: HTMLElement,
  campo: HTMLTextAreaElement,
) {
  botao(tela, 'Desfazer').click();
  fixture.detectChanges();
  expect([campo.selectionStart, campo.selectionEnd]).toEqual([0, 3]);
  expect(botao(tela, 'Refazer').getAttribute('aria-disabled')).toBe('false');
}
it('retorna seleção e atualiza disponibilidade do histórico', () => {
  const fixture = montar();
  const tela = fixture.nativeElement as HTMLElement;
  const campo = tela.querySelector('textarea') as HTMLTextAreaElement;
  fixture.componentInstance.writeValue('abc');
  fixture.detectChanges();
  campo.setSelectionRange(0, 3);
  expect(botao(tela, 'Desfazer').getAttribute('aria-disabled')).toBe('true');
  botao(tela, 'Negrito').click();
  fixture.detectChanges();
  expect([campo.selectionStart, campo.selectionEnd]).toEqual([2, 5]);
  expect(botao(tela, 'Desfazer').getAttribute('aria-disabled')).toBe('false');
  verificarDesfazer(fixture, tela, campo);
});
function verificarAvisoDoLink(tela: HTMLElement): void {
  expect(tela.querySelector('[aria-live="polite"]')?.textContent).toContain(
    'Selecione um trecho de uma linha para criar o link.',
  );
}
it('avisa e preserva a seleção ao criar link em várias linhas', () => {
  const fixture = montar();
  const tela = fixture.nativeElement as HTMLElement;
  const campo = tela.querySelector('textarea') as HTMLTextAreaElement;
  fixture.componentInstance.writeValue('a\n\nb');
  fixture.detectChanges();
  campo.setSelectionRange(0, 4);
  botao(tela, 'Link').click();
  fixture.detectChanges();
  expect(botao(tela, 'Desfazer').getAttribute('aria-disabled')).toBe('true');
  expect(campo.value).toBe('a\n\nb');
  expect([campo.selectionStart, campo.selectionEnd]).toEqual([0, 4]);
  verificarAvisoDoLink(tela);
  const aviso = tela.querySelector('[aria-live=polite] .alert--warning');
  expect(aviso?.id).toBe('editor-aviso-acao');
  expect(campo.getAttribute('aria-describedby')).toContain(aviso?.id);
  expect(aviso?.hasAttribute('role')).toBe(false);
});
it('reapresenta a recusa repetida após o prazo', () => {
  const fixture = montar();
  const tela = fixture.nativeElement as HTMLElement;
  const campo = tela.querySelector('textarea') as HTMLTextAreaElement;
  fixture.componentInstance.writeValue('a\nb');
  fixture.detectChanges();
  campo.setSelectionRange(0, 3);
  botao(tela, 'Link').click();
  botao(tela, 'Link').click();
  fixture.detectChanges();
  expect(tela.querySelector('#editor-aviso-acao')).toBeNull();
  tarefa?.();
  fixture.detectChanges();
  verificarAvisoDoLink(tela);
});
it('devolve foco e seleção quando o limite impede formatação', () => {
  const fixture = montar();
  fixture.componentRef.setInput('limiteDeCaracteres', 3);
  fixture.componentInstance.writeValue('abc');
  fixture.detectChanges();
  const tela = fixture.nativeElement as HTMLElement;
  const campo = tela.querySelector('textarea') as HTMLTextAreaElement;
  campo.setSelectionRange(0, 3);
  botao(tela, 'Negrito').focus();
  botao(tela, 'Negrito').click();
  expect(document.activeElement).toBe(campo);
  expect([campo.selectionStart, campo.selectionEnd]).toEqual([0, 3]);
});
const institucionais = contrato.casos.filter((caso) => caso.nome.includes('texto institucional'));
it.each(institucionais)('não avisa na prévia: $nome', ({ texto }) => {
  const fixture = montar();
  fixture.componentInstance.writeValue(texto);
  fixture.detectChanges();
  tarefa?.();
  fixture.detectChanges();
  const tela = fixture.nativeElement as HTMLElement;
  expect(tela.querySelector('[aria-live="polite"]')?.textContent?.trim()).toBe('');
  expect(
    tela.querySelector('[role=tabpanel] ui-texto-formatado')?.textContent?.trim(),
  ).toBeTruthy();
});
