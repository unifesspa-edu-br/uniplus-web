import { beforeEach, describe, expect, it } from 'vitest';

import { prepararClassificacaoLocal, montarEliminacao } from '../eliminacao/eliminacao.testing';
import { recusarGravacao } from '../classificacao/recusa-da-gravacao.testing';
import { montarFormulaNoEditorDaEliminacao } from './formula.gravacao.testing';
import type { FormulaPassoComponent } from './formula.component';

describe('recusa sem mensagem na gravação da Fórmula', () => {
  montarEliminacao();
  let formula: FormulaPassoComponent;

  beforeEach(() => {
    formula = montarFormulaNoEditorDaEliminacao().formula;
    prepararClassificacaoLocal();
  });

  it.each([
    ['baseadoEmEnem', '', 'Classificação baseada em provas e notas do ENEM'],
    ['regraCalculoCodigo', '   ', 'Regra de cálculo'],
  ])(
    'usa o título com o nome do controle %s quando a mensagem está vazia',
    async (campo, mensagem, rotulo) => {
      const gravacao = formula.persistir();
      recusarGravacao({
        title: 'Não foi possível gravar.',
        code: 'uniplus.validacao',
        errors: [{ field: campo, code: 'codigo.desconhecido', message: mensagem }],
      });

      expect((await gravacao).messages).toEqual([
        `${rotulo}: Não foi possível gravar. (código codigo.desconhecido)`,
      ]);
    },
  );
});
