import { describe, expect, it } from 'vitest';
import {
  citantesDoCalculado,
  contextoDaRemocao,
  conteudo,
  dado,
  exibidoQuando,
  grupoDeExemplo,
  item,
  secao,
} from './conteudos-de-exemplo.testing';
import { moverItem, removerItem } from './itens';
import { moverPagina } from './secoes';

const catalogo = [
  dado('NASCIMENTO', { nome: 'Data de nascimento' }),
  dado('IDADE', {
    nome: 'Idade',
    binding: 'ATRIBUTO_CANDIDATO:IDADE',
    dependencias: ['NASCIMENTO'],
  }),
  dado('ESCOLA', { nome: 'Escola pública' }),
  dado('ENSINO', { nome: 'Ensino médio' }),
  dado('EGRESSO', {
    nome: 'Egresso',
    binding: 'ATRIBUTO_CANDIDATO:EGRESSO',
    dependencias: ['ESCOLA', 'ENSINO'],
  }),
  dado('COTAS', { nome: 'Cotas', binding: 'ATRIBUTO_CANDIDATO:COTAS', dependencias: ['EGRESSO'] }),
];
const contexto = contextoDaRemocao(catalogo);

function formulario(origem: string, calculado: string) {
  return conteudo({
    paginas: [secao('S1', 0)],
    itens: [
      item(origem, 0, 'S1'),
      item('OUTRO', 1, 'S1', { regras: { exibicao: exibidoQuando(calculado) } }),
    ],
  });
}

function documentoDeGrupo(origem: string) {
  const documento = {
    faseCodigo: 'INSCRICAO',
    tipoDocumentoCodigo: 'COMPROVANTE',
    obrigatorio: true,
    quando: origem === 'quando' ? exibidoQuando('NASCIMENTO') : null,
    porOpcao: origem === 'por opção' ? { dadoCodigo: 'NASCIMENTO', exceto: [] } : null,
    consequenciaDoDescumprimento: null,
    basesLegais: null,
  };
  const atual = conteudo({
    itens: [item('NASCIMENTO', 0, 'S1')],
    gruposDeDocumentos: [{ quantidadeMinima: 1, indeferimento: null, documentos: [documento] }],
  });
  return atual;
}

function formularioComCitacaoDiretaECalculada() {
  const atual = conteudo({
    paginas: [secao('S1', 0)],
    itens: [
      item('NASCIMENTO', 0, 'S1'),
      item('OUTRO', 1, 'S1', {
        regras: {
          exibicao: [
            [
              { dado: 'NASCIMENTO', operador: 'IGUAL', valor: true },
              { dado: 'IDADE', operador: 'IGUAL', valor: true },
            ],
          ],
        },
      }),
    ],
  });
  return atual;
}

