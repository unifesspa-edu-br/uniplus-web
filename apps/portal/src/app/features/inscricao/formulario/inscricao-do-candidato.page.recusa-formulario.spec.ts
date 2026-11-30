import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DOIS_FORMULARIOS, TERMO_ACADEMICO } from './formularios-da-inscricao.testing';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import { CenarioDaInscricao } from './inscricao-do-candidato.page.testing';
import { conferirRecusaNaTela } from './recusa-de-grupo.page.testing';

describe('formulário da resposta recusada', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });
  afterEach(() => {
    cenario.encerrar();
  });

  it.each([
    ['INSTITUICAO_DE_ORIGEM', 'Instituição de origem'],
    [TERMO_ACADEMICO, 'Declaração de veracidade'],
  ])('linha 1: abre o formulário dono de %s', async (codigo, resumo) => {
    cenario.servico.formularios = DOIS_FORMULARIOS;
    const tela = await cenario.abrir();
    cenario.fixture.debugElement.injector
      .get(GravacaoDaInscricao)
      .errosDoServidor.set([{ campo: codigo, mensagem: 'Renda inválida.' }]);
    await cenario.atenderOFormulario();
    await conferirRecusaNaTela(cenario, tela, {
      resumo,
      destino: `[data-campo="${codigo}"] input`,
    });
    expect(tela.querySelector('#inscricao-DADOS_ACADEMICOS-formulario')).toBeTruthy();
  });
});
