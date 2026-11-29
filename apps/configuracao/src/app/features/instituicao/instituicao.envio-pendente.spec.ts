import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CORPO_DO_PEDIDO_EM_PROCESSAMENTO,
  TITULO_DA_FALHA_DO_SERVIDOR,
  falhaDoServidorComCausa,
  reenviarDepoisDoProcessamento,
} from '../../shared/formulario/recusas.testing';
import {
  ESCRITA,
  ID,
  Pagina,
  montarPagina,
  problema,
  sucesso,
  unifesspa,
} from './instituicao.testing';

describe('InstituicaoPage — envio sem desfecho', () => {
  let p: Pagina;

  beforeEach(async () => {
    p = await montarPagina();
  });
  afterEach(() => p.http.verify());

  it('pedido em processamento: reabrir a instituição trava os dados e reenvia com a mesma chave', async () => {
    const reenvio = await reenviarDepoisDoProcessamento({
      abrir: () => p.abrirFormulario(),
      reabrir: () => p.abrirFormulario(),
      enviar: () => p.enviar(`${ESCRITA}/${ID}`),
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
    reenvio.reenvio.flush(...sucesso());
    await p.responderLeitura(unifesspa);
  });

  it('falha 503 com causa de campo não marca o campo e mostra o texto geral', async () => {
    await p.abrirFormulario();
    (await p.enviar(`${ESCRITA}/${ID}`)).flush(...problema(503, falhaDoServidorComCausa('Nome')));
    await p.propagar();

    expect(p.campo('nome').getAttribute('aria-invalid')).not.toBe('true');
    expect(p.elemento('ui-drawer ui-alert').textContent).toContain(TITULO_DA_FALHA_DO_SERVIDOR);
  });
});
