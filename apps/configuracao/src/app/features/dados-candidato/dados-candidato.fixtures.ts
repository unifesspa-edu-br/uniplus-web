import { SituacaoDaAprovacaoCodigo } from '@uniplus/shared-data/configuracao';
import {
  ClassificacaoDeProtecaoCodigo,
  EscopoDadoCodigo,
  HipoteseLegalTratamentoCodigo,
} from '@uniplus/shared-data/configuracao';
import { ItemParaSolicitarRequestCadastro } from '@uniplus/shared-data/configuracao';
import {
  OperadorCodigo,
  TipoDoDadoCodigo,
  QuantidadeDeValoresCodigo,
  OrigemDadoCodigo,
  FonteValoresDadoCodigo,
  type DadoCandidatoDto,
  type DadoCandidatoView,
  type DadoDeManutencaoDto,
  type DadoDoCatalogoDto,
} from '@uniplus/shared-data/configuracao';

const APROVADA = {
  situacao: { codigo: SituacaoDaAprovacaoCodigo.APROVADA, rotulo: 'Aprovada' },
  solicitadaEm: null,
  decididaEm: null,
  classificacaoRecomendada: null,
  justificativa: null,
  aceitaEm: null,
  ciclo: 0,
  manifestadaEm: null,
  manifestacaoDesfavoravel: false,
  manifestacoesNoCiclo: 0,
};

/** O dado como a leitura administrativa o devolve: no envelope. */
export const emManutencao = (dado: DadoCandidatoDto): DadoDeManutencaoDto => ({
  dado,
  operadoresAdmitidos: [],
});

/** O dado como a leitura pública do catálogo o devolve: no envelope, com os operadores declarados. */
export const noCatalogo = (dado: DadoCandidatoView): DadoDoCatalogoDto => ({
  dado,
  operadoresAdmitidos: [
    { codigo: OperadorCodigo.IGUAL, rotulo: 'é' },
    { codigo: OperadorCodigo.DIFERENTE, rotulo: 'não é' },
  ],
});

export const codigoComRotulo = <T extends string>(codigo: T, rotulo: string) => ({
  codigo,
  rotulo,
});

type Definicao = DadoCandidatoDto['definicao'];

export const tipoSimOuNao = { codigo: TipoDoDadoCodigo.SIM_OU_NAO, rotulo: 'Sim ou não' };
export const tipoOpcao = { codigo: TipoDoDadoCodigo.OPCAO, rotulo: 'Opção' };
export const tipoNumerico = { codigo: TipoDoDadoCodigo.NUMERICO, rotulo: 'Número' };
export const tipoTexto = { codigo: TipoDoDadoCodigo.TEXTO, rotulo: 'Texto' };
export const valorUnico = { codigo: QuantidadeDeValoresCodigo.VALOR_UNICO, rotulo: 'Um valor' };
export const variosValores = {
  codigo: QuantidadeDeValoresCodigo.VARIOS_VALORES,
  rotulo: 'Vários valores',
};
export const origemDeclarada = { codigo: OrigemDadoCodigo.DECLARADO, rotulo: 'Declarado' };
export const origemCalculada = { codigo: OrigemDadoCodigo.CALCULADO, rotulo: 'Calculado' };
export const fonteCatalogo = { codigo: FonteValoresDadoCodigo.CATALOGO, rotulo: 'Catálogo' };
export const fonteDoProcesso = {
  codigo: FonteValoresDadoCodigo.OPCOES_DO_PROCESSO,
  rotulo: 'Processo',
};

export const comDefinicao = (
  dado: DadoCandidatoDto,
  parte: Partial<Definicao>,
): DadoCandidatoDto => ({ ...dado, definicao: { ...dado.definicao, ...parte } });

export const comResolucao = (
  dado: DadoCandidatoDto,
  parte: Partial<Definicao['resolucao']>,
): DadoCandidatoDto => ({
  ...dado,
  definicao: { ...dado.definicao, resolucao: { ...dado.definicao.resolucao, ...parte } },
});

