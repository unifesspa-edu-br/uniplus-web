import { SituacaoDoResultadoPreliminarCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import {
  ENDERECO_DA_LISTA,
  PREVISTOS,
  RESULTADOS,
  abrirResultadoPreliminar,
  resultadoDaChamada,
} from '../resultado-preliminar.testing';

async function abrirComResultados(resultados: object) {
  const tela = await abrirResultadoPreliminar(ENDERECO_DA_LISTA);
  await tela.responder(PREVISTOS, { nomeDoProcesso: 'Processo seletivo 2027', fases: [] });
  await tela.responder(RESULTADOS, resultados);
  return tela;
}

describe('ResultadosPreliminaresPage', () => {
  it('mostra separados os dois resultados da mesma chamada, cada um com a sua conferência', async () => {
    const outro = { produtoId: 'produto-2', nome: 'Resultado preliminar da heteroidentificação' };
    const tela = await abrirComResultados([
      resultadoDaChamada(),
      resultadoDaChamada({
        produto: outro,
        situacao: { codigo: SituacaoDoResultadoPreliminarCodigo.PUBLICADO, rotulo: 'Publicado' },
      }),
    ]);

    const enderecos = [...tela.raiz().querySelectorAll('tbody a')].map((a) =>
      a.getAttribute('href'),
    );
    expect(enderecos).toEqual([
      `${ENDERECO_DA_LISTA}/fases/fase-1/chamadas/chamada-1/produtos/produto-1`,
      `${ENDERECO_DA_LISTA}/fases/fase-1/chamadas/chamada-1/produtos/produto-2`,
    ]);
    expect(tela.texto()).toContain('Em avaliação');
    expect(tela.texto()).toContain('Publicado');
  });

  it('dá a cada link um nome que diz o resultado, a chamada e a fase', async () => {
    const tela = await abrirComResultados([resultadoDaChamada()]);

    expect(tela.raiz().querySelector('tbody a')?.getAttribute('aria-label')).toBe(
      'Conferir Resultado preliminar da habilitação da 1ª chamada, fase Habilitação',
    );
  });

  it('diz que não há chamada quando a lista vem vazia', async () => {
    const tela = await abrirComResultados([]);

    expect(tela.texto()).toContain('Nenhuma chamada com resultado preliminar');
    expect(tela.raiz().querySelector('table')).toBeNull();
  });

  it('ao entrar outra conta, tira as chamadas da tela e consulta de novo', async () => {
    const tela = await abrirComResultados([resultadoDaChamada()]);

    await tela.entrarComOutraConta();

    expect(tela.raiz().querySelector('table')).toBeNull();
    await tela.responder(RESULTADOS, []);
    expect(tela.texto()).toContain('Nenhuma chamada com resultado preliminar');
  });

  it('não mostra a tabela quando a API não reconhece o acesso', async () => {
    const tela = await abrirResultadoPreliminar(ENDERECO_DA_LISTA);
    await tela.responder(PREVISTOS, { nomeDoProcesso: 'Processo seletivo 2027', fases: [] });
    await tela.responder(RESULTADOS, { title: 'Não encontrado', status: 404 }, { status: 404 });

    expect(tela.texto()).toContain('Processo seletivo não encontrado ou sem permissão');
    expect(tela.raiz().querySelector('table')).toBeNull();
  });
});
