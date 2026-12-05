import { continuarLista } from './teclas-de-lista';
import { preservarEnter } from './texto-preservado';
import { aplicarComando, type ComandoDeFormatacao, type EstadoDeEdicao } from './aplicar-comando';
import { mensagemDaRecusa } from './mensagem-de-recusa';
import type { MotivoDaRecusa } from './motivo-da-recusa';
import { TestBed } from '@angular/core/testing';
import { EditorDeTextoFormatadoComponent } from './editor-de-texto-formatado';
import { AGENDADOR_DO_EDITOR } from './avisos-do-editor';
import { RELOGIO_DO_EDITOR } from './relogio-do-editor';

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
function configurarEditor(tarefas: Tarefa[]) {
  TestBed.configureTestingModule({
    providers: [
      { provide: AGENDADOR_DO_EDITOR, useValue: { agendar: criarAgendador(tarefas) } },
      { provide: RELOGIO_DO_EDITOR, useValue: () => 0 },
    ],
  });
  return TestBed.createComponent(EditorDeTextoFormatadoComponent);
}
function montar(texto: string) {
  const tarefas: Tarefa[] = [];
  const fixture = configurarEditor(tarefas);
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

it('preserva a direção da seleção ao recusar formatação', () => {
  const { fixture, tela, campo } = montar('  ');
  campo.setSelectionRange(0, 2, 'backward');
  botao(tela, 'Negrito').focus();
  botao(tela, 'Negrito').click();
  fixture.detectChanges();
  expect(document.activeElement).toBe(campo);
  expect([campo.selectionStart, campo.selectionEnd, campo.selectionDirection]).toEqual([
    0,
    2,
    'backward',
  ]);
  expect(mensagem(tela)).toBe('Não foi possível aplicar o negrito: selecione um trecho com texto.');
});

function recusarPelaBarra(direcao: 'forward' | 'backward') {
  const contexto = montar('  ');
  contexto.campo.setSelectionRange(0, 2, direcao);
  contexto.campo.dispatchEvent(new Event('select'));
  const controle = botao(contexto.tela, 'Negrito');
  controle.focus();
  controle.click();
  contexto.fixture.detectChanges();
  return { ...contexto, controle };
}

it.each(['backward', 'forward'] as const)(
  'mantém o aviso quando a restauração repete a faixa com direção %s',
  (direcao) => {
    const { fixture, tela, campo } = recusarPelaBarra(direcao);
    const esperado = mensagemDaRecusa('sem-conteudo', 'negrito');
    expect(mensagem(tela)).toBe(esperado);
    campo.dispatchEvent(new Event('select'));
    fixture.detectChanges();
    expect(mensagem(tela)).toBe(esperado);
  },
);

it('anuncia novamente a recusa após o evento de restauração', () => {
  const { fixture, tela, campo, controle, tarefas } = recusarPelaBarra('backward');
  campo.dispatchEvent(new Event('select'));
  controle.click();
  campo.dispatchEvent(new Event('select'));
  const repeticao = tarefas.find((tarefa) => tarefa.ms === 100 && !tarefa.cancelada);
  expect(repeticao).toBeDefined();
  repeticao?.executar();
  fixture.detectChanges();
  expect(mensagem(tela)).toBe(mensagemDaRecusa('sem-conteudo', 'negrito'));
});

it('limpa o aviso quando a pessoa muda a faixa selecionada', () => {
  const { fixture, tela, campo } = recusarPelaBarra('backward');
  expect(mensagem(tela)).toBe(mensagemDaRecusa('sem-conteudo', 'negrito'));
  campo.setSelectionRange(0, 1);
  campo.dispatchEvent(new Event('select'));
  fixture.detectChanges();
  expect(mensagem(tela)).toBe('');
});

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
  campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
  expect(campo.value).toBe('  ');
  expect(mensagem(tela)).toBe('');
});

type MotivoDoComando = Exclude<
  MotivoDaRecusa,
  'enter-com-selecao' | 'rotulo-do-link' | 'link-em-varias-linhas' | 'selecao-perdida'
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