export const comProtecao = (
  dado: DadoCandidatoDto,
  parte: Partial<Definicao['protecao']>,
): DadoCandidatoDto => ({
  ...dado,
  definicao: { ...dado.definicao, protecao: { ...dado.definicao.protecao, ...parte } },
});

export const comValoresDeclarados = (
  dado: DadoCandidatoDto,
  declarados: Definicao['valores']['declarados'],
  fonte: Definicao['valores']['fonte'] = dado.definicao.valores.fonte,
): DadoCandidatoDto => ({
  ...dado,
  definicao: { ...dado.definicao, valores: { fonte, declarados } },
});

const ROTULOS_DE_APROVACAO = {
  PENDENTE: 'Pendente',
  SOLICITADA: 'Solicitada',
  APROVADA: 'Aprovada',
  AJUSTE_RECOMENDADO: 'Ajuste recomendado',
  DEVOLVIDA: 'Devolvida',
} satisfies Record<SituacaoDaAprovacaoCodigo, string>;

export const comAprovacao = (
  dado: DadoCandidatoDto,
  situacao: keyof typeof ROTULOS_DE_APROVACAO,
  classificacaoRecomendada: string | null = null,
  justificativa: string | null = null,
): DadoCandidatoDto =>
  comProtecao(dado, {
    aprovacao: {
      ...APROVADA,
      situacao: situacaoDoDado(situacao),
      classificacaoRecomendada: classificacaoDaRecomendacao(classificacaoRecomendada),
      justificativa,
    },
  });

function situacaoDoDado(situacao: keyof typeof ROTULOS_DE_APROVACAO) {
  return codigoComRotulo(SituacaoDaAprovacaoCodigo[situacao], ROTULOS_DE_APROVACAO[situacao]);
}

function classificacaoDaRecomendacao(codigo: string | null) {
  if (!codigo) return null;
  const valor = ClassificacaoDeProtecaoCodigo[codigo as keyof typeof ClassificacaoDeProtecaoCodigo];
  const rotulos: Partial<Record<ClassificacaoDeProtecaoCodigo, string>> = {
    SENSIVEL: 'Pessoal sensível',
    IDENTIFICADOR: 'Identificador',
  };
  return codigoComRotulo(valor, rotulos[valor] ?? codigo);
}

/** Dado declarado de sim ou não: o mais simples de editar. */
export const trabalha: DadoCandidatoDto = {
  id: '01960000-0000-7000-0000-0000000000a1',
  codigo: 'TRABALHA',
  descritivo: {
    nome: 'Trabalha',
    descricao: 'Se o candidato trabalha.',
    componenteExibicao: null,
  },
  definicao: {
    dominio: tipoSimOuNao,
    cardinalidade: valorUnico,
    escopo: codigoComRotulo(EscopoDadoCodigo.CANDIDATO, 'Candidato'),
    formato: null,
    valores: { fonte: null, declarados: [] },
    resolucao: {
      origem: origemDeclarada,
      pontoResolucao: 'INSCRICAO',
      binding: 'CAMPO_FORMULARIO:TRABALHA',
    },
    protecao: {
      classificacao: codigoComRotulo(ClassificacaoDeProtecaoCodigo.PESSOAL, 'Pessoal'),
      finalidade: 'Classificar a reserva de vagas.',
      hipoteseLegal: codigoComRotulo(
        HipoteseLegalTratamentoCodigo.EXECUCAO_POLITICAS_PUBLICAS,
        'Execução de políticas públicas',
      ),
      aprovacao: APROVADA,
    },
  },
  semeadoPeloSistema: false,
  ativo: true,
  regrasPadrao: [],
};

