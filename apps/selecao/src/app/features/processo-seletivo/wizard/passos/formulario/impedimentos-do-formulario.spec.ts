import {
  REGRAS_INICIAIS,
  type Impedimento,
  type ItemDoFormulario,
} from '@uniplus/shared-inscricao/formulario';
import { describe, expect, it } from 'vitest';

import { camposComImpedimentoIncompleto, impedimentoCompleto } from './impedimentos-do-formulario';
import { itensParaEnvio } from './codigos-do-formulario';
import {
  formularioCom,
  inscricaoGravada,
  item,
  NENHUMA_EXIGENCIA,
} from './formulario-de-inscricao.testing';
import { problemasDoFormulario } from './problemas-do-formulario';

const CONDICAO = [[{ dado: 'PCD', operador: 'IGUAL', valor: 'true' }]];

function campoComImpedimento(
  quando: Impedimento['quando'],
  mensagem: string | null,
): ItemDoFormulario {
  return item('PCD', 2, 'S1', {
    regras: { ...REGRAS_INICIAIS, impedimento: { quando, mensagem } },
  });
}

const conteudoCom = (campo: ItemDoFormulario) =>
  inscricaoGravada({ itens: [item('NOME', 0, 'DADOS_BASICOS'), campo] });

describe('impedimento do campo sem condição ou sem mensagem', () => {
  it.each([
    ['sem mensagem', CONDICAO, ''],
    ['com mensagem só de espaços', CONDICAO, '   '],
    ['sem mensagem informada', CONDICAO, null],
    ['sem condição', [], 'Não é possível se inscrever.'],
    ['com a condição ausente', null, 'Não é possível se inscrever.'],
  ])('não monta o pedido de itens: %s', (_caso, quando, mensagem) => {
    const conteudo = conteudoCom(campoComImpedimento(quando, mensagem));

    expect(camposComImpedimentoIncompleto(conteudo)).toHaveLength(1);
    expect(itensParaEnvio(conteudo, conteudo, [])).toBeNull();
  });

  it('diz na lista do passo qual campo e qual formulário estão incompletos', () => {
    const formulario = formularioCom(conteudoCom(campoComImpedimento(CONDICAO, '')));

    const problemas = problemasDoFormulario(formulario, NENHUMA_EXIGENCIA, new Set());

    expect(problemas).toContainEqual(
      expect.stringContaining('impedimento sem a condição ou sem a mensagem'),
    );
    expect(problemas.join(' ')).toContain('PCD');
  });

  it('envia o impedimento completo exatamente como foi escrito', () => {
    const conteudo = conteudoCom(campoComImpedimento(CONDICAO, 'Não é possível se inscrever.'));

    const enviado = itensParaEnvio(conteudo, conteudo, []);

    expect(camposComImpedimentoIncompleto(conteudo)).toHaveLength(0);
    expect(enviado?.itens.find((campo) => campo.dadoCodigo === 'PCD')?.regras.impedimento).toEqual({
      quando: CONDICAO,
      mensagem: 'Não é possível se inscrever.',
    });
  });

  it('não devolve impedimento completo quando falta a mensagem', () => {
    expect(impedimentoCompleto({ quando: CONDICAO, mensagem: '' })).toBeNull();
  });
});
