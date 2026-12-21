import { NEVER } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { esperarOperacaoEmCurso } from '@uniplus/shared-testing';
import { CenarioDaListaDeInscricoes, INSCRICOES } from './inscricao-lista.page.testing';

describe.each([
  {
    nome: 'Cancelar inscrição',
    posicao: 1,
    frase: 'Aguarde o cancelamento da inscrição terminar.',
  },
  { nome: 'Descartar rascunho', posicao: 0, frase: 'Aguarde o descarte do rascunho terminar.' },
])('$nome', ({ nome, posicao, frase }) => {
  let cenario: CenarioDaListaDeInscricoes;
  const envio = vi.fn(() => NEVER);
  beforeEach(async () => {
    envio.mockClear();
    cenario = CenarioDaListaDeInscricoes.preparar();
    cenario.listagem.cancelar = envio;
    cenario.listagem.descartar = envio;
    await cenario.carregar(INSCRICOES);
    cenario.abrirDialogoDoItem(posicao, nome);
  });
  afterEach(() => cenario.restaurar());

  function iniciar(): HTMLDialogElement {
    cenario.clicarNoDialogo(nome);
    cenario.fixture.detectChanges();
    return cenario.dialogo() as HTMLDialogElement;
  }

  it('mantém o foco no botão principal durante a operação', () => {
    const botao = cenario.botao(nome, cenario.dialogo());
    if (!botao) throw new Error('Botão principal ausente');
    botao.focus();
    expect(document.activeElement).toBe(botao);
    iniciar();
    expect(envio).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(botao);
    expect(botao.hasAttribute('disabled')).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-busy')).toBe('true');
  });

  it('associa os botões à mensagem durante o envio', () => {
    const dialogo = iniciar();
    esperarOperacaoEmCurso(dialogo, frase);
    const id = dialogo.querySelector('[aria-label="Fechar"]')?.getAttribute('aria-describedby');
    for (const botao of [cenario.botao('Voltar', dialogo), cenario.botao(nome, dialogo)]) {
      expect(botao?.getAttribute('aria-disabled')).toBe('true');
      expect(botao?.hasAttribute('disabled')).toBe(false);
      expect(botao?.getAttribute('aria-describedby')).toBe(id);
    }
    expect(cenario.botao(nome, dialogo)?.getAttribute('aria-busy')).toBe('true');
  });

  it('impede voltar, Escape e envio repetido durante a operação', () => {
    const dialogo = iniciar();
    cenario.clicarNoDialogo('Voltar');
    dialogo.dispatchEvent(new Event('cancel', { cancelable: true }));
    cenario.clicarNoDialogo(nome);
    cenario.fixture.detectChanges();
    expect(dialogo.hasAttribute('open')).toBe(true);
    expect(envio).toHaveBeenCalledOnce();
  });

  it('permite voltar e não marca os botões fora do envio', () => {
    const dialogo = cenario.dialogo() as HTMLDialogElement;
    const fechar = dialogo.querySelector('[aria-label="Fechar"]');
    for (const botao of [fechar, cenario.botao('Voltar', dialogo), cenario.botao(nome, dialogo)]) {
      for (const atributo of ['aria-disabled', 'aria-busy', 'aria-describedby']) {
        expect(botao?.hasAttribute(atributo)).toBe(false);
      }
    }
    cenario.clicarNoDialogo('Voltar');
    cenario.fixture.detectChanges();
    expect(dialogo.hasAttribute('open')).toBe(false);
  });
});