function preencher(tela: HTMLElement, seletor: string, valor: string): void {
  const campo = tela.querySelector<HTMLInputElement>(seletor);
  if (!campo) throw new Error('Campo ausente');
  campo.value = valor;
  campo.dispatchEvent(new Event('input'));
}
function clicar(tela: HTMLElement, texto: string): void {
  const encontrado = [...tela.querySelectorAll('button')].find(
    (item) => item.textContent?.trim() === texto,
  );
  if (!encontrado) throw new Error('Botão ausente');
  encontrado.click();
}
function abrirLinkRecusado() {
  const contexto = montar('**word**');
  contexto.campo.setSelectionRange(0, 4);
  botao(contexto.tela, 'Link').click();
  contexto.fixture.detectChanges();
  preencher(contexto.tela, '#texto-endereco-link', 'https://example.org');
  clicar(contexto.tela, 'Inserir link');
  contexto.fixture.detectChanges();
  return contexto;
}
it('mostra a recusa do link somente no diálogo e anuncia a repetição', () => {
  const { fixture, tela, campo, tarefas } = abrirLinkRecusado();
  const alerta = tela.querySelector('dialog #texto-aviso-link');
  const rotulo = tela.querySelector('#texto-texto-link');
  const esperado = mensagemDaRecusa('rotulo-do-link', 'link');
  expect(alerta?.textContent?.trim()).toBe(esperado);
  expect(alerta?.getAttribute('role')).toBe('alert');
  expect(rotulo?.getAttribute('aria-invalid')).toBe('true');
  expect(rotulo?.getAttribute('aria-describedby')).toBe('texto-aviso-link');
  expect(mensagem(tela)).toBe('');
  expect(campo.value).toBe('**word**');
  clicar(tela, 'Inserir link');
  fixture.detectChanges();
  expect(tela.querySelector('#texto-aviso-link')).toBeNull();
  const repeticao = tarefas.find((tarefa) => tarefa.ms === 100 && !tarefa.cancelada);
  expect(repeticao).toBeDefined();
  repeticao?.executar();
  fixture.detectChanges();
  expect(tela.querySelector('#texto-aviso-link')?.textContent?.trim()).toBe(esperado);
});
it.each(['#texto-endereco-link', '#texto-texto-link'])('limpa recusa ao editar %s', (seletor) => {
  const { fixture, tela } = abrirLinkRecusado();
  preencher(tela, seletor, 'alterado');
  fixture.detectChanges();
  expect(tela.querySelector('#texto-aviso-link')).toBeNull();
  expect(tela.querySelector('#texto-texto-link')?.hasAttribute('aria-invalid')).toBe(false);
});
it('limpa recusa ao cancelar sem criar histórico', async () => {
  const { fixture, tela, campo } = abrirLinkRecusado();
  clicar(tela, 'Cancelar');
  fixture.detectChanges();
  await Promise.resolve();
  campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
  fixture.detectChanges();
  expect(tela.querySelector('dialog')).toBeNull();
  expect(mensagem(tela)).toBe('');
  expect(campo.value).toBe('**word**');
});
it('anuncia Enter com seleção sem alterar texto ou histórico', () => {
  const { fixture, tela, campo } = montar('- abc');
  campo.setSelectionRange(2, 4);
  const evento = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
  campo.dispatchEvent(evento);
  fixture.detectChanges();
  expect(evento.defaultPrevented).toBe(true);
  expect(campo.value).toBe('- abc');
  expect([campo.selectionStart, campo.selectionEnd]).toEqual([2, 4]);
  expect(mensagem(tela)).toBe(mensagemDaRecusa('enter-com-selecao', 'continuar-lista'));
  campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
  expect(campo.value).toBe('- abc');
});

it('anuncia Enter que mudaria palavras', () => {
  const texto = '    - ';
  const estado = { texto, inicio: 1, fim: 1 };
  const proposta = continuarLista(estado);
  expect(proposta && preservarEnter(estado, proposta)).toEqual({ recusa: 'mudaria-as-palavras' });
  const { fixture, tela, campo } = montar(texto);
  campo.setSelectionRange(1, 1);
  const evento = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
  campo.dispatchEvent(evento);
  fixture.detectChanges();
  expect(evento.defaultPrevented).toBe(true);
  expect(campo.value).toBe(texto);
  expect(mensagem(tela)).toBe(
    'Não foi possível dividir o item: a alteração mudaria as palavras do item.',
  );
});

it('identifica alteração dos caracteres visíveis ao dividir item', () => {
  const estado = { texto: '- abc', inicio: 3, fim: 3 };
  const proposta = { texto: '- a\n- Xc', inicio: 6, fim: 6 };
  expect(preservarEnter(estado, proposta)).toEqual({ recusa: 'mudaria-o-texto' });
});
it('ignora segundo clique depois de inserir link', async () => {
  const { fixture, tela, campo } = montar('texto');
  campo.setSelectionRange(0, 5);
  botao(tela, 'Link').click();
  fixture.detectChanges();
  preencher(tela, '#texto-endereco-link', 'https://example.org');
  const inserir = [...tela.querySelectorAll('button')].find(
    (botao) => botao.textContent?.trim() === 'Inserir link',
  );
  if (!inserir) throw new Error('Botão ausente');
  inserir.click();
  inserir.click();
  fixture.detectChanges();
  await Promise.resolve();
  expect(campo.value).toBe('[texto](https://example.org)');
  expect(mensagem(tela)).toBe('');
});

it('recusa link quando o texto muda durante o diálogo sem criar histórico', () => {
  const { fixture, tela, campo } = montar('texto');
  campo.setSelectionRange(0, 5);
  botao(tela, 'Link').click();
  fixture.detectChanges();
  preencher(tela, '#texto-endereco-link', 'https://example.org');
  fixture.componentInstance.writeValue('outro texto');
  clicar(tela, 'Inserir link');
  fixture.detectChanges();
  expect(campo.value).toBe('outro texto');
  expect(tela.querySelector('dialog')).not.toBeNull();
  expect(tela.querySelector('#texto-aviso-link')?.textContent?.trim()).toBe(
    'Não foi possível criar o link: a seleção foi perdida. Selecione o trecho de novo.',
  );
  clicar(tela, 'Cancelar');
  campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
  fixture.detectChanges();
  expect(campo.value).toBe('outro texto');
});
