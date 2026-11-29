import type {
  EfeitoSuspensivoCodigo,
  GuardaDaVagaCodigo,
  QuemPodeRecorrerCodigo,
  UnidadePrazoCodigo,
} from '@uniplus/shared-data/selecao';

// O valor da enumeração gerada não é importado: o ponto de entrada da biblioteca carrega o Angular,
// que o Playwright não executa. O texto de cada código é conferido pelo tipo gerado.
type Codigo<Enumeracao extends string> = `${Enumeracao}`;
import type { CatalogoMockado } from '../support/responder';

/** As unidades do prazo de recurso que a API oferece, como ela as devolve. */
export const UNIDADES_DO_PRAZO_DE_RECURSO = [
  { codigo: 'HORAS' satisfies Codigo<UnidadePrazoCodigo>, rotulo: 'Horas' },
  { codigo: 'DIAS_UTEIS' satisfies Codigo<UnidadePrazoCodigo>, rotulo: 'Dias úteis' },
] as const;

/**
 * Os efeitos suspensivos que os cenários oferecem, cada um com a explicação do que faz. Basta um:
 * os cenários escolhem só esta opção.
 */
export const EFEITOS_SUSPENSIVOS = [
  {
    codigo: 'SEM_EFEITO_SUSPENSIVO' satisfies Codigo<EfeitoSuspensivoCodigo>,
    rotulo: 'Sem efeito suspensivo',
    descricao: 'O recurso não suspende o processo: as fases seguintes começam nas datas previstas.',
  },
] as const;

interface TextoDaOpcao {
  readonly rotulo: string;
  readonly descricao: string;
}

/** A lista das opções na ordem do vocabulário, cada uma com o código e o texto que a API devolve. */
function comoLista<Chave extends string>(textos: Readonly<Record<Chave, TextoDaOpcao>>) {
  return (Object.keys(textos) as Chave[]).map((codigo) => ({ codigo, ...textos[codigo] }));
}

/**
 * Todas as opções de quem pode recorrer, com o texto do contrato. O `Record` deixa de compilar se
 * a API acrescentar ou retirar uma opção.
 */
const TEXTOS_DE_QUEM_PODE_RECORRER: Readonly<Record<Codigo<QuemPodeRecorrerCodigo>, TextoDaOpcao>> =
  {
    TODOS_OS_PARTICIPANTES_DO_ATO: {
      rotulo: 'Todos os que participaram do ato',
      descricao:
        'Qualquer pessoa que participou do ato recorrido pode recorrer, como no gabarito preliminar.',
    },
    CADA_UM_CONTRA_O_PROPRIO_RESULTADO: {
      rotulo: 'Cada candidato, contra o próprio resultado',
      descricao:
        'Cada candidato só pode recorrer do resultado que lhe diz respeito, como nas notas e na classificação.',
    },
    SO_QUEM_TEVE_RESULTADO_DESFAVORAVEL: {
      rotulo: 'Só quem teve resultado desfavorável',
      descricao:
        'Só pode recorrer quem teve resultado desfavorável no ato, como na análise de banca e na homologação das inscrições.',
    },
  };

/** As opções de quem pode recorrer que a API oferece, cada uma com a explicação do que permite. */
export const QUEM_PODE_RECORRER = comoLista(TEXTOS_DE_QUEM_PODE_RECORRER);

/** Todas as guardas da vaga; o `Record` deixa de compilar se a API mudar as opções. */
const TEXTOS_DAS_GUARDAS: Readonly<Record<Codigo<GuardaDaVagaCodigo>, TextoDaOpcao>> = {
  ATE_O_RESULTADO_DEFINITIVO: {
    rotulo: 'Guarda a vaga até o resultado definitivo',
    descricao: 'A vaga fica guardada até a publicação do resultado definitivo.',
  },
  NAO_GUARDA: {
    rotulo: 'Não guarda a vaga',
    descricao: 'A vaga segue para o próximo candidato enquanto o recurso é julgado.',
  },
};

/** As guardas da vaga que a API oferece, cada uma com a explicação do que faz. */
export const GUARDAS_DA_VAGA = comoLista(TEXTOS_DAS_GUARDAS);

/** Os quatro vocabulários da configuração do recurso, para os cenários que a editam. */
export const OPCOES_DO_RECURSO: readonly CatalogoMockado[] = [
  ['selecao/unidades-do-prazo-de-recurso', UNIDADES_DO_PRAZO_DE_RECURSO],
  ['selecao/efeitos-suspensivos', EFEITOS_SUSPENSIVOS],
  ['selecao/quem-pode-recorrer', QUEM_PODE_RECORRER],
  ['selecao/guardas-da-vaga', GUARDAS_DA_VAGA],
];
