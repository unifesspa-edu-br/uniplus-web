import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  PaginaDeCadastro,
  problema,
} from '../../shared/cadastro-em-teste/pagina-de-cadastro.testing';
import {
  TITULO_DA_FALHA_DO_SERVIDOR,
  falhaDoServidorComCausa,
  reenviarDepoisDoProcessamento,
} from '../../shared/formulario/recusas.testing';
import { RECURSOS, ESCRITA, type PaginaDeRecursos } from './recursos-acessibilidade.testing';

describe('Recursos de acessibilidade — envio sem desfecho', () => {
  let pagina: PaginaDeRecursos;

  beforeEach(async () => {
    pagina = await PaginaDeCadastro.montar(RECURSOS);
  });
  afterEach(() => pagina.controller.verify());

  it('pedido em processamento: reabrir o cadastro trava os dados e reenvia com a mesma chave', async () => {
    const reenvio = await reenviarDepoisDoProcessamento(pagina.passosDoReenvio(ESCRITA));

    expect(reenvio.segundaChave).toBe(reenvio.primeiraChave);
    expect(reenvio.reenvio.request.body).toEqual(reenvio.primeiroCorpo);
    expect(pagina.edicao.form.disabled).toBe(true);
    reenvio.reenvio.flush('id', { status: 201, statusText: 'Created' });
    await pagina.concluirRecarga();
  });

  it('falha 503 com causa de campo não marca o campo e mostra o texto geral', async () => {
    const { code, title, errors } = falhaDoServidorComCausa('Nome');
    await pagina.preencher();
    await pagina.enviar();
    pagina.controller.expectOne(ESCRITA).flush(...problema(503, code, title, errors));
    await pagina.aguardarFoco();

    expect(pagina.campo('nome').getAttribute('aria-invalid')).toBeNull();
    expect(pagina.edicao.erro()).toBe(TITULO_DA_FALHA_DO_SERVIDOR);
  });
});
