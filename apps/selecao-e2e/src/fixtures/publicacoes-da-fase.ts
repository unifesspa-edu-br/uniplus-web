import type {
  AtoDoProcessoDto,
  ProdutoPrevistoDto,
  ProdutosPrevistosDoProcessoDto,
} from '@uniplus/shared-data/selecao';

import { atoDoProcesso, PROCESSO_ID } from './processo-da-revisao';
import { UNIDADE_RESPONSAVEL_DA_FASE } from './processo-publicado-completo';
import { PAPEL_PRELIMINAR, situacaoDoProcesso, valorDoEnum } from './valor-do-enum';

/** Um processo publicado com cada situação de fase que a tela de publicações distingue. */

export const NOME_DO_PROCESSO = 'Processo Seletivo de teste';

export const PROCESSO_NA_LISTA = {
  id: PROCESSO_ID,
  nome: NOME_DO_PROCESSO,
  tipoProcesso: {
    origemId: '01960000-0000-7000-0000-000000000905',
    codigo: 'REGULAR_UNIFICADO',
    nome: 'Processo Seletivo Regular Unificado',
  },
  situacao: situacaoDoProcesso('publicado'),
  criadoEm: '2027-01-01T00:00:00Z',
};

export const TIPOS_DE_FASE = [
  { id: '01960000-0000-7000-0000-0000000000f1', codigo: 'INSCRICAO', nome: 'Inscrição' },
  {
    id: '01960000-0000-7000-0000-0000000000f2',
    codigo: 'HOMOLOGACAO',
    nome: 'Homologação das inscrições',
  },
  { id: '01960000-0000-7000-0000-0000000000f3', codigo: 'HABILITACAO', nome: 'Habilitação' },
];

const OUTRA_UNIDADE = {
  origemId: '01960000-0000-7000-0000-0000000000a2',
  sigla: 'CRCA',
  nome: 'Centro de Registro e Controle Acadêmico',
};

type Situacao = ProdutoPrevistoDto['situacao']['codigo'];
type Fase = ProdutosPrevistosDoProcessoDto['fases'][number];

const ABERTO = valorDoEnum('ABERTO' as Situacao, 'Aberto');
const PUBLICADO = valorDoEnum('PUBLICADO' as Situacao, 'Publicado');

export function atoPublicado(id: string, nomeArquivo: string): AtoDoProcessoDto {
  const base = atoDoProcesso();
  const documentoAPublicarId = `documento-${id}`;
  const documentoPrincipal = { ...base.documentoPrincipal, documentoAPublicarId, nomeArquivo };
  const semSubstituicao = { cicloDoItem: null, publicacaoSubstituidaId: null };
  return { ...base, ...semSubstituicao, id, documentoPrincipal, anexos: [] };
}

const ITEM_DECLARADO = {
  tipoCodigo: 'RESULTADO_DE_TESTE',
  papel: PAPEL_PRELIMINAR,
  ciclo: 1,
  cicloNovoNaRetificacao: null,
  prazoDeRecurso: null,
  cabeRecurso: false,
  prazoPrevistoDoRecurso: null,
  decideClassificacao: false,
  publicadoComCalculo: null,
  avisoAntesDePublicar: null,
  publicacoesAnteriores: [],
  correcoes: [],
  impedimento: null,
};

/** O item que o edital declara: publicado quando há ato, aberto quando não há. */
function itemPrevisto(
  id: string,
  tipoNome: string,
  ato: AtoDoProcessoDto | null,
): ProdutoPrevistoDto {
  const situacao = ato === null ? ABERTO : PUBLICADO;
  return { ...ITEM_DECLARADO, id, tipoNome, ato, situacao, podePublicar: ato === null };
}

/** Nomes longos e sem espaço, como os de um arquivo de verdade: nenhuma largura pode passar. */
export const NOME_DO_EDITAL =
  'Edital_de_convocacao_retificado_versao_final_do_processo_seletivo.pdf';
export const nomeDaLista = (grupo: number) =>
  `Lista_de_convocacao_retificada_versao_final_do_processo_seletivo_${grupo}.pdf`;

/** Um item por publicar e um publicado, para haver o que publicar e o que corrigir. */
function parDeItens(grupo: number, sufixo: string, atoDoResultado: AtoDoProcessoDto | null = null) {
  const id = (posicao: number) => `01960000-0000-7000-0000-000000000c${grupo}${posicao}`;
  const daLista = atoPublicado(id(2), nomeDaLista(grupo));
  return [
    itemPrevisto(id(0), `Resultado ${sufixo}`, atoDoResultado),
    itemPrevisto(id(1), `Lista ${sufixo}`, daLista),
  ];
}

function fase(
  ordem: number,
  dados: Pick<Fase, 'codigo' | 'unidadeResponsavel' | 'temPermissaoParaPublicar' | 'produtos'>,
): Fase {
  return {
    id: `01960000-0000-7000-0000-000000000b${ordem}0`,
    ordem,
    etapas: [],
    inicioDaFase: null,
    ...dados,
  };
}

function faseDaUnidade(atoDoResultado: AtoDoProcessoDto | null): Fase {
  return fase(1, {
    codigo: 'INSCRICAO',
    unidadeResponsavel: UNIDADE_RESPONSAVEL_DA_FASE,
    temPermissaoParaPublicar: true,
    produtos: parDeItens(1, 'da inscrição', atoDoResultado),
  });
}

const FASE_DE_OUTRA_UNIDADE = fase(2, {
  codigo: 'HOMOLOGACAO',
  unidadeResponsavel: OUTRA_UNIDADE,
  temPermissaoParaPublicar: false,
  produtos: parDeItens(2, 'da homologação'),
});

const FASE_SEM_UNIDADE = fase(3, {
  codigo: 'HABILITACAO',
  unidadeResponsavel: null,
  temPermissaoParaPublicar: false,
  produtos: parDeItens(3, 'da habilitação'),
});

const ETAPA_SEM_FASE = {
  id: '01960000-0000-7000-0000-0000000000e1',
  nome: 'Entrevista',
  ordem: null,
  produtos: parDeItens(4, 'da entrevista'),
};

/** `atoDoResultado` é o ato do resultado da inscrição, quando ele já foi publicado. */
export function previstosDoProcesso(
  atoDoResultado: AtoDoProcessoDto | null,
): ProdutosPrevistosDoProcessoDto {
  return {
    nomeDoProcesso: 'Processo seletivo de teste',
    numeroDaVersao: 1,
    politicaDeDivulgacao: { camposPublicos: [], justificativa: null },
    fases: [faseDaUnidade(atoDoResultado), FASE_DE_OUTRA_UNIDADE, FASE_SEM_UNIDADE],
    etapasSemFase: [ETAPA_SEM_FASE],
  };
}
