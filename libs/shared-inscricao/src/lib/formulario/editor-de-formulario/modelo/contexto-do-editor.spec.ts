import { describe, expect, it } from 'vitest';
import { conteudo, dado, exibidoQuando, item } from './conteudos-de-exemplo.testing';
import { contextoDoEditor, type EntradasDoEditor } from './contexto-do-editor';
import { SEM_TIPOS_DE_RESTRICAO } from './tipos-de-restricao';

const catalogo = [
  dado('CAMPO'),
  dado('CONHECIDO', { binding: 'ATRIBUTO_CANDIDATO:CONHECIDO', dependencias: [] }),
  dado('CALCULADO', { binding: 'ATRIBUTO_CANDIDATO:CALCULADO', dependencias: ['CAMPO'] }),
  dado('INTEGRACAO', { binding: 'INTEGRACAO:EXTERNA', dependencias: [] }),
];

const entradas: EntradasDoEditor = {
  conteudo: conteudo({}),
  catalogo,
  finalidade: 'INSCRICAO',
  idBase: 'formulario',
  disabled: false,
  recusas: null,
  termosDisponiveis: [],
  dadosDaInscricao: null,
  dadosIndisponiveis: [],
  dadosQueExigemRespostaPorFora: [],
  remocoesTravadas: new Map(),
  tiposDeCampo: [],
  valores: { comMunicipios: false },
  tiposDeRestricao: SEM_TIPOS_DE_RESTRICAO,
};

function entradasComDocumentoNegado() {
  const documento = {
    faseCodigo: 'INSCRICAO',
    tipoDocumentoCodigo: 'COMPROVANTE',
    obrigatorio: true,
    quando: exibidoQuando('CAMPO', 'DIFERENTE'),
    consequenciaDoDescumprimento: null,
    basesLegais: null,
  };
  const base = { ...entradas, conteudo: conteudo({ itens: [item('CAMPO', 0, 'S1')] }) };
  const grupo = { quantidadeMinima: 1, indeferimento: null, documentos: [documento] };
  return { documento, base, grupo };
}

describe('dependências no contexto do editor', () => {
  it('expõe o catálogo e os calculados conhecidos antes de tudo no modelo', () => {
    const contexto = contextoDoEditor(entradas);
    expect(contexto.catalogoDasDependencias).toEqual(catalogo);
    expect(contexto.dadosCalculadosSemDependencias).toEqual(new Set(['CONHECIDO']));
  });

  it('mantém o catálogo e o conjunto vazios no processo', () => {
    const contexto = contextoDoEditor({
      ...entradas,
      valores: { comMunicipios: false, lugar: { dadosCalculadosPeloProcesso: new Set() } },
    });
    expect(contexto.catalogoDasDependencias).toEqual([]);
    expect(contexto.dadosCalculadosSemDependencias).toEqual(new Set());
  });
});

it('exige resposta para o campo citado por negação em documento de grupo e em documento avulso', () => {
  const { documento, base, grupo } = entradasComDocumentoNegado();
  const avulso = contextoDoEditor({
    ...base,
    conteudo: { ...base.conteudo, documentosExigidos: [documento] },
  });
  const emGrupo = contextoDoEditor({
    ...base,
    conteudo: { ...base.conteudo, gruposDeDocumentos: [grupo] },
  });
  expect(avulso.exigemResposta).toEqual(new Set(['CAMPO']));
  expect(emGrupo.exigemResposta).toEqual(avulso.exigemResposta);
});
