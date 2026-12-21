import { esperarOperacaoEmCurso, ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CORPO_DO_PEDIDO_EM_PROCESSAMENTO,
  TITULO_DA_FALHA_DO_SERVIDOR,
  falhaDoServidorComCausa,
  reenviarDepoisDoProcessamento,
} from '../../shared/formulario/recusas.testing';
import {
  DIA_ESTADUAL,
  LEITURA,
  PaginaDoDetalhe,
  calendarioCom,
  montarDetalhe,
  problema,
} from './calendario-dias-uteis.testing';

describe('CalendarioDiasUteisDetalhePage — envio sem desfecho', () => {
  let p: PaginaDoDetalhe;

  beforeEach(async () => {
    ligarRelogioControlado();
    p = await montarDetalhe([DIA_ESTADUAL]);
  });
  afterEach(() => {
    vi.useRealTimers();
    p.http.verify();
  });

  const alerta = (): string =>
    p.fixture.nativeElement.querySelector('cfg-dia-nao-util-dialogo ui-alert')?.textContent ?? '';

  async function preencher(): Promise<void> {
    await p.abrirCadastro();
    p.escrever(p.campo('descricao') as HTMLTextAreaElement, 'Data nova');
    await p.propagar();
  }

  function botoes() {
    const raiz = p.dialogo();
    const fechar = p.elemento<HTMLButtonElement>('cfg-dia-nao-util-dialogo [aria-label="Fechar"]');
    const cancelar = p.elemento<HTMLButtonElement>(
      'cfg-dia-nao-util-dialogo .uni-dialog__footer .btn--tertiary',
    );
    return { raiz, fechar, cancelar, principal: p.salvar() };
  }

  it('associa os botões à inclusão em andamento', async () => {
    await preencher();
    const pedido = await p.enviar();
    const { raiz, fechar, cancelar, principal } = botoes();
    esperarOperacaoEmCurso(raiz, 'Aguarde a inclusão do feriado terminar.');
    expect(cancelar.hasAttribute('disabled')).toBe(false);
    for (const botao of [cancelar, principal]) {
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      expect(botao.getAttribute('aria-describedby')).toBe(fechar.getAttribute('aria-describedby'));
    }
    expect(principal.getAttribute('aria-busy')).toBe('true');
    pedido.flush(...problema(500));
    await p.propagar();
  });

  it('recusa cancelar, Esc e novo envio durante a inclusão', async () => {
    await preencher();
    const pedido = await p.enviar();
    const { raiz, cancelar, principal } = botoes();
    cancelar.click();
    raiz.dispatchEvent(new Event('cancel', { cancelable: true }));
    principal.click();
    await p.propagar();
    expect(raiz.open).toBe(true);
    p.http.expectNone(pedido.request.url);
    pedido.flush(...problema(500));
    await p.propagar();
  });

  it('permite cancelar fora da inclusão sem atributos de operação', async () => {
    await preencher();
    const { raiz, fechar, cancelar, principal } = botoes();
    for (const botao of [fechar, cancelar, principal]) {
      for (const atributo of ['aria-disabled', 'aria-busy', 'aria-describedby']) {
        expect(botao.hasAttribute(atributo)).toBe(false);
      }
    }
    cancelar.click();
    await p.propagar();
    expect(raiz.open).toBe(false);
  });

  it('pedido em processamento: reabrir o mesmo dia trava os dados e reenvia com a mesma chave', async () => {
    const reenvio = await reenviarDepoisDoProcessamento({
      abrir: preencher,
      reabrir: async () => {
        p.edicao.abrirCadastro();
        await p.propagar();
      },
      enviar: () => p.enviar(),
      responderEmProcessamento: async (req) => {
        req.flush(...problema(409, CORPO_DO_PEDIDO_EM_PROCESSAMENTO));
        await p.propagar();
      },
      fechar: async () => {
        p.edicao.fechar();
        await p.propagar();
      },
    });

    expect(reenvio.segundaChave).toBe(reenvio.primeiraChave);
    expect(reenvio.reenvio.request.body).toEqual(reenvio.primeiroCorpo);
    expect(p.edicao.form.disabled).toBe(true);
    reenvio.reenvio.flush(calendarioCom([DIA_ESTADUAL]));
    await p.propagar();
    p.http.expectOne(LEITURA).flush(calendarioCom([DIA_ESTADUAL]));
  });

  it('falha 503 com causa de campo não marca o campo e mostra o texto geral', async () => {
    await preencher();
    (await p.enviar()).flush(...problema(503, falhaDoServidorComCausa('item.descricao')));
    await p.propagar();

    expect(p.campo('descricao').getAttribute('aria-invalid')).not.toBe('true');
    expect(alerta()).toContain(TITULO_DA_FALHA_DO_SERVIDOR);
  });
});
