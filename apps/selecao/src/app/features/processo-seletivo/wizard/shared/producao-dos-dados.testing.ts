import {
  DADO_NUMERICO,
  DADO_OPCAO,
  DADO_SIM_OU_NAO,
  VALORES_MODALIDADE,
  VALOR_UNICO,
} from './valores-do-catalogo.testing';
import type {
  FaseNoCronograma,
  DadoComFase,
  FormularioQueColeta,
  GrupoDaProducao,
  LugarDaExigencia,
  ProducaoDosDados,
} from './producao-dos-dados';

export const dado = (codigo: string, extra: Partial<DadoComFase> = {}): DadoComFase => ({
  codigo,
  nome: codigo,
  dominio: DADO_SIM_OU_NAO,
  cardinalidade: VALOR_UNICO,
  valoresDominio: null,
  fonteValores: null,
  binding: `CAMPO_FORMULARIO:${codigo}`,
  escopo: 'CANDIDATO',
  ativo: true,
  operadoresAdmitidos: [{ codigo: 'IGUAL', rotulo: 'é' }],
  pontoResolucao: 'INSCRICAO',
  ...extra,
});

export const PCD = dado('PCD');
export const LAUDO_RECENTE = dado('LAUDO_RECENTE');
export const BAIXA_RENDA = dado('BAIXA_RENDA');
export const SEM_RENDA_MEMBRO_FAMILIA = dado('SEM_RENDA_MEMBRO_FAMILIA', {
  escopo: 'MEMBRO_GRUPO',
});
export const ALGUM_SEM_RENDA = dado('ALGUM_SEM_RENDA', {
  binding: 'RESUMO_DE_GRUPO:SEM_RENDA_MEMBRO_FAMILIA',
});
export const PERFIL = dado('PERFIL', { binding: 'REGRA_DE_CALCULO:PERFIL' });
export const CONVOCACAO = dado('MODALIDADE_CONVOCACAO', {
  dominio: DADO_OPCAO,
  fonteValores: VALORES_MODALIDADE,
  binding: 'CLASSIFICACAO:MODALIDADE_CONVOCACAO',
  pontoResolucao: 'RESULTADO_FINAL',
});
export const DO_SIGAA = dado('DO_SIGAA', { binding: 'INTEGRACAO:SIGAA' });
export const FAIXA_ETARIA = dado('FAIXA_ETARIA', {
  dominio: DADO_NUMERICO,
  binding: 'ATRIBUTO_CANDIDATO:FAIXA_ETARIA',
});

/** A fase do cronograma, com as marcas que dizem o que ela é. */
export const fase = (
  codigo: string,
  ordem: number,
  marcas: Partial<Pick<FaseNoCronograma, 'coletaInscricao' | 'coletaSolicitacaoIsencao'>> = {},
): FaseNoCronograma => ({
  codigo,
  ordem,
  coletaInscricao: false,
  coletaSolicitacaoIsencao: false,
  ...marcas,
});

export const FASES = [
  fase('INSCRICAO', 1, { coletaInscricao: true }),
  fase('SOLICITACAO_ISENCAO', 2, { coletaSolicitacaoIsencao: true }),
  fase('RESULTADO_FINAL', 3),
  fase('HABILITACAO', 4),
];

/** A exigência cobrada na fase, no formulário declarado; sem declaração, no único que a fase responde. */
export const na = (
  faseCodigo: string,
  formularioCodigo: string | null = null,
): LugarDaExigencia => ({
  faseCodigo,
  formularioCodigo,
});

/** O formulário de código INSCRICAO é o da inscrição, e o de código ISENCAO_TAXA, o pedido de isenção. */
export const formulario = (
  codigo: string,
  faseCodigo: string,
  ...dados: string[]
): FormularioQueColeta => ({
  codigo,
  faseCodigo,
  daInscricao: codigo === 'INSCRICAO',
  daIsencao: codigo.endsWith('ISENCAO_TAXA'),
  dados: new Set(dados),
});

const CATALOGO = new Map(
  [
    PCD,
    LAUDO_RECENTE,
    BAIXA_RENDA,
    SEM_RENDA_MEMBRO_FAMILIA,
    ALGUM_SEM_RENDA,
    PERFIL,
    CONVOCACAO,
    DO_SIGAA,
    FAIXA_ETARIA,
  ].map((f) => [f.codigo, f] as const),
);

export function producao(parcial: Partial<ProducaoDosDados> = {}): ProducaoDosDados {
  return {
    fases: FASES,
    formularios: [formulario('INSCRICAO', 'INSCRICAO', 'PCD')],
    derivacoes: new Map(),
    catalogo: CATALOGO,
    grupos: new Map(),
    ...parcial,
  };
}

export const NOMES = {
  dado: (codigo: string) => codigo.toLocaleLowerCase('pt-BR'),
  fase: (codigo: string) => codigo.toLocaleLowerCase('pt-BR'),
};

/** Inscrição e isenção na mesma fase, com o dado que só o formulário de isenção coleta. */
export const FASE_DIVIDIDA = producao({
  fases: [
    fase('INSCRICAO', 1, { coletaInscricao: true, coletaSolicitacaoIsencao: true }),
    fase('RESULTADO_FINAL', 2),
  ],
  formularios: [
    formulario('INSCRICAO', 'INSCRICAO', 'PCD'),
    formulario('ISENCAO_TAXA', 'INSCRICAO', 'BAIXA_RENDA'),
  ],
});

export const COM_HABILITACAO = producao({
  formularios: [
    formulario('INSCRICAO', 'INSCRICAO', 'PCD'),
    formulario('HABILITACAO', 'HABILITACAO', 'LAUDO_RECENTE'),
  ],
});

export const FAMILIA: GrupoDaProducao = {
  codigo: 'FAMILIA',
  rotulo: 'Composição familiar',
  campos: ['SEM_RENDA_MEMBRO_FAMILIA'],
};
export const familiaNa = (
  formularioCodigo: string,
  faseCodigo: string,
  base: Partial<ProducaoDosDados> = {},
): ProducaoDosDados =>
  producao({
    ...base,
    formularios: [
      ...(base.formularios ?? [formulario('INSCRICAO', 'INSCRICAO', 'PCD')]),
      formulario(formularioCodigo, faseCodigo, 'SEM_RENDA_MEMBRO_FAMILIA'),
    ],
    grupos: new Map([['FAMILIA', FAMILIA]]),
  });
