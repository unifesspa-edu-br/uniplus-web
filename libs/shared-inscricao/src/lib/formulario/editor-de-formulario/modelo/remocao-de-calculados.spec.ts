import { describe, expect, it } from 'vitest';
import {
  conteudo,
  dado,
  exibidoQuando,
  grupoDeExemplo,
  item,
  secao,
} from './conteudos-de-exemplo.testing';
import { removerGrupo } from './grupos';
import { removerPressuposto } from './pressupostos';

const catalogo = [
  dado('ORIGEM', { nome: 'Origem' }),
  dado('CALCULADO', {
    nome: 'Calculado',
    binding: 'ATRIBUTO_CANDIDATO:CALCULADO',
    dependencias: ['ORIGEM'],
  }),
  dado('INDIRETO', {
    nome: 'Indireto',
    binding: 'ATRIBUTO_CANDIDATO:INDIRETO',
    dependencias: ['CALCULADO'],
  }),
];
const contexto = {
  nomes: new Map(catalogo.map((d) => [d.codigo, d.nome])),
  catalogoDasDependencias: catalogo,
  dadosCalculadosSemDependencias: new Set<string>(),
};
const regras = {
  exibicao: exibidoQuando('CALCULADO'),
  obrigatoriedade: { tipo: 'SEMPRE' as const, predicado: null },
};
const documento = {
  faseCodigo: 'INSCRICAO',
  tipoDocumentoCodigo: 'COMPROVANTE',
  obrigatorio: true,
  quando: exibidoQuando('CALCULADO'),
  consequenciaDoDescumprimento: null,
  basesLegais: null,
};
const citantes = [
  ['campo', conteudo({ itens: [item('OUTRO', 1, 'S1', { regras })] }), 'o campo “OUTRO”'],
  [
    'seção',
    conteudo({ paginas: [secao('Seção', 0, exibidoQuando('CALCULADO'))] }),
    'a seção “Seção”',
  ],
  ['grupo', conteudo({ grupos: [grupoDeExemplo({ regras })] }), 'o grupo “Composição familiar”'],
  [
    'termo',
    conteudo({
      termos: [{ codigo: 'ACEITE', ordem: 0, termo: { termoId: '1', versaoId: '1' }, regras }],
    }),
    'o termo ACEITE',
  ],
  [
    'documento exigido',
    conteudo({ documentosExigidos: [documento] }),
    'o documento exigido COMPROVANTE',
  ],
  [
    'documento de grupo',
    conteudo({
      gruposDeDocumentos: [{ quantidadeMinima: 1, indeferimento: null, documentos: [documento] }],
    }),
    'o documento exigido COMPROVANTE',
  ],
] as const;
const grupo = grupoDeExemplo({
  codigo: 'ORIGENS',
  rotulo: 'Origens',
  subitens: [item('ORIGEM', 0, 'S1')],
});

describe('retirada de pressuposto de dado calculado', () => {
  it.each(citantes)('recusa quando %s usa o dado calculado', (_tipo, atual, quem) => {
    const resultado = removerPressuposto(
      { ...atual, pressupostos: ['ORIGEM'] },
      'ORIGEM',
      contexto,
    );
    expect(resultado).toEqual({
      ok: false,
      recusa: `Não é possível retirar “Origem” dos pressupostos: ${quem} usa “Calculado”, que é calculado a partir desse dado. Antes de retirar, altere a regra que usa esse dado (condição ou restrição).`,
    });
  });
  it('recusa quando a dependência é indireta', () => {
    const atual = conteudo({
      pressupostos: ['ORIGEM'],
      itens: [item('OUTRO', 0, 'S1', { regras: { exibicao: exibidoQuando('INDIRETO') } })],
    });
    expect(removerPressuposto(atual, 'ORIGEM', contexto)).toEqual({
      ok: false,
      recusa:
        'Não é possível retirar “Origem” dos pressupostos: o campo “OUTRO” usa “Indireto”, que é calculado a partir desse dado. Antes de retirar, altere a regra que usa esse dado (condição ou restrição).',
    });
  });
  it('prefere informar a citação direta', () => {
    const atual = conteudo({
      pressupostos: ['ORIGEM'],
      paginas: [secao('Seção', 0, exibidoQuando('ORIGEM'))],
      itens: [item('OUTRO', 0, 'S1', { regras })],
    });
    expect(removerPressuposto(atual, 'ORIGEM', contexto)).toEqual({
      ok: false,
      recusa: 'Não é possível retirar “Origem”: a seção “Seção” cita esse dado.',
    });
  });
  it('permite retirar no processo sem catálogo de dependências', () => {
    const atual = conteudo({
      pressupostos: ['ORIGEM'],
      itens: [item('OUTRO', 0, 'S1', { regras })],
    });
    expect(
      removerPressuposto(atual, 'ORIGEM', { ...contexto, catalogoDasDependencias: [] }).ok,
    ).toBe(true);
  });
});

describe('remoção de grupo com origem de dado calculado', () => {
  it.each(citantes)('recusa quando %s fora do grupo usa o dado calculado', (_tipo, atual, quem) => {
    const original = { ...atual, grupos: [...(atual.grupos ?? []), grupo] };
    expect(removerGrupo(original, 'ORIGENS', contexto)).toEqual({
      ok: false,
      recusa: `Não é possível remover o grupo “Origens”: ${quem} usa “Calculado”, que é calculado a partir do campo “Origem” do grupo. Antes de remover, altere a regra que usa esse dado (condição ou restrição).`,
    });
    expect(original.grupos).toContain(grupo);
  });
  it('permite remover quando as citações estão dentro do grupo', () => {
    const atual = conteudo({
      grupos: [{ ...grupo, subitens: [...grupo.subitens, item('OUTRO', 1, 'S1', { regras })] }],
    });
    const resultado = removerGrupo(atual, 'ORIGENS', contexto);
    expect(resultado.ok && resultado.conteudo.grupos).toEqual([]);
  });
});
