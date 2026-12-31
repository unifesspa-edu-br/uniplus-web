import { beforeEach, describe, expect, it } from 'vitest';
import {
  atualizar,
  botao,
  carregar,
  clicar,
  comParecer,
  configurarTela,
  fecharLeitura,
  inscricaoFavoravel,
  lerParecer,
  parecerRelido,
  pedidoDaLeitura,
  pedidoVivoDaLista,
  recusar,
  responderLista,
  responderSituacao,
  situacaoDe,
  texto,
  textoDaLeitura,
  type TelaDeTeste,
} from './parecer-da-classificacao.testing';

const COM_PARECER = comParecer(inscricaoFavoravel('001'), 'VALE');
const CALCULO_NOVO = situacaoDe({
  calculo: { id: 'calculo-2', numeroDoCalculo: 2, calculadoEm: '2026-12-23T13:00:00Z' },
});

async function recusarLeitura(status: number, codigo: string): Promise<TelaDeTeste> {
  const tela = await carregar([COM_PARECER]);
  await lerParecer(tela);
  recusar(pedidoDaLeitura(tela), status, codigo);
  await atualizar(tela);
  return tela;
}

describe('parecer da classificação: leitura que a API recusa ou não responde', () => {
  beforeEach(() => configurarTela());

  it('na falha, oferece tentar de novo e mostra o parecer que chegar', async () => {
    const tela = await recusarLeitura(503, 'uniplus.indisponivel');
    expect(textoDaLeitura(tela)).toContain('Não foi possível carregar');

    await clicar(tela, 'Tentar novamente');
    pedidoDaLeitura(tela).flush(parecerRelido({}, 'Texto lido na segunda tentativa.'));
    await atualizar(tela);

    expect(textoDaLeitura(tela)).toContain('Texto lido na segunda tentativa.');
  });

  it('com o cálculo substituído, explica e lê de novo a situação e a lista', async () => {
    const tela = await recusarLeitura(409, 'uniplus.selecao.classificacao.calculo_substituido');

    expect(textoDaLeitura(tela)).toContain('A lista mudou');
    expect(textoDaLeitura(tela)).toContain('A classificação foi calculada de novo.');
    await responderSituacao(tela, [CALCULO_NOVO]);
    expect(pedidoVivoDaLista(tela).request.params.get('calculoId')).toBe('calculo-2');
  });

  it.each(['configuracao_mudou', 'designacao_mudou'])(
    'com a recusa %s, orienta no diálogo a atualizar a lista, e a ação fica na tela ao fechar',
    async (codigo) => {
      const tela = await recusarLeitura(409, `uniplus.selecao.ato_da_banca.${codigo}`);

      expect(textoDaLeitura(tela)).toContain('Feche este diálogo e atualize a lista');
      expect(textoDaLeitura(tela)).not.toContain('Tentar novamente');

      await fecharLeitura(tela);
      expect(botao(tela, 'Atualizar lista')).toBeTruthy();
      expect(texto(tela)).toContain('Atualize a lista para continuar.');
    },
  );

  it('com o acesso recusado, confere de novo o acesso e a lista', async () => {
    const tela = await recusarLeitura(403, 'uniplus.acesso.negado');

    expect(textoDaLeitura(tela)).toContain('Você não tem acesso a esta consulta');
    await atualizar(tela);
    await responderSituacao(tela);
    await responderLista(tela, [COM_PARECER]);
  });

  it('diz que não encontrou a inscrição fora do alcance da banca', async () => {
    const tela = await recusarLeitura(404, 'uniplus.recurso.nao_encontrado');

    expect(textoDaLeitura(tela)).toContain('Inscrição não encontrada');
    await atualizar(tela);
    await responderSituacao(tela);
    await responderLista(tela, [COM_PARECER]);
  });
});
