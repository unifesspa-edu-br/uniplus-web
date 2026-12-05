import { TestBed } from '@angular/core/testing';
import { AGENDADOR_DO_EDITOR } from './avisos-do-editor';
import { EditorDeTextoFormatadoComponent } from './editor-de-texto-formatado';

type Tarefa = { executar: () => void; ms: number; cancelada: boolean };

function criarAgendador(tarefas: Tarefa[]) {
  return (executar: () => void, ms: number) => {
    const tarefa = { executar, ms, cancelada: false };
    tarefas.push(tarefa);
    return () => {
      tarefa.cancelada = true;
    };
  };
}

function montar(texto: string, nome: string) {
  const tarefas: Tarefa[] = [];
  TestBed.configureTestingModule({
    providers: [{ provide: AGENDADOR_DO_EDITOR, useValue: { agendar: criarAgendador(tarefas) } }],
  });
  const fixture = TestBed.createComponent(EditorDeTextoFormatadoComponent);
  fixture.componentRef.setInput('campoId', 'texto');
  fixture.componentRef.setInput('rotulo', 'Texto');
  fixture.componentInstance.writeValue(texto);
  fixture.detectChanges();
  const tela: HTMLElement = fixture.nativeElement;
  const campo = tela.querySelector('textarea');
  const controle = tela.querySelector<HTMLButtonElement>(`button[aria-label="${nome}"]`);
  if (!campo || !controle) throw new Error('Campo ou botão ausente');
  return { fixture, tela, campo, controle, tarefas };
}

function selecionar(campo: HTMLTextAreaElement, inicio: number, fim: number): void {
  campo.setSelectionRange(inicio, fim);
  campo.dispatchEvent(new Event('select'));
}

function mensagem(tela: HTMLElement): string {
  return tela.querySelector('#texto-aviso-acao')?.textContent?.trim() ?? '';
}

function recusar(texto: string, nome: string) {
  const contexto = montar(texto, nome);
  const { campo, controle, fixture } = contexto;
  campo.focus();
  selecionar(campo, 0, 1);
  campo.setSelectionRange(0, texto.length, 'backward');
  controle.focus();
  controle.click();
  campo.dispatchEvent(new Event('select'));
  fixture.detectChanges();
  return contexto;
}

it.each([
  ['  ', 'Negrito', 'Não foi possível aplicar o negrito: selecione um trecho com texto.'],
  ['a\nb', 'Link', 'Selecione um trecho de uma linha para criar o link.'],
])(
  'preserva e repete a recusa de %s com seleção invertida desatualizada',
  (texto, nome, esperado) => {
    const { fixture, tela, campo, controle, tarefas } = recusar(texto, nome);
    expect(mensagem(tela)).toBe(esperado);
    expect(campo.selectionDirection).toBe('backward');
    controle.click();
    campo.dispatchEvent(new Event('select'));
    const repeticao = tarefas.find((tarefa) => tarefa.ms === 100 && !tarefa.cancelada);
    expect(repeticao).toBeDefined();
    repeticao?.executar();
    fixture.detectChanges();
    expect(mensagem(tela)).toBe(esperado);
    selecionar(campo, 0, 1);
    fixture.detectChanges();
    expect(mensagem(tela)).toBe('');
  },
);
