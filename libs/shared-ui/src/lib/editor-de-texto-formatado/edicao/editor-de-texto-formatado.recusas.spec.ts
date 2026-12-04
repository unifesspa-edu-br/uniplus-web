import { aplicarComando, type ComandoDeFormatacao, type EstadoDeEdicao } from './aplicar-comando';
import { mensagemDaRecusa } from './mensagem-de-recusa';
import type { MotivoDaRecusa } from './motivo-da-recusa';
import { TestBed } from '@angular/core/testing';
import { EditorDeTextoFormatadoComponent } from './editor-de-texto-formatado';
import { AGENDADOR_DO_EDITOR } from './avisos-do-editor';
import { RELOGIO_DO_EDITOR } from './relogio-do-editor';

type Tarefa = { executar: () => void; ms: number; cancelada: boolean };
function montar(texto: string) {
  const tarefas: Tarefa[] = [];
  const agendar = (executar: () => void, ms: number) => {
    const tarefa = { executar, ms, cancelada: false };
    tarefas.push(tarefa);
    return () => {
      tarefa.cancelada = true;
    };
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: AGENDADOR_DO_EDITOR, useValue: { agendar } },
      { provide: RELOGIO_DO_EDITOR, useValue: () => 0 },
    ],
  });
  const fixture = TestBed.createComponent(EditorDeTextoFormatadoComponent);
  fixture.componentRef.setInput('campoId', 'texto');
  fixture.componentRef.setInput('rotulo', 'Texto');
  fixture.componentInstance.writeValue(texto);
  fixture.detectChanges();
  const tela: HTMLElement = fixture.nativeElement;
  const campo = tela.querySelector('textarea');
  if (!campo) throw new Error('Campo ausente');
  campo.focus();
  return { fixture, tela, campo, tarefas };
}
function botao(tela: HTMLElement, nome: string): HTMLButtonElement {
  const encontrado = Array.from(tela.querySelectorAll('button')).find(
    (item) => item.getAttribute('aria-label') === nome,
  );
  if (!encontrado) throw new Error(`Botão ausente: ${nome}`);
  return encontrado;
}
function mensagem(tela: HTMLElement): string {
  return tela.querySelector('[aria-live="polite"] #texto-aviso-acao')?.textContent?.trim() ?? '';
}
const casos = [
  ['Negrito', '  ', 0, 2, 'Não foi possível aplicar o negrito: selecione um trecho com texto.'],
  [
    'Itálico',
    '[abc](https://x.org)',
    2,
    8,
    'Não foi possível aplicar o itálico: a seleção corta uma formatação.',
  ],
  [
    'Negrito',
    'a*b',
    2,
    3,
    'Não foi possível aplicar o negrito: um caractere vizinho à seleção mudaria o sentido do texto.',
  ],
  [
    'Itálico',
    'a\n\nb',
    2,
    2,
    'Não foi possível aplicar o itálico: a alteração mudaria o texto ou um endereço existente.',
  ],
  [
    'Lista com marcadores',
    'UNIPLUSCONTEUDOPADRAO',
    0,
    22,
    'Não foi possível aplicar a lista: o texto contém um trecho reservado do editor. Altere esse trecho e tente de novo.',
  ],
  [
    'Título H1',
    '> x',
    0,
    3,
    'Não foi possível aplicar o título: a alteração mudaria as palavras do bloco.',
  ],
  [
    'Tabela',
    'UNIPLUSCONTEUDOPADRAO',
    0,
    22,
    'Não foi possível aplicar a tabela: o texto contém um trecho reservado do editor. Altere esse trecho e tente de novo.',
  ],
  [
    'Atenção',
    'UNIPLUSCONTEUDOPADRAO',
    0,
    22,
    'Não foi possível aplicar o destaque: o texto contém um trecho reservado do editor. Altere esse trecho e tente de novo.',
  ],
] as const;