/** Dado declarado categórico, com um valor. */
export const corRaca: DadoCandidatoDto = {
  ...trabalha,
  id: '01960000-0000-7000-0000-0000000000f1',
  codigo: 'COR_RACA',
  descritivo: {
    nome: 'Cor ou raça',
    descricao: 'Cor ou raça autodeclarada.',
    componenteExibicao: null,
  },
  definicao: {
    ...trabalha.definicao,
    dominio: tipoOpcao,
    valores: {
      fonte: fonteCatalogo,
      declarados: [
        { codigo: 'PRETA', descricao: 'Preta', ordem: 0, ativo: true, orientacao: null },
      ],
    },
    resolucao: { ...trabalha.definicao.resolucao, binding: 'CAMPO_FORMULARIO:COR_RACA' },
    protecao: {
      ...trabalha.definicao.protecao,
      classificacao: codigoComRotulo(ClassificacaoDeProtecaoCodigo.SENSIVEL, 'Pessoal sensível'),
      finalidade: 'Reserva de vagas.',
      hipoteseLegal: codigoComRotulo(
        HipoteseLegalTratamentoCodigo.CUMPRIMENTO_OBRIGACAO_LEGAL,
        'Cumprimento de obrigação legal',
      ),
    },
  },
};

export const comValores = (dado: DadoCandidatoDto = corRaca): DadoCandidatoDto =>
  comValoresDeclarados(dado, [
    { codigo: 'PRETA', descricao: 'Preta', ordem: 0, ativo: true, orientacao: null },
    { codigo: 'PARDA', descricao: 'Parda', ordem: 1, ativo: false, orientacao: null },
    { codigo: 'BRANCA', descricao: 'Branca', ordem: 2, ativo: true, orientacao: null },
  ]);

export const derivado: DadoCandidatoDto = {
  ...comResolucao(trabalha, { origem: origemCalculada, binding: 'REGRA_DE_CALCULO:PERFIL' }),
  id: '01960000-0000-7000-0000-0000000000d1',
  codigo: 'PERFIL',
  descritivo: { ...trabalha.descritivo, nome: 'Perfil' },
};

export const agregado: DadoCandidatoDto = {
  ...comResolucao(derivado, { binding: 'RESUMO_DE_GRUPO:RENDA' }),
  id: '01960000-0000-7000-0000-0000000000e1',
  codigo: 'PERFIL_FAMILIAR',
  descritivo: { ...derivado.descritivo, nome: 'Perfil familiar' },
};

export const quilombola: DadoCandidatoView = {
  id: 'q',
  codigo: 'QUILOMBOLA',
  nome: 'Quilombola',
  descricao: 'Se o candidato é quilombola.',
  dominio: tipoSimOuNao,
  origem: origemDeclarada,
  cardinalidade: valorUnico,
  valoresDominio: null,
  pontoResolucao: 'INSCRICAO',
  binding: 'CAMPO_FORMULARIO:QUILOMBOLA',
  valoresDominioDeclarados: null,
  fonteValores: null,
  ativo: true,
  escopo: codigoComRotulo(EscopoDadoCodigo.CANDIDATO, 'Candidato'),
  classificacaoProtecao: codigoComRotulo(ClassificacaoDeProtecaoCodigo.PESSOAL, 'Pessoal'),
  hipoteseLegal: codigoComRotulo(
    HipoteseLegalTratamentoCodigo.EXECUCAO_POLITICAS_PUBLICAS,
    'Execução de políticas públicas',
  ),
  finalidadeTratamento: 'Classificar a reserva de vagas.',
  protecaoAprovada: true,
  dependencias: [],
};

export const FASES_DA_API = [
  { id: 'f1', codigo: 'INSCRICAO', nome: 'Inscrição', descricao: null },
  { id: 'f2', codigo: 'HOMOLOGACAO_INSCRICOES', nome: 'Homologação', descricao: null },
];

export const pendencia = (dado: DadoCandidatoDto) => ({
  tipo: ItemParaSolicitarRequestCadastro.DADO_DO_CANDIDATO,
  id: dado.id,
  codigo: dado.codigo,
  nome: dado.descritivo.nome,
  classificacaoProtecao: dado.definicao.protecao.classificacao,
  finalidadeTratamento: dado.definicao.protecao.finalidade,
  hipoteseLegal: dado.definicao.protecao.hipoteseLegal,
  aprovacao: {
    ...APROVADA,
    situacao: { codigo: SituacaoDaAprovacaoCodigo.PENDENTE, rotulo: 'Pendente' },
  },
});
