import { gerarCpfFicticio } from '@uniplus/shared-testing';
import { describe, expect, it } from 'vitest';
import {
  type FormularioApresentadoDoProcessoDto,
  TipoDeCampoCodigo,
} from '@uniplus/shared-data/selecao';

import {
  FORMULARIO_DE_INSCRICAO_MOCK,
  campoColetado,
  comFormulario,
} from './inscricao-do-candidato.testing';
import { respostasFixasDaConta } from './respostas-da-conta';

/** Fernanda Drumond, persona fictícia do portal de documentação. */
const CPF_DA_PERSONA = gerarCpfFicticio();
const NOME_DA_PERSONA = 'Fernanda Laura Nicole Drumond';

const formularioQueColeta = (...fatos: string[]): FormularioApresentadoDoProcessoDto =>
  comFormulario(FORMULARIO_DE_INSCRICAO_MOCK, {
    coleta: {
      itens: fatos.map((fato, ordem) =>
        campoColetado(fato, fato, TipoDeCampoCodigo.TEXTO, { ordem }),
      ),
      grupos: [],
    },
  });

describe('respostasFixasDaConta: o que a conta fixa e o que o formulário coleta', () => {
  const todos = formularioQueColeta('NOME', 'NOME_SOCIAL', 'CPF');

  it('sem formulário carregado, nada é fixado', () => {
    expect(respostasFixasDaConta({ cpf: CPF_DA_PERSONA }, null)).toEqual({});
  });

  it('sem conta, nada é fixado além do nome social vazio e travado', () => {
    expect(respostasFixasDaConta(null, todos)).toEqual({
      NOME_SOCIAL: { valor: null, exibicao: '' },
      CPF: { valor: null, exibicao: '' },
    });
  });

  it('fixa o nome civil sem os espaços das pontas', () => {
    const fixas = respostasFixasDaConta({ cpf: '', nomeCivil: `  ${NOME_DA_PERSONA}  ` }, todos);

    expect(fixas['NOME']).toEqual({ valor: NOME_DA_PERSONA, exibicao: NOME_DA_PERSONA });
  });

  it('não fixa o nome civil em branco', () => {
    const fixas = respostasFixasDaConta({ cpf: CPF_DA_PERSONA, nomeCivil: '   ' }, todos);

    expect(fixas).not.toHaveProperty('NOME');
  });

  it('fixa o nome social da conta sem os espaços das pontas', () => {
    const fixas = respostasFixasDaConta({ cpf: '', nomeSocial: ' Fernanda ' }, todos);

    expect(fixas['NOME_SOCIAL']).toEqual({ valor: 'Fernanda', exibicao: 'Fernanda' });
  });

  it('a conta sem nome social fixa o campo vazio, com valor nulo', () => {
    const fixas = respostasFixasDaConta({ cpf: '', nomeSocial: '  ' }, todos);

    expect(fixas['NOME_SOCIAL']).toEqual({ valor: null, exibicao: '' });
  });

  it('fixa o CPF só com dígitos e mascarado', () => {
    const fixas = respostasFixasDaConta({ cpf: CPF_DA_PERSONA }, todos);

    expect(fixas['CPF']).toEqual({
      valor: CPF_DA_PERSONA,
      exibicao: `***.${CPF_DA_PERSONA.slice(3, 6)}.${CPF_DA_PERSONA.slice(6, 9)}-**`,
    });
  });

  it('não fixa o CPF que não é válido', () => {
    expect(respostasFixasDaConta({ cpf: '11111111111' }, todos)['CPF']?.valor).toBeNull();
    expect(respostasFixasDaConta({ cpf: '' }, todos)['CPF']?.valor).toBeNull();
    expect(respostasFixasDaConta({ cpf: '***.999.999-**' }, todos)['CPF']?.valor).toBeNull();
    expect(respostasFixasDaConta({ cpf: `x${CPF_DA_PERSONA}` }, todos)['CPF']?.valor).toBeNull();
  });

  it('só entram as respostas dos fatos que o formulário coleta', () => {
    const conta = { cpf: CPF_DA_PERSONA, nomeCivil: NOME_DA_PERSONA, nomeSocial: 'Fernanda' };

    expect(Object.keys(respostasFixasDaConta(conta, formularioQueColeta('CPF')))).toEqual(['CPF']);
    expect(Object.keys(respostasFixasDaConta(conta, formularioQueColeta('NOME')))).toEqual([
      'NOME',
    ]);
    expect(respostasFixasDaConta(conta, formularioQueColeta('DATA_NASCIMENTO'))).toEqual({});
  });
});
