import { describe, expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { configuracaoCompletaDoArquivo } from './configuracao-completa-do-arquivo';

const FORMATO =
  'O formato do arquivo não é aceito. Escolha um arquivo de configuração de processo seletivo.';

function configuracao(partes: Partial<DocumentoDaConfiguracao> = {}): DocumentoDaConfiguracao {
  return {
    formato: 'uniplus.selecao.configuracao',
    versaoFormato: 1,
    identificacao: { nome: 'Processo Exemplo', identificadorLegivel: 'processo-exemplo' },
    ...partes,
  };
}

function recusas(arquivo: unknown, publicado = configuracao()): readonly string[] {
  const resultado = configuracaoCompletaDoArquivo(publicado, arquivo);
  return 'recusas' in resultado ? resultado.recusas : [];
}

describe('Configuração completa do arquivo', () => {
  it('aceita o arquivo do mesmo processo sem mudar o conteúdo', () => {
    const arquivo = configuracao({ etapas: [{ chave: 'nova', nome: 'Etapa nova' }] });
    const publicado = configuracao({ etapas: [{ chave: 'antiga' }], motivosDeDecisao: [] });
    expect(configuracaoCompletaDoArquivo(publicado, arquivo)).toEqual({
      documento: configuracao({ etapas: [{ chave: 'nova', nome: 'Etapa nova' }] }),
    });
  });

  it('reúne todas as recusas, na ordem das conferências', () => {
    const arquivo = {
      formato: 'outro',
      versaoFormato: 2,
      identificacao: { identificadorLegivel: 'outro-processo' },
      cronograma: 'texto no lugar das fases',
      etapas: [
        { chave: 'primeira', itensDeAvaliacao: [{ chave: 'item' }, { chave: 'item' }] },
        { chave: 'primeira', bancas: [{ chave: 'banca' }, { chave: 'banca' }, { chave: 'banca' }] },
        { nome: 'Etapa sem chave' },
      ],
    };
    expect(recusas(arquivo)).toEqual([
      FORMATO,
      'O arquivo é de outro processo. Identificador no arquivo: outro-processo. Identificador deste processo: processo-exemplo.',
      'Não foi possível ler esta parte do arquivo: Cronograma.',
      'Há um item sem chave no arquivo: etapa, posição 3.',
      'Há itens repetidos no arquivo: etapa com a chave “primeira”.',
      'Há itens repetidos no arquivo: banca com a chave “banca”.',
      'Há itens repetidos no arquivo: item de avaliação da etapa 1 com a chave “item”.',
    ]);
  });

  it('recusa a chave repetida entre os itens de conferência da mesma banca', () => {
    const item = (chave: string) => ({ chave, texto: 'Confere o documento' });
    const banca = (chave: string, ...itensDeConferencia: object[]) => ({
      chave,
      itensDeConferencia,
    });
    const arquivo = {
      ...configuracao(),
      cronograma: { fases: [{ chave: 'fase', bancasRequeridas: [banca('um', item('a'))] }] },
      etapas: [{ chave: 'etapa', bancas: [banca('dois', item('a'), item('b'), item('b'), {})] }],
    };
    expect(recusas(arquivo)).toEqual([
      'Há um item sem chave no arquivo: item de conferência da banca “dois”, posição 4.',
      'Há itens repetidos no arquivo: item de conferência da banca “dois” com a chave “b”.',
    ]);
  });

  it.each([
    ['formato', { ...configuracao(), formato: 'outro' }],
    ['versão do formato', { ...configuracao(), versaoFormato: 2 }],
    ['lista', []],
    ['valor nulo', null],
    ['texto', 'configuração'],
  ])('recusa o que não é uma configuração: %s', (_caso, arquivo) => {
    expect(recusas(arquivo)).toEqual([FORMATO]);
  });

  it.each([
    ['sem identificação', { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 }],
    ['sem identificador', configuracao({ identificacao: { nome: 'Processo Exemplo' } })],
  ])('recusa o arquivo %s', (_caso, arquivo) => {
    expect(recusas(arquivo)).toEqual([
      'O arquivo não informa o identificador do processo. Sem ele, não pode ser usado.',
    ]);
  });

  it('recusa quando o processo publicado não tem identificador para comparar', () => {
    const publicado = configuracao({ identificacao: { nome: 'Processo Exemplo' } });
    expect(recusas(configuracao(), publicado)).toEqual([
      'Este processo não tem identificador publicado. Sem ele, não é possível conferir se o arquivo é deste processo.',
    ]);
  });

  it('deixa para a API a referência a um item que não existe', () => {
    const arquivo = configuracao({ etapas: [{ chave: 'etapa', faseChave: 'inexistente' }] });
    expect(recusas(arquivo)).toEqual([]);
  });
});
