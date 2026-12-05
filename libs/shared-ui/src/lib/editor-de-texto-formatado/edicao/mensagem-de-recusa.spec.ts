import { mensagemDaRecusa, type AcaoRecusada } from './mensagem-de-recusa';
import type { MotivoDaRecusa } from './motivo-da-recusa';

const exemplos: Record<MotivoDaRecusa, [AcaoRecusada, string]> = {
  'sem-conteudo': ['negrito', 'Não foi possível aplicar o negrito: selecione um trecho com texto.'],
  'corta-formatacao': [
    'italico',
    'Não foi possível aplicar o itálico: a seleção corta uma formatação.',
  ],
  'caractere-vizinho': [
    'negrito',
    'Não foi possível aplicar o negrito: um caractere vizinho à seleção mudaria o sentido do texto.',
  ],
  'mudaria-o-texto': [
    'italico',
    'Não foi possível aplicar o itálico: a alteração mudaria o texto ou um endereço existente.',
  ],
  'trecho-reservado': [
    'lista',
    'Não foi possível aplicar a lista: o texto contém um trecho reservado do editor. Altere esse trecho e tente de novo.',
  ],
  'mudaria-as-palavras': [
    'titulo',
    'Não foi possível aplicar o título: a alteração mudaria as palavras do bloco.',
  ],
  'enter-com-selecao': [
    'continuar-lista',
    'Não foi possível dividir o item: apague ou desmarque o trecho selecionado e tente de novo.',
  ],
  'rotulo-do-link': [
    'link',
    'Não foi possível criar o link: ele mudaria as palavras do texto. Selecione o trecho que deve virar link.',
  ],
  'link-em-varias-linhas': ['link', 'Selecione um trecho de uma linha para criar o link.'],
  'selecao-perdida': [
    'link',
    'Não foi possível criar o link: a seleção foi perdida. Selecione o trecho de novo.',
  ],
};

const acoes: Record<AcaoRecusada, true> = {
  negrito: true,
  italico: true,
  titulo: true,
  subtitulo: true,
  lista: true,
  numerada: true,
  tabela: true,
  link: true,
  informacao: true,
  erro: true,
  atencao: true,
  sucesso: true,
  'continuar-lista': true,
};

describe('mensagens de recusa', () => {
  it.each([
    [
      'enter-com-selecao',
      'Não foi possível dividir o item: apague ou desmarque o trecho selecionado e tente de novo.',
    ],
    [
      'mudaria-as-palavras',
      'Não foi possível dividir o item: a alteração mudaria as palavras do item.',
    ],
    ['mudaria-o-texto', 'Não foi possível dividir o item: a alteração mudaria o texto do item.'],
  ] as const)('informa divisão recusada por %s', (motivo, esperado) => {
    expect(mensagemDaRecusa(motivo, 'continuar-lista')).toBe(esperado);
  });

  it.each(Object.entries(exemplos))('informa o motivo %s', (motivo, [acao, mensagem]) => {
    expect(mensagemDaRecusa(motivo as MotivoDaRecusa, acao)).toBe(mensagem);
  });

  it('cobre todos os pares de motivo e ação', () => {
    for (const motivo of Object.keys(exemplos) as MotivoDaRecusa[]) {
      for (const acao of Object.keys(acoes) as AcaoRecusada[]) {
        expect(() => mensagemDaRecusa(motivo, acao)).not.toThrow();
      }
    }
  });
});
