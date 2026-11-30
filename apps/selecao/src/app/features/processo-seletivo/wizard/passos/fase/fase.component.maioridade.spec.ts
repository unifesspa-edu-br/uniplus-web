import { TestBed } from '@angular/core/testing';
import { EscopoDadoCodigo, OperadorCodigo } from '@uniplus/shared-data/configuracao';
import { REGRAS_INICIAIS, type GrupoDoFormulario } from '@uniplus/shared-inscricao/formulario';
import { codigoComRotulo } from '@uniplus/shared-testing/contrato';
import { expect, it } from 'vitest';
import { view } from '../../shared/gatilho-de-exigencia.testing';
import { problemasDoGatilho } from '../../shared/gatilho-de-exigencia';
import { DADO_SIM_OU_NAO, ORIGEM_CALCULADA } from '../../shared/valores-do-catalogo.testing';
import { item } from '../formulario/formulario-de-inscricao.testing';
import { CatalogoDeDados } from '../cronograma/catalogos/catalogo-de-dados.service';
import { fase, ID_CPF, ID_HOMOLOGACAO } from './fase.testing';
import { identificadorDaRegra, usarFase, type ContextoDaFase } from './fase-passo.testing';

const MAIORIDADE = view({
  codigo: 'MAIOR_IDADE_MEMBRO_FAMILIA',
  nome: 'Maior de idade',
  dominio: DADO_SIM_OU_NAO,
  origem: ORIGEM_CALCULADA,
  pontoResolucao: 'AVALIACAO',
  binding: 'ATRIBUTO_CANDIDATO:MAIOR_IDADE_MEMBRO_FAMILIA',
  escopo: codigoComRotulo(EscopoDadoCodigo.MEMBRO_GRUPO, 'Membro do grupo'),
  ativo: true,
  protecaoAprovada: true,
  operadoresAdmitidos: [{ codigo: OperadorCodigo.IGUAL, rotulo: 'é' }],
});
const FAMILIA: GrupoDoFormulario = {
  codigo: 'FAMILIA',
  ordem: 0,
  rotulo: 'Composição familiar',
  paginaCodigo: null,
  ocorrencias: { minimo: 1, maximo: null, incluiCandidato: true },
  regras: REGRAS_INICIAIS,
  subitens: [item('DATA_NASCIMENTO_MEMBRO_FAMILIA', 0, '', { paginaCodigo: null })],
};

const FORMULARIO = {
  codigo: 'HABILITACAO',
  gravado: false,
  obrigatorio: true,
  consequenciaDaFaltaDeEnvio: null,
  modeloOrigemCodigo: null,
  faseCodigo: 'HOMOLOGACAO_INSCRICOES',
  conteudo: {
    titulo: null,
    paginas: [],
    termos: [],
    pressupostos: null,
    itens: [],
    grupos: [FAMILIA],
  },
};

function prepararFormulario(tela: ContextoDaFase): void {
  tela.store.patchObjectSection('formulario', { formularios: [FORMULARIO] });
}

function prepararExigencia(tela: ContextoDaFase): string {
  TestBed.inject(CatalogoDeDados).dados.set([MAIORIDADE]);
  tela.comCronograma(
    fase({}),
    fase({ tipoFaseId: ID_HOMOLOGACAO, codigo: 'HOMOLOGACAO_INSCRICOES', ordem: 2 }),
  );
  prepararFormulario(tela);
  tela.abrirFase(ID_HOMOLOGACAO);
  tela.documentos().escolherDocumento(ID_CPF);
  tela.documentos().acrescentarDocumento();
  tela.gatilho().escolherExigidoDe(ID_CPF, 'quem');
  const id = identificadorDaRegra(tela.exigencias(), ID_CPF);
  tela.gatilho().escolherRepeticao(id, 'FAMILIA');
  return id;
}

const CONDICAO = { clausula: 1, dado: MAIORIDADE.codigo, operador: 'IGUAL', valor: 'true' };

let tela: ContextoDaFase;
usarFase((montada) => {
  tela = montada;
});

it('aceita exigir documento só para quem tem 18 anos ou mais', () => {
  const id = prepararExigencia(tela);
  expect(tela.gatilho().dadosDoGatilhoDoDocumento(id)).toContainEqual(
    expect.objectContaining({ codigo: MAIORIDADE.codigo, nome: 'Maior de idade' }),
  );
  tela.gatilho().escreverCondicoes(id, [CONDICAO]);
  tela.detectar();
  expect(tela.gatilho().errosDeFaseDoGatilho(id)).toEqual({});
  expect(
    problemasDoGatilho(tela.exigencias().exigenciaDoDocumento(id), tela.gatilho().dadoPorCodigo()),
  ).toEqual([]);
  expect(tela.exigencias().exigenciaDoDocumento(id).condicoes).toContainEqual(
    expect.objectContaining({ dado: MAIORIDADE.codigo, valor: 'true' }),
  );
});
