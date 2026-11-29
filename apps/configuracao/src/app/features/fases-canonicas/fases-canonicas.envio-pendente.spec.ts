import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CORPO_DO_PEDIDO_EM_PROCESSAMENTO,
  TITULO_DA_FALHA_DO_SERVIDOR,
  falhaDoServidorComCausa,
  reenviarDepoisDoProcessamento,
} from '../../shared/formulario/recusas.testing';
import {
  ESCRITA,
  abrirEdicao,
  botaoSalvar,
  concluirRecarga,
  elemento,
  montarPaginaComFase,
  problema,
  propagarRenderizando,
} from './fases-canonicas.escritas.testing';
import { CenaDaPagina, URL_DAS_UNIDADES } from './fases-canonicas.testing';

describe('FasesCanonicasPage — envio sem desfecho', () => {
  let cena: CenaDaPagina;

  beforeEach(async () => {
    cena = await montarPaginaComFase();
  });
  afterEach(() => cena.controller.verify());

  const abrir = async (): Promise<void> => {
    await abrirEdicao(cena);
    cena.controller.match((r) => r.url === URL_DAS_UNIDADES).forEach((r) => r.flush([]));
  };
  const enviar = async () => {
    botaoSalvar(cena).click();
    return cena.controller.expectOne(ESCRITA);
  };

  it('pedido em processamento: reabrir a fase trava os dados e reenvia com a mesma chave', async () => {
    const reenvio = await reenviarDepoisDoProcessamento({
      abrir,
      reabrir: abrir,
      enviar,
      responderEmProcessamento: async (req) => {
        req.flush(...problema(409, CORPO_DO_PEDIDO_EM_PROCESSAMENTO));
        await propagarRenderizando(cena);
      },
      fechar: async () => {
        cena.edicao.fechar();
        await propagarRenderizando(cena);
      },
    });

    expect(reenvio.segundaChave).toBe(reenvio.primeiraChave);
    expect(reenvio.reenvio.request.body).toEqual(reenvio.primeiroCorpo);
    expect(cena.edicao.form.disabled).toBe(true);
    reenvio.reenvio.flush(null, { status: 204, statusText: 'No Content' });
    await concluirRecarga(cena);
  });

  it('falha 503 com causa de campo não marca o campo e mostra o texto geral', async () => {
    await abrir();
    (await enviar()).flush(...problema(503, falhaDoServidorComCausa('Nome')));
    await propagarRenderizando(cena);

    expect(elemento(cena, 'input[formcontrolname="nome"]').getAttribute('aria-invalid')).toBeNull();
    expect(cena.edicao.erro()).toBe(TITULO_DA_FALHA_DO_SERVIDOR);
  });
});
