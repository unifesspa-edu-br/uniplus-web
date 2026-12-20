import { signal } from '@angular/core';
import { EscolhaDaAbaDosFormularios } from './escolha-da-aba-dos-formularios';

function montarAbasNoDocumento(abas: readonly { aba: string }[]): HTMLButtonElement[] {
  return abas.map(({ aba }) => {
    const botao = document.createElement('button');
    botao.id = aba;
    document.body.appendChild(botao);
    return botao;
  });
}

function removerAbasDoDocumento(botoes: HTMLButtonElement[]): void {
  botoes.forEach((botao) => botao.remove());
}

describe('EscolhaDaAbaDosFormularios', () => {
  it('mantém ativa a aba escolhida enquanto seu código existe', () => {
    const codigos = signal([
      { codigo: 'INSCRICAO', aba: 'inscricao' },
      { codigo: 'HABILITACAO', aba: 'habilitacao' },
    ]);
    const escolha = new EscolhaDaAbaDosFormularios(codigos);
    escolha.selecionar('HABILITACAO');
    expect(escolha.ativa()).toBe('HABILITACAO');
  });

  it('volta à primeira aba quando a escolhida deixa de existir', () => {
    const codigos = signal([
      { codigo: 'INSCRICAO', aba: 'inscricao' },
      { codigo: 'HABILITACAO', aba: 'habilitacao' },
    ]);
    const escolha = new EscolhaDaAbaDosFormularios(codigos);
    escolha.selecionar('HABILITACAO');
    codigos.set([{ codigo: 'INSCRICAO', aba: 'inscricao' }]);
    expect(escolha.ativa()).toBe('INSCRICAO');
  });

  it('retorna código vazio quando não há abas', () => {
    const escolha = new EscolhaDaAbaDosFormularios(() => []);
    expect(escolha.ativa()).toBe('');
  });

  it('muda a aba ativa ao escolher outra', () => {
    const codigos = signal([
      { codigo: 'INSCRICAO', aba: 'inscricao' },
      { codigo: 'HABILITACAO', aba: 'habilitacao' },
    ]);
    const escolha = new EscolhaDaAbaDosFormularios(codigos);
    expect(escolha.ativa()).toBe('INSCRICAO');
    escolha.selecionar('HABILITACAO');
    expect(escolha.ativa()).toBe('HABILITACAO');
  });
  it.each([
    ['ArrowRight', 0, 1],
    ['ArrowLeft', 0, 2],
    ['Home', 2, 0],
    ['End', 0, 2],
  ])('navega com %s e leva o foco à aba de destino', (tecla, origem, destino) => {
    const abas = ['primeira', 'segunda', 'terceira'].map((id) => ({ codigo: id, aba: id }));
    const botoes = montarAbasNoDocumento(abas);
    try {
      const escolha = new EscolhaDaAbaDosFormularios(() => abas);
      const evento = new KeyboardEvent('keydown', { key: tecla, cancelable: true });
      escolha.navegar(evento, origem);
      expect(escolha.ativa()).toBe(abas[destino].codigo);
      expect(document.activeElement).toBe(botoes[destino]);
      expect(evento.defaultPrevented).toBe(true);
    } finally {
      removerAbasDoDocumento(botoes);
    }
  });

  it('ignora teclas sem função', () => {
    const escolha = new EscolhaDaAbaDosFormularios(() => [{ codigo: 'primeira', aba: 'primeira' }]);
    const evento = new KeyboardEvent('keydown', { key: 'a', cancelable: true });
    const prevenir = vi.spyOn(evento, 'preventDefault');
    escolha.navegar(evento, 0);
    expect(escolha.escolhida()).toBe('');
    expect(escolha.ativa()).toBe('primeira');
    expect(prevenir).not.toHaveBeenCalled();
  });
});
