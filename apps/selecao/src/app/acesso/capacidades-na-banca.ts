import type {
  BancaDeAvaliacaoDto,
  BancaDeHomologacaoDto,
  LocalDaBancaDeAvaliacao,
} from '@uniplus/shared-data/selecao';

/**
 * O que a pessoa pode fazer no processo pelas bancas em que está designada. É o tipo que a guarda, a
 * lista, o acompanhamento e as telas consomem; quem lê a API entrega o contrato já neste formato.
 */
export interface CapacidadesNaBanca {
  readonly gerarEnvioAoInep: boolean;
  readonly importarRetornoDoInep: boolean;
  readonly consultarRetornoDoInep: boolean;
  readonly consultarEnviosDoInep: boolean;
  readonly resolverConflitoDoInep: boolean;
  readonly decidirHomologacao: boolean;
  readonly bancasDeHomologacao: readonly BancaDeHomologacaoDto[];
  readonly bancasDeAvaliacao: readonly BancaDeAvaliacaoDto[];
}

/** Sem designação, sem concessão ou sem banca elegível a consulta devolve tudo falso. */
export const SEM_CAPACIDADES: CapacidadesNaBanca = {
  gerarEnvioAoInep: false,
  importarRetornoDoInep: false,
  consultarRetornoDoInep: false,
  consultarEnviosDoInep: false,
  resolverConflitoDoInep: false,
  decidirHomologacao: false,
  bancasDeHomologacao: [],
  bancasDeAvaliacao: [],
};

/** A entrada nas notas do ENEM é oferecida a quem gera o envio ou importa o retorno. */
export function podeAgirNasNotasDoEnem(capacidades: CapacidadesNaBanca): boolean {
  return capacidades.gerarEnvioAoInep || capacidades.importarRetornoDoInep;
}

export function podeResolverConflitoDoInep(capacidades: CapacidadesNaBanca): boolean {
  return capacidades.resolverConflitoDoInep === true;
}

/** Quem só consulta chega pelo endereço e vê os históricos: qualquer ato do INEP abre a tela. */
export function podeEntrarNasNotasDoEnem(capacidades: CapacidadesNaBanca): boolean {
  return (
    podeAgirNasNotasDoEnem(capacidades) ||
    podeResolverConflitoDoInep(capacidades) ||
    capacidades.consultarRetornoDoInep ||
    capacidades.consultarEnviosDoInep
  );
}

/** Único lugar que conhece o nome do campo, que ainda pode mudar por decisão do líder técnico. */
export function podeDecidirAHomologacao(capacidades: CapacidadesNaBanca): boolean {
  return capacidades.decidirHomologacao;
}

/** A análise documental é oferecida a quem avalia em ao menos uma banca do processo. */
export function podeAnalisarDocumentos(capacidades: CapacidadesNaBanca): boolean {
  return bancasDaAnalise(capacidades).length > 0;
}

/** A banca que decide por votação não faz a análise por uma só pessoa. */
export function bancasDaAnalise(capacidades: CapacidadesNaBanca): readonly BancaDeAvaliacaoDto[] {
  return capacidades.bancasDeAvaliacao.filter(
    (banca) => banca.modoDeDeliberacao !== 'COLEGIADA_COM_VOTACAO',
  );
}

export function bancaDeAvaliacao(
  capacidades: CapacidadesNaBanca,
  local: LocalDaBancaDeAvaliacao,
): BancaDeAvaliacaoDto | null {
  const daRota = (banca: BancaDeAvaliacaoDto): boolean =>
    banca.faseId === local.faseId &&
    banca.etapaId === local.etapaId &&
    banca.bancaId === local.bancaId;
  return bancasDaAnalise(capacidades).find(daRota) ?? null;
}
