import { TestRequest } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CORPO_DO_PEDIDO_EM_PROCESSAMENTO,
  TITULO_DA_FALHA_DO_SERVIDOR,
  falhaDoServidorComCausa,
  reenviarDepoisDoProcessamento,
} from '../../shared/formulario/recusas.testing';
import {
  CAMPI,
  ESCRITA,
  LOCAL_DE_TESTE,
  PaginaDeLocais,
  abrirCadastroPreenchido,
  carregarLista,
  clicarEmNovoLocal,
  montarPaginaComListaCarregada,
} from './locais-oferta.pagina.testing';

describe('Locais de oferta — envio sem desfecho', () => {
  let pagina: PaginaDeLocais;

  beforeEach(async () => {
    pagina = await montarPaginaComListaCarregada();
  });
  afterEach(() => pagina.controller.verify());

  const responder = (requisicao: TestRequest, status: number, corpo: object): void =>
    requisicao.flush(JSON.stringify({ type: 'about:blank', status, ...corpo }), {
      status,
      statusText: 'Erro',
      headers: { 'content-type': 'application/problem+json' },
    });
  const enviar = async (): Promise<TestRequest> => {
    pagina.edicao.salvar();
    await pagina.propagar();
    return pagina.controller.expectOne(ESCRITA);
  };

  it('pedido em processamento: reabrir o cadastro trava os dados e reenvia com a mesma chave', async () => {
    const reenvio = await reenviarDepoisDoProcessamento({
      abrir: () => abrirCadastroPreenchido(pagina),
      reabrir: async () => {
        clicarEmNovoLocal(pagina);
        await pagina.propagar();
        pagina.controller.match((r) => r.url === CAMPI).forEach((r) => r.flush([]));
      },
      enviar,
      responderEmProcessamento: async (req) => {
        responder(req, 409, CORPO_DO_PEDIDO_EM_PROCESSAMENTO);
        await pagina.propagar();
      },
      fechar: async () => {
        pagina.edicao.fechar();
        await pagina.propagar();
      },
    });

    expect(reenvio.segundaChave).toBe(reenvio.primeiraChave);
    expect(reenvio.reenvio.request.body).toEqual(reenvio.primeiroCorpo);
    expect(pagina.edicao.form.disabled).toBe(true);
    reenvio.reenvio.flush('id', { status: 201, statusText: 'Created' });
    await pagina.propagar();
    await carregarLista(pagina, [LOCAL_DE_TESTE]);
  });

  it('falha 503 com causa de campo não marca o campo e mostra o texto geral', async () => {
    await abrirCadastroPreenchido(pagina);
    responder(await enviar(), 503, falhaDoServidorComCausa('CodigoEmec'));
    await pagina.propagar();

    expect(pagina.edicao.form.controls.codigoEmec.errors).toBeNull();
    expect(pagina.edicao.formError()).toBe(TITULO_DA_FALHA_DO_SERVIDOR);
  });
});