describe('dependências de dados calculados no modelo', () => {
  it('recusa remover campo de origem de calculado indireto', () => {
    const atual = { ...formulario('ENSINO', 'COTAS'), pressupostos: ['ESCOLA'] };
    expect(removerItem(atual, 'ENSINO', contexto).ok).toBe(false);
  });

  it.each([
    ['NASCIMENTO', 'IDADE', 'Data de nascimento', 'Idade'],
    ['ESCOLA', 'EGRESSO', 'Escola pública', 'Egresso'],
    ['ENSINO', 'COTAS', 'Ensino médio', 'Cotas'],
  ])('recusa remover %s quando outro campo cita %s', (origem, calculado, nome, citado) => {
    expect(removerItem(formulario(origem, calculado), origem, contexto)).toEqual({
      ok: false,
      recusa: `Não é possível remover “${nome}”: o campo “OUTRO” usa “${citado}”, que é calculado a partir desse campo. Antes de remover, altere a regra que usa esse dado (condição ou restrição).`,
    });
  });

  it('permite remover campo sem dependência citada', () => {
    expect(removerItem(formulario('ESCOLA', 'IDADE'), 'ESCOLA', contexto).ok).toBe(true);
  });

  it.each([
    ...citantesDoCalculado('IDADE').slice(1),
    [
      'documento por opção',
      conteudo({
        documentosExigidos: [
          {
            faseCodigo: 'INSCRICAO',
            tipoDocumentoCodigo: 'COMPROVANTE',
            obrigatorio: true,
            quando: null,
            porOpcao: { dadoCodigo: 'IDADE', exceto: [] },
            consequenciaDoDescumprimento: null,
            basesLegais: null,
          },
        ],
      }),
      'o documento exigido COMPROVANTE',
    ] as const,
  ])('recusa quando %s usa calculado', (_tipo, atual, quem) => {
    const comOrigem = { ...atual, itens: [item('NASCIMENTO', 0, 'S1')] };
    expect(removerItem(comOrigem, 'NASCIMENTO', contexto)).toEqual({
      ok: false,
      recusa: `Não é possível remover “Data de nascimento”: ${quem} usa “Idade”, que é calculado a partir desse campo. Antes de remover, altere a regra que usa esse dado (condição ou restrição).`,
    });
  });

  it.each(['quando', 'por opção'])(
    'recusa citação direta por documento de grupo em %s',
    (origem) => {
      const atual = documentoDeGrupo(origem);
      expect(removerItem(atual, 'NASCIMENTO', contexto)).toEqual({
        ok: false,
        recusa:
          'Não é possível remover “Data de nascimento”: o documento exigido COMPROVANTE cita esse campo.',
      });
    },
  );

  it('mantém a remoção no processo quando o catálogo está vazio', () => {
    const processo = { ...contextoDaRemocao(), nomes: contexto.nomes };
    expect(removerItem(formulario('NASCIMENTO', 'IDADE'), 'NASCIMENTO', processo).ok).toBe(true);
  });

  it('prefere a citação direta ao uso do calculado', () => {
    const atual = formulario('NASCIMENTO', 'IDADE');
    const direto = { ...atual, paginas: [secao('Outra', 0, exibidoQuando('NASCIMENTO'))] };
    expect(removerItem(direto, 'NASCIMENTO', contexto)).toEqual({
      ok: false,
      recusa: 'Não é possível remover “Data de nascimento”: a seção “Outra” cita esse campo.',
    });
  });

  it('recusa mover a origem para depois do campo que cita o calculado', () => {
    expect(moverItem(formulario('NASCIMENTO', 'IDADE'), 'NASCIMENTO', 1, contexto)).toEqual({
      ok: false,
      recusa:
        'Não é possível mover para essa posição: “OUTRO” usa “Idade”, que é calculado a partir de “Data de nascimento”, e esse campo ficaria depois de quem o usa. Antes de mover, altere a regra que usa esse dado (condição ou restrição).',
    });
  });

  it.each([
    ['grupo', 'o grupo “Composição familiar”'],
    ['seção', 'a seção “S2”'],
  ])('recusa mover a origem para depois de %s que usa o calculado', (tipo, quem) => {
    const atual = conteudo({
      paginas: [secao('S1', 0), secao('S2', 1, tipo === 'seção' ? exibidoQuando('IDADE') : null)],
      itens: [item('NASCIMENTO', 0, 'S1'), item('OUTRO', 2, 'S2')],
      grupos:
        tipo === 'grupo'
          ? [
              grupoDeExemplo({
                paginaCodigo: 'S2',
                regras: {
                  exibicao: exibidoQuando('IDADE'),
                  obrigatoriedade: { tipo: 'SEMPRE', predicado: null },
                },
              }),
            ]
          : [],
    });
    expect(moverPagina(atual, 'S1', 1, contexto)).toEqual({
      ok: false,
      recusa: `Não é possível mover para essa posição: ${quem} usa “Idade”, que é calculado a partir de “Data de nascimento”, e esse campo ficaria depois de quem o usa. Antes de mover, altere a regra que usa esse dado (condição ou restrição).`,
    });
  });

  it('permite corrigir uma ordem que já estava errada', () => {
    const atual = conteudo({
      paginas: [secao('S1', 0)],
      itens: [
        item('OUTRO', 0, 'S1', { regras: { exibicao: exibidoQuando('IDADE') } }),
        item('NASCIMENTO', 1, 'S1'),
      ],
    });
    expect(moverItem(atual, 'NASCIMENTO', -1, contexto).ok).toBe(true);
  });
  it('recusa mover seção com origem para depois de quem usa calculado indireto', () => {
    const atual = conteudo({
      paginas: [secao('S1', 0), secao('S2', 1)],
      pressupostos: ['ESCOLA'],
      itens: [
        item('ENSINO', 0, 'S1'),
        item('OUTRO', 1, 'S2', { regras: { exibicao: exibidoQuando('COTAS') } }),
      ],
    });
    expect(moverPagina(atual, 'S1', 1, contexto)).toEqual({
      ok: false,
      recusa:
        'Não é possível mover para essa posição: “OUTRO” usa “Cotas”, que é calculado a partir de “Ensino médio”, e esse campo ficaria depois de quem o usa. Antes de mover, altere a regra que usa esse dado (condição ou restrição).',
    });
  });

  it('permite mover quando nenhuma regra usa o calculado', () => {
    expect(moverItem(formulario('ESCOLA', 'IDADE'), 'ESCOLA', 1, contexto).ok).toBe(true);
  });

  it('mantém movimento no processo quando o catálogo está vazio', () => {
    const processo = { ...contextoDaRemocao(), nomes: contexto.nomes };
    expect(moverItem(formulario('NASCIMENTO', 'IDADE'), 'NASCIMENTO', 1, processo).ok).toBe(true);
  });

  it('permite mover quando outra dependência já estava depois da regra', () => {
    const atual = conteudo({
      paginas: [secao('S1', 0)],
      itens: [
        item('ESCOLA', 0, 'S1'),
        item('OUTRO', 1, 'S1', { regras: { exibicao: exibidoQuando('EGRESSO') } }),
        item('ENSINO', 2, 'S1'),
      ],
    });
    expect(moverItem(atual, 'ESCOLA', 1, contexto).ok).toBe(true);
  });
  it('permite mover quando já falta outra dependência do calculado', () => {
    expect(moverItem(formulario('ESCOLA', 'EGRESSO'), 'ESCOLA', 1, contexto).ok).toBe(true);
  });
  it('prefere a citação direta ao calculado ao mover', () => {
    const atual = formularioComCitacaoDiretaECalculada();
    expect(moverItem(atual, 'NASCIMENTO', 1, contexto)).toEqual({
      ok: false,
      recusa:
        '“OUTRO” cita “Data de nascimento”, que ficaria depois. Mova primeiro o campo citado.',
    });
  });
});
