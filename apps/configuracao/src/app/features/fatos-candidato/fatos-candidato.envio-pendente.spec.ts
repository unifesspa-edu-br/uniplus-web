import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  CORPO_DO_PEDIDO_EM_PROCESSAMENTO,
  TITULO_DA_FALHA_DO_SERVIDOR,
  falhaDoServidorComCausa,
  mensagensDoControle,
  reenviarDepoisDoProcessamento,
} from '../../shared/formulario/recusas.testing';
import { ConducaoDaCriacao } from './fatos-candidato.criacao.testing';
import {
  LISTA,
  Pagina,
  compilarPaginaUmaVez,
  montarPagina,
  problema,
} from './fatos-candidato.testing';

describe('FatosCandidatoPage — criação sem desfecho', () => {
  beforeAll(compilarPaginaUmaVez);
  let p: Pagina;
  afterEach(() => {
    p.atenderApoios();
    p.atenderPendencias();
    p.http.verify();
  });
  const { abrirDerivado, criar, entregar } = new ConducaoDaCriacao(() => p);

  async function enviar() {
    await criar();
    return p.http.expectOne(`${LISTA}/derivados`);
  }

  it('pedido em processamento: reabrir a criação trava os dados e reenvia com a mesma chave', async () => {
    p = await montarPagina([]);
    const reenvio = await reenviarDepoisDoProcessamento({
      abrir: abrirDerivado,
      reabrir: () => p.abrirCriacao(),
      enviar,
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
    await entregar(reenvio.reenvio);
  });

  it('falha 503 com causa de campo não marca o campo e mostra o texto geral', async () => {
    p = await montarPagina([]);
    await abrirDerivado();
    (await enviar()).flush(...problema(503, falhaDoServidorComCausa('Nome')));
    await p.propagar();

    expect(mensagensDoControle(p.edicao.form.controls.nome)).toEqual([]);
    expect(p.edicao.erro()).toBe(TITULO_DA_FALHA_DO_SERVIDOR);
  });
});
