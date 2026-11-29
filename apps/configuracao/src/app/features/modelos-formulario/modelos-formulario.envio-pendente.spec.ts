import { TestRequest } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CORPO_DO_PEDIDO_EM_PROCESSAMENTO,
  TITULO_DA_FALHA_DO_SERVIDOR,
  falhaDoServidorComCausa,
  reenviarDepoisDoProcessamento,
} from '../../shared/formulario/recusas.testing';
import { PROBLEMA, PaginaDosModelos, URL } from './modelos-formulario.escritas.testing';

describe('ModelosFormularioPage — envio sem desfecho', () => {
  const pagina = new PaginaDosModelos();

  beforeEach(async () => {
    await pagina.montar();
    await pagina.carregar();
  });
  afterEach(() => pagina.desmontar());

  async function enviar(): Promise<TestRequest> {
    pagina.enviar();
    await pagina.propagar();
    return pagina.controller.expectOne(URL);
  }

  async function responder(req: TestRequest, status: number, corpo: object): Promise<void> {
    req.flush(JSON.stringify({ status, ...corpo }), {
      status,
      statusText: 'Erro',
      headers: PROBLEMA,
    });
    await pagina.propagar();
    await pagina.propagar();
  }

  async function reabrir(): Promise<void> {
    pagina.elemento<HTMLButtonElement>('.panel-head .btn--primary').click();
    await pagina.propagar();
  }

  it('pedido em processamento: reabrir a criação trava os dados e reenvia com a mesma chave', async () => {
    const reenvio = await reenviarDepoisDoProcessamento({
      abrir: () => pagina.preencher(),
      reabrir,
      enviar,
      responderEmProcessamento: (req) => responder(req, 409, CORPO_DO_PEDIDO_EM_PROCESSAMENTO),
      fechar: async () => {
        pagina.edicao.fechar(false);
        await pagina.propagar();
      },
    });

    expect(reenvio.segundaChave).toBe(reenvio.primeiraChave);
    expect(reenvio.reenvio.request.body).toEqual(reenvio.primeiroCorpo);
    expect(pagina.edicao.form.disabled).toBe(true);
    await responder(reenvio.reenvio, 503, { title: TITULO_DA_FALHA_DO_SERVIDOR });
  });

  it('falha 503 com causa de campo não marca o campo e mostra o texto geral', async () => {
    await pagina.preencher();
    await responder(await enviar(), 503, falhaDoServidorComCausa('Nome'));

    expect(pagina.nomeDoCampo().getAttribute('aria-invalid')).not.toBe('true');
    expect(pagina.elemento('ui-alert[variant="danger"]').textContent).toContain(
      TITULO_DA_FALHA_DO_SERVIDOR,
    );
  });
});
