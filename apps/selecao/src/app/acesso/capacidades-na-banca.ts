import {
  ModoDeDeliberacao,
  PapelDaBancaCodigo,
  type BancaComSessoesDto,
  type BancaDeAvaliacaoDto,
  type BancaDeRecursoDto,
  type CapacidadesNaBancaDto,
  type LocalDaBancaDeAvaliacao,
} from '@uniplus/shared-data/selecao';

/**
 * O que a pessoa pode fazer no processo pelas bancas em que está designada. É o tipo que a guarda, a
 * lista, o acompanhamento e as telas consomem; quem lê a API entrega o contrato já neste formato.
 */
export type CapacidadesNaBanca = CapacidadesNaBancaDto;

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
  emitirParecerDaClassificacao: false,
  bancasDaClassificacao: [],
  bancasDeRecurso: [],
  bancasComSessoes: [],
};

export function rotaDosRecursos(processoId: string, banca: BancaDeRecursoDto): string[] {
  return [
    '/processo-seletivo',
    processoId,
    'fases',
    banca.faseId,
    'bancas',
    banca.bancaId,
    'recursos',
  ];
}

export function bancaDeRecurso(
  capacidades: CapacidadesNaBanca,
  faseId: string,
  bancaId: string,
): BancaDeRecursoDto | null {
  return (
    (capacidades.bancasDeRecurso ?? []).find(
      (banca) => banca.faseId === faseId && banca.bancaId === bancaId,
    ) ?? null
  );
}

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

export function podeEmitirParecerDaClassificacao(capacidades: CapacidadesNaBanca): boolean {
  return capacidades.emitirParecerDaClassificacao === true;
}

/** A análise documental é oferecida a quem avalia em ao menos uma banca do processo. */
export function podeAnalisarDocumentos(capacidades: CapacidadesNaBanca): boolean {
  return bancasDaAnalise(capacidades).length > 0;
}

export function bancasDaAnalise(capacidades: CapacidadesNaBanca): readonly BancaDeAvaliacaoDto[] {
  return capacidades.bancasDeAvaliacao.filter(fazAnalisePorUmaPessoa);
}

/** A banca que decide por votação não faz a análise por uma só pessoa. */
export function fazAnalisePorUmaPessoa(banca: BancaDeAvaliacaoDto): boolean {
  return !ehBancaDePreAnalise(banca) && !decidePorVotacao(banca);
}

export function decidePorVotacao(banca: BancaDeAvaliacaoDto): boolean {
  return (
    !ehBancaDePreAnalise(banca) &&
    banca.modoDeDeliberacao === ModoDeDeliberacao.COLEGIADA_COM_VOTACAO
  );
}

/** A banca de pré-análise confere e pede reenvio; as demais bancas de avaliação analisam. */
export function ehBancaDePreAnalise(banca: BancaDeAvaliacaoDto): boolean {
  return banca.papel === PapelDaBancaCodigo.CONFERE_E_PEDE_REENVIO;
}

/** A pré-análise é oferecida a quem avalia em ao menos uma banca de pré-análise do processo. */
export function podePreAnalisar(capacidades: CapacidadesNaBanca): boolean {
  return capacidades.bancasDeAvaliacao.some(ehBancaDePreAnalise);
}

/** A votação é oferecida a quem vota ou conduz em ao menos uma banca que decide assim. */
export function podeVotarNaBanca(capacidades: CapacidadesNaBanca): boolean {
  return capacidades.bancasDeAvaliacao.some(decidePorVotacao);
}

export function bancaDeAvaliacao(
  capacidades: CapacidadesNaBanca,
  local: LocalDaBancaDeAvaliacao,
): BancaDeAvaliacaoDto | null {
  return bancaDoLocal(capacidades.bancasDeAvaliacao, local);
}

/** A agenda é oferecida a quem a API informa ao menos uma banca com sessões. */
export function podeAbrirSessoes(capacidades: CapacidadesNaBanca): boolean {
  return capacidades.bancasComSessoes.length > 0;
}

export function bancaComSessoes(
  capacidades: CapacidadesNaBanca,
  local: LocalDaBancaDeAvaliacao,
): BancaComSessoesDto | null {
  return bancaDoLocal(capacidades.bancasComSessoes, local);
}

function bancaDoLocal<T extends Omit<LocalDaBancaDeAvaliacao, 'processoId'>>(
  bancas: readonly T[],
  local: LocalDaBancaDeAvaliacao,
): T | null {
  const daRota = (banca: T): boolean =>
    banca.faseId === local.faseId &&
    banca.etapaId === local.etapaId &&
    banca.bancaId === local.bancaId;
  return bancas.find(daRota) ?? null;
}
