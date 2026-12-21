import { describe, expect, it } from 'vitest';

import { NOME_DO_PASSO_DA_FORMULA } from '../../processo-seletivo.data';

import {
  componente,
  montarEliminacao,
  prepararClassificacaoLocal,
  store,
} from '../eliminacao/eliminacao.testing';
import { recusarGravacao } from './recusa-da-gravacao.testing';

const CODIGO_DAS_CASAS =
  'uniplus.selecao.configuracao_classificacao.casas_arredondamento_obrigatorio';
const TEXTO_GENERICO = 'O servidor recusou as casas de arredondamento. Confira o valor informado.';

const naFormula = (campo: string, recusa: string) =>
  `${campo}, no passo ${NOME_DO_PASSO_DA_FORMULA}: ${recusa}`;

describe('recusa das casas de arredondamento na gravação da classificação', () => {
  montarEliminacao();

  async function recusar(...mensagens: string[]) {
    prepararClassificacaoLocal();
    const gravacao = componente.persistir();
    recusarGravacao({
      title: 'Título genérico da raiz.',
      code: 'uniplus.selecao.validacao',
      errors: mensagens.map((message) => ({
        field: 'casasArredondamento',
        code: CODIGO_DAS_CASAS,
        message,
      })),
    });
    return gravacao;
  }

  it('guarda a mensagem da API para o campo das casas e a nomeia no resumo da Eliminação, sem o título', async () => {
    const resultado = await recusar('Mensagem inventada sobre as casas.');

    expect(resultado.messages).toEqual([
      naFormula(
        'Casas decimais',
        `Mensagem inventada sobre as casas. (código ${CODIGO_DAS_CASAS})`,
      ),
    ]);
    expect(store.classificacao.recusaDasCasasArredondamento()).toBe(
      'Mensagem inventada sobre as casas.',
    );
  });

  it('junta no campo todas as causas das casas', async () => {
    await recusar('Primeira das casas.', 'Segunda das casas.');

    expect(store.classificacao.recusaDasCasasArredondamento()).toBe(
      'Primeira das casas. Segunda das casas.',
    );
  });

  it.each(['redação nova, sem maiúscula nem ponto', 'Outra redação, com ponto final.'])(
    'guarda a redação da API sem alterar a letra inicial nem a pontuação: %s',
    async (mensagem) => {
      await recusar(mensagem);

      expect(store.classificacao.recusaDasCasasArredondamento()).toBe(mensagem);
    },
  );

  it.each(['', '   '])(
    'sem mensagem, guarda o texto genérico sem valor digitado: "%s"',
    async (mensagem) => {
      await recusar(mensagem);

      expect(store.classificacao.recusaDasCasasArredondamento()).toBe(TEXTO_GENERICO);
    },
  );

  it('o reenvio tira a recusa das casas', async () => {
    await recusar('Recusa anterior.');
    expect(store.classificacao.recusaDasCasasArredondamento()).toBe('Recusa anterior.');

    const reenvio = componente.persistir();
    expect(store.classificacao.recusaDasCasasArredondamento()).toBeNull();
    recusarGravacao({ title: 'Outra.', code: 'uniplus.selecao.validacao', errors: [] });
    await reenvio;
  });
});
