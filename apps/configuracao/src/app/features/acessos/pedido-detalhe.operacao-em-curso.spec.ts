import { esperarOperacaoEmCurso } from '@uniplus/shared-testing';
import { Subject } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ok } from './testes';
import {
  abrirPedido,
  botao,
  botaoDeConfirmacao,
  clicar,
  decidirNoResumo,
  dialogoDeConfirmacao,
  dublesDoPedido,
  GESTOR,
  presente,
} from './pedido-detalhe.page.testing';

describe('PedidoDetalhePage — operação em curso', () => {
  const dubles = dublesDoPedido();
  const abrir = abrirPedido(dubles);

  async function montar(enviando = false) {
    const cena = await abrir([GESTOR]);
    dubles.api.aprovar.mockReturnValue(new Subject<ReturnType<typeof ok>>());
    await decidirNoResumo(cena.fixture, cena.host, 'Aprovar');
    const dialogo = presente(dialogoDeConfirmacao(cena.host));
    const voltar = presente(botao(dialogo, 'Voltar'));
    const confirmar = botaoDeConfirmacao(cena.host);
    const fechar = presente(dialogo.querySelector<HTMLButtonElement>('[aria-label="Fechar"]'));
    if (enviando) await clicar(cena.fixture, confirmar);
    return { ...cena, dialogo, voltar, confirmar, fechar };
  }

  it('associa os botões à descrição durante o envio', async () => {
    const { dialogo, voltar, confirmar, fechar } = await montar(true);
    esperarOperacaoEmCurso(dialogo, 'Aguarde o envio da decisão terminar.');
    expect(voltar.hasAttribute('disabled')).toBe(false);
    expect(voltar.getAttribute('aria-disabled')).toBe('true');
    expect(confirmar.getAttribute('aria-disabled')).toBe('true');
    expect(confirmar.getAttribute('aria-busy')).toBe('true');
    expect(voltar.getAttribute('aria-describedby')).toBe(fechar.getAttribute('aria-describedby'));
    expect(confirmar.getAttribute('aria-describedby')).toBe(
      fechar.getAttribute('aria-describedby'),
    );
  });

  it('impede o fechamento e a repetição durante o envio', async () => {
    const { fixture, dialogo, voltar, confirmar } = await montar(true);
    voltar.click();
    presente(dialogo.querySelector('dialog')).dispatchEvent(
      new Event('cancel', { cancelable: true }),
    );
    confirmar.click();
    fixture.detectChanges();
    expect(dialogo.querySelector('dialog')?.hasAttribute('open')).toBe(true);
    expect(dubles.api.aprovar).toHaveBeenCalledTimes(1);
  });

  it('permite voltar fora do envio sem atributos de operação', async () => {
    const { fixture, dialogo, voltar, confirmar, fechar } = await montar();
    for (const controle of [fechar, voltar, confirmar]) {
      for (const atributo of ['aria-disabled', 'aria-busy', 'aria-describedby']) {
        expect(controle.hasAttribute(atributo)).toBe(false);
      }
    }
    await clicar(fixture, voltar);
    expect(dialogo.querySelector('dialog')?.hasAttribute('open')).toBe(false);
  });
});
