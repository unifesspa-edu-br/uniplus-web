import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CORPO_DO_PEDIDO_EM_PROCESSAMENTO,
  TITULO_DA_FALHA_DO_SERVIDOR,
  falhaDoServidorComCausa,
  reenviarDepoisDoProcessamento,
} from '../../shared/formulario/recusas.testing';
import {
  Pagina,
  criado,
  decreto,
  montarPagina,
  portaria,
  problema,
} from './base-legal-do-fada.testing';

describe('BaseLegalDoFadaPage — envio sem desfecho', () => {
  let p: Pagina;

  beforeEach(async () => {
    p = await montarPagina([portaria, decreto]);
  });
  afterEach(() => p.http.verify());

  it('pedido em processamento: reabrir o cadastro trava os dados e reenvia com a mesma chave', async () => {
    const reenvio = await reenviarDepoisDoProcessamento({
      abrir: () => p.abrirCadastro(),
      reabrir: async () => {
        p.novo().click();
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
    reenvio.reenvio.flush(...criado());
    await p.recarregarCom([portaria]);
  });

  it('falha 503 com causa de campo não marca o campo e mostra o texto geral', async () => {
    await p.abrirCadastro();
    (await p.enviar()).flush(...problema(503, falhaDoServidorComCausa('Identificacao')));
    await p.propagar();

    expect(p.campo('identificacao').getAttribute('aria-invalid')).not.toBe('true');
    expect(p.elemento('ui-drawer ui-alert').textContent).toContain(TITULO_DA_FALHA_DO_SERVIDOR);
  });

  it('com o envio pendente, a busca e a remoção de municípios ficam desabilitadas', async () => {
    await p.abrirCadastro();
    (await p.enviar()).flush(...problema(503, falhaDoServidorComCausa('Identificacao')));
    await p.propagar();

    const campo = p.elemento<HTMLInputElement>('cfg-campo-de-municipios input[role="combobox"]');
    expect(campo.disabled).toBe(true);
    const remover = p.elemento<HTMLButtonElement>('.cfg-municipio-selecionados button');
    expect(remover.disabled).toBe(true);
  });
});
