import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CORPO_DO_PEDIDO_EM_PROCESSAMENTO,
  TITULO_DA_FALHA_DO_SERVIDOR,
  falhaDoServidorComCausa,
  reenviarDepoisDoProcessamento,
} from '../../shared/formulario/recusas.testing';
import {
  banca,
  montarPaginaDeRecusas,
  problema,
  sucesso,
  type PaginaDeRecusas,
} from './tipos-banca.recusas.testing';

describe('TiposBancaPage — envio sem desfecho', () => {
  let p: PaginaDeRecusas;

  beforeEach(async () => {
    p = await montarPaginaDeRecusas();
  });
  afterEach(() => p.verificar());

  it('pedido em processamento: reabrir a banca trava os dados e reenvia com a mesma chave', async () => {
    const reenvio = await reenviarDepoisDoProcessamento({
      abrir: () => p.abrirEdicao(),
      reabrir: () => p.abrirEdicao(),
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
    reenvio.reenvio.flush(...sucesso());
    await p.recarregarCom([banca]);
  });

  it('falha 503 com causa de campo não marca o campo e mostra o texto geral', async () => {
    await p.abrirEdicao();
    (await p.enviar()).flush(...problema(503, falhaDoServidorComCausa('Nome')));
    await p.propagar();

    expect(p.edicao.form.controls.nome.errors).toBeNull();
    expect(p.elemento('ui-drawer ui-alert').textContent).toContain(TITULO_DA_FALHA_DO_SERVIDOR);
  });
});