it.each(casos.map((caso) => [caso] as const))(
  'anuncia recusa de %s',
  ([nome, texto, inicio, fim, esperado]) => {
    const { fixture, tela, campo, tarefas } = montar(texto);
    campo.setSelectionRange(inicio, fim);
    botao(tela, nome).click();
    fixture.detectChanges();
    expect(campo.value).toBe(texto);
    expect(document.activeElement).toBe(campo);
    expect([campo.selectionStart, campo.selectionEnd]).toEqual([
      inicio,
      Math.min(fim, texto.length),
    ]);
    expect(mensagem(tela)).toBe(esperado);
    expect(campo.getAttribute('aria-describedby')).toContain('texto-aviso-acao');
    botao(tela, nome).click();
    fixture.detectChanges();
    expect(mensagem(tela)).toBe('');
    const repeticao = [...tarefas]
      .reverse()
      .find((tarefa) => tarefa.ms === 100 && !tarefa.cancelada);
    expect(repeticao).toBeDefined();
    repeticao?.executar();
    fixture.detectChanges();
    expect(mensagem(tela)).toBe(esperado);
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
    fixture.detectChanges();
    expect(campo.value).toBe(texto);
    expect(mensagem(tela)).toBe('');
  },
);

it.each([false, true])('Tab sem mudança não avisa, shift=%s', (shiftKey) => {
  const { fixture, tela, campo } = montar('- primeiro');
  campo.setSelectionRange(4, 4);
  campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey, cancelable: true }));
  fixture.detectChanges();
  expect(campo.value).toBe('- primeiro');
  expect(mensagem(tela)).toBe('');
});
it.each(['z', 'y'])('histórico vazio não avisa ao usar %s', (key) => {
  const { fixture, tela, campo } = montar('texto');
  campo.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true }));
  fixture.detectChanges();
  expect(campo.value).toBe('texto');
  expect(mensagem(tela)).toBe('');
});
it('editor desabilitado não avisa', () => {
  const { fixture, tela, campo } = montar('  ');
  fixture.componentInstance.setDisabledState(true);
  fixture.detectChanges();
  botao(tela, 'Negrito').click();
  expect(campo.value).toBe('  ');
  expect(mensagem(tela)).toBe('');
});

type MotivoDoComando = Exclude<
  MotivoDaRecusa,
  'enter-com-selecao' | 'rotulo-do-link' | 'link-em-varias-linhas'
>;
type Exemplo = { estado: EstadoDeEdicao; comando: Exclude<ComandoDeFormatacao, 'link'> };
const exemplos: Record<MotivoDoComando, Exemplo> = {
  'sem-conteudo': { estado: { texto: ' ', inicio: 0, fim: 1 }, comando: 'negrito' },
  'corta-formatacao': {
    estado: { texto: '[abc](https://x.org)', inicio: 2, fim: 8 },
    comando: 'italico',
  },
  'caractere-vizinho': { estado: { texto: 'a*b', inicio: 2, fim: 3 }, comando: 'negrito' },
  'mudaria-o-texto': { estado: { texto: 'a\n\nb', inicio: 2, fim: 2 }, comando: 'italico' },
  'trecho-reservado': {
    estado: { texto: 'UNIPLUSCONTEUDOPADRAO', inicio: 0, fim: 0 },
    comando: 'lista',
  },
  'mudaria-as-palavras': { estado: { texto: '> x', inicio: 0, fim: 3 }, comando: 'titulo' },
};
it('cada motivo de comando é emitido e tem mensagem', () => {
  for (const [motivo, exemplo] of Object.entries(exemplos)) {
    const resultado = aplicarComando(exemplo.estado, exemplo.comando);
    expect(resultado).toEqual({ recusa: motivo });
    if ('recusa' in resultado)
      expect(mensagemDaRecusa(resultado.recusa, exemplo.comando)).toBeTruthy();
  }
});
