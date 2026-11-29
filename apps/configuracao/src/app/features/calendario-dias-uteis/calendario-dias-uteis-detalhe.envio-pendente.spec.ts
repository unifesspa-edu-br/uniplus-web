import { ligarRelogioControlado } from '@uniplus/shared-testing';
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
