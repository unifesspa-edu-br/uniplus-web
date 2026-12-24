import type { CampoDaEtapa } from './campo-da-etapa';

type CampoNomeado =
  | Exclude<CampoDaEtapa, 'bancas'>
  | 'rotuloDoItem'
  | 'pontuacaoMaximaDoItem'
  | 'rotuloDoNivel'
  | 'fracaoDoNivel';

/** O nome que a tela dá a cada campo da etapa: os modelos da tela e o resumo da recusa leem esta tabela. */
export const NOME_DO_CAMPO_DA_ETAPA: Readonly<Record<CampoNomeado, string>> = {
  notaMinima: 'Nota mínima',
  notaMaxima: 'Nota máxima',
  passoDoLancamento: 'Passo do lançamento',
  formaDeAvaliacao: 'Forma de avaliação',
  regraConsolidacao: 'Regra de consolidação das notas',
  itensDeAvaliacao: 'Itens de avaliação',
  escalaDeAtendimento: 'Escala de atendimento',
  unidadeDasBancasId: 'Unidade que cuida das bancas',
  rotuloDoItem: 'Rótulo',
  pontuacaoMaximaDoItem: 'Pontuação máxima',
  rotuloDoNivel: 'Rótulo',
  fracaoDoNivel: 'Percentual da pontuação',
};

/** O nome com que a tela chama a etapa: o que a pessoa escreveu ou «etapa N», com a posição contada de 1. */
export function nomeDaEtapa(nome: string, posicao: number): string {
  return nome === '' ? `etapa ${posicao + 1}` : nome;
}

/** «Item N» ou «Nível N», com a posição contada de 1. */
export function nomeDaPosicao(tipo: 'Item' | 'Nível', posicao: number): string {
  return `${tipo} ${posicao + 1}`;
}
