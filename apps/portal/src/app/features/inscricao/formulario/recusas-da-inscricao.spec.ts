import type { CausaDeCampo, ProblemValidationError } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import { separarRecusas } from './recusas-da-inscricao';

const RECUSA_QUE_VEM_DA_1A = 'uniplus.selecao.inscricao.segunda_opcao_igual_a_primeira';
const causa = (field: string, code: string, message: string): CausaDeCampo => ({
  field,
  code,
  message,
});

const OFERTA_OBRIGATORIA = 'uniplus.selecao.inscricao.oferta_obrigatoria';
const SEM_MODALIDADE = 'uniplus.selecao.inscricao.nenhuma_modalidade';
const VARIAS_CAUSAS: readonly ProblemValidationError[] = [
  causa('ofertaCursoId', OFERTA_OBRIGATORIA, 'Escolha o curso.'),
  causa('ofertaCursoSegundaOpcaoId', RECUSA_QUE_VEM_DA_1A, 'A 2ª opção é a 1ª.'),
  causa('grupos.renda[0].valor', 'uniplus.validacao.obrigatorio', 'Informe a renda.'),
  { code: 'uniplus.selecao.periodo_encerrado', message: 'O período terminou.' },
  causa('ofertaCursoId', SEM_MODALIDADE, 'Este curso não tem vaga.'),
  causa('ofertaCursoSegundaOpcaoId', SEM_MODALIDADE, 'Sem vaga na 2ª.'),
];

describe('separarRecusas', () => {
  it('a recusa de um campo leva a mensagem da API, sem texto próprio do portal', () => {
    const { porCampo } = separarRecusas([
      causa('NOME', 'uniplus.selecao.inscricao.aceite_repetido', 'O aceite veio duas vezes.'),
    ]);

    expect(porCampo).toEqual([{ campo: 'NOME', mensagem: 'O aceite veio duas vezes.' }]);
  });

  it.each(['bairro', 'logradouro'])('preserva o campo da recusa de %s', (parte) => {
    const codigo = `uniplus.selecao.inscricao.endereco_${parte}_obrigatorio`;
    const recusas = separarRecusas([causa(`ENDERECO.${parte}`, codigo, 'Informe o campo.')]);
    expect(recusas.porCampo).toEqual([
      { campo: `ENDERECO.${parte}`, mensagem: 'Informe o campo.' },
    ]);
    expect(recusas.gerais).toEqual([]);
  });

  it('a recusa da 1ª opção de curso leva a mensagem da API e não entra nas de campo', () => {
    const recusas = separarRecusas([
      causa('ofertaCursoId', 'uniplus.selecao.inscricao.oferta_obrigatoria', 'Escolha o curso.'),
    ]);

    expect(recusas.daOferta).toBe('Escolha o curso.');
    expect(recusas.porCampo).toEqual([]);
  });

  it('a recusa da 2ª opção de curso leva a mensagem e o código da API', () => {
    const { daSegunda } = separarRecusas([
      causa(
        'ofertaCursoSegundaOpcaoId',
        'uniplus.selecao.inscricao.nenhuma_modalidade',
        'Sem vaga.',
      ),
    ]);

    expect(daSegunda).toEqual({
      mensagem: 'Sem vaga.',
      codigo: 'uniplus.selecao.inscricao.nenhuma_modalidade',
    });
  });

  it('sem recusa das opções de curso, nenhuma é devolvida', () => {
    expect(separarRecusas([])).toEqual({
      porCampo: [],
      daOferta: null,
      daSegunda: null,
      gerais: [],
    });
  });

  it('numa recusa com várias causas, todas aparecem: das duas opções, de campo e sem campo', () => {
    const recusas = separarRecusas(VARIAS_CAUSAS);

    expect(recusas).toEqual({
      porCampo: [{ campo: 'grupos.renda[0].valor', mensagem: 'Informe a renda.' }],
      daOferta: 'Escolha o curso. Este curso não tem vaga.',
      daSegunda: { mensagem: 'A 2ª opção é a 1ª. Sem vaga na 2ª.', codigo: SEM_MODALIDADE },
      gerais: ['O período terminou.'],
    });
  });

  it('a causa repetida da mesma opção de curso aparece uma vez só', () => {
    const repetida = causa('ofertaCursoId', OFERTA_OBRIGATORIA, 'Escolha o curso.');

    expect(separarRecusas([repetida, repetida]).daOferta).toBe('Escolha o curso.');
  });
});
