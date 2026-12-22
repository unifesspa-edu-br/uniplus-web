import { describe, expect, it } from 'vitest';
import {
  CampoDaTurma,
  ValoresDaTurma,
  criarFormularioDeTurma,
  dadosDaTurma,
  dicaDoTotalDeVagas,
  erroDoCampoDaTurma,
  valoresDaTurma,
  valoresEmBrancoDaTurma,
} from './turma-de-ingresso-form';
import { PRIMEIRA_TURMA } from './turmas-de-ingresso.testing';

const PREENCHIDA: ValoresDaTurma = valoresDaTurma(PRIMEIRA_TURMA);

/** A mensagem do campo com o valor dado, como a pessoa a veria depois de sair dele. */
function erroCom(campo: CampoDaTurma, valor: string): string | null {
  const form = criarFormularioDeTurma();
  form.controls[campo].setValue(valor);
  form.controls[campo].markAsTouched();
  return erroDoCampoDaTurma(form, campo);
}

describe('formulário da turma de ingresso', () => {
  it.each<[CampoDaTurma, string]>([
    ['numero', '1'],
    ['numero', '99'],
    ['anoDeIngresso', '2000'],
    ['anoDeIngresso', '2100'],
    ['periodoDeIngresso', '1'],
    ['periodoDeIngresso', '4'],
    ['totalDeVagas', '1'],
    ['nome', 'a'.repeat(200)],
    ['identificadorDoCurriculoNoSistemaAcademico', 'a'.repeat(50)],
  ])('aceita %s no limite: %s', (campo, valor) => {
    expect(erroCom(campo, valor)).toBeNull();
  });

  it.each<[CampoDaTurma, string, string]>([
    ['numero', '0', 'Informe um número inteiro de 1 a 99.'],
    ['numero', '100', 'Informe um número inteiro de 1 a 99.'],
    ['numero', '1,5', 'Informe um número inteiro de 1 a 99.'],
    ['numero', '   ', 'Informe um número inteiro de 1 a 99.'],
    ['anoDeIngresso', '1999', 'Informe um ano de 2000 a 2100.'],
    ['anoDeIngresso', '2101', 'Informe um ano de 2000 a 2100.'],
    ['periodoDeIngresso', '0', 'Selecione um dos quatro períodos.'],
    ['periodoDeIngresso', '5', 'Selecione um dos quatro períodos.'],
    ['totalDeVagas', '0', 'Informe um número inteiro de vagas, no mínimo 1.'],
    ['totalDeVagas', '-3', 'Informe um número inteiro de vagas, no mínimo 1.'],
    ['totalDeVagas', '15.5', 'Informe um número inteiro de vagas, no mínimo 1.'],
    ['numero', '', 'Campo obrigatório.'],
    ['nome', '   ', 'Campo obrigatório.'],
    ['nome', 'a'.repeat(201), 'Informe no máximo 200 caracteres.'],
    ['identificadorDoCurriculoNoSistemaAcademico', '  ', 'Campo obrigatório.'],
    [
      'identificadorDoCurriculoNoSistemaAcademico',
      'a'.repeat(51),
      'Informe no máximo 50 caracteres.',
    ],
  ])('recusa %s com o valor "%s"', (campo, valor, mensagem) => {
    expect(erroCom(campo, valor)).toBe(mensagem);
  });

  it('envia os números como números e os textos sem espaços nas pontas', () => {
    const dados = dadosDaTurma({
      ...PREENCHIDA,
      nome: '  Medicina 2027 — turma 1 ',
      identificadorDoCurriculoNoSistemaAcademico: ' 6412 ',
    });

    expect(dados).toEqual({
      numero: 1,
      nome: 'Medicina 2027 — turma 1',
      anoDeIngresso: 2027,
      periodoDeIngresso: 2,
      totalDeVagas: 15,
      identificadorDoCurriculoNoSistemaAcademico: '6412',
    });
  });

  it('não há o que enviar sem os números', () => {
    expect(dadosDaTurma(valoresEmBrancoDaTurma())).toBeNull();
    expect(dadosDaTurma({ ...PREENCHIDA, totalDeVagas: '1,5' })).toBeNull();
  });

  it.each([
    [30, 'não pode passar de 30, as vagas anuais autorizadas da oferta.'],
    [null, 'A oferta não informa vagas anuais autorizadas; a soma não tem limite.'],
    [0, 'A oferta tem zero vagas anuais autorizadas; nenhuma turma cabe.'],
  ])('a dica do total de vagas segue as vagas anuais da oferta: %s', (vagas, texto) => {
    expect(dicaDoTotalDeVagas(vagas)).toContain(texto);
  });
});
