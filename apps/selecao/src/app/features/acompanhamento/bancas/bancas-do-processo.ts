import type { LocalDaBanca, ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';

type FaseDoProcesso = ProcessoSeletivoDto['cronogramaFases'][number];
type EtapaDoProcesso = ProcessoSeletivoDto['etapas'][number];

/** Uma banca que o processo publicado declara, com o lugar dela para consultar a composição. */
export interface BancaDoProcesso {
  readonly nome: string;
  /** Códigos das categorias de documento que a banca julga; vazio quando não há recorte. */
  readonly recorte: readonly string[];
  readonly local: LocalDaBanca;
}

/** As bancas de uma fase ou de uma etapa, com a unidade que responde pela fase. */
export interface GrupoDeBancas {
  readonly chave: string;
  readonly titulo: string;
  readonly unidade: string | null;
  readonly bancas: readonly BancaDoProcesso[];
}

function unidadeDaFase(fase: FaseDoProcesso): string | null {
  const unidade = fase.cronograma.unidadeResponsavel;
  return unidade ? `${unidade.sigla} — ${unidade.nome}` : null;
}

type BancaDaFase = FaseDoProcesso['bancasRequeridas'][number];
type BancaDaEtapa = EtapaDoProcesso['bancas'][number];

function bancaDaFase(
  processo: ProcessoSeletivoDto,
  fase: FaseDoProcesso,
  banca: BancaDaFase,
): BancaDoProcesso {
  return {
    nome: banca.nome,
    recorte: banca.candidatosAtendidos.map((categoria) => categoria.codigo),
    local: { processoId: processo.id, faseId: fase.id, etapaId: null, bancaId: banca.id },
  };
}

function bancaDaEtapa(
  processo: ProcessoSeletivoDto,
  fase: FaseDoProcesso,
  etapa: EtapaDoProcesso,
  banca: BancaDaEtapa,
): BancaDoProcesso {
  const local = { processoId: processo.id, faseId: fase.id, etapaId: etapa.id, bancaId: banca.id };
  return { nome: banca.nome, recorte: [], local };
}

export function tituloDaFase(nome: string): string {
  return `Fase ${nome}`;
}

function grupoDaFase(
  processo: ProcessoSeletivoDto,
  fase: FaseDoProcesso,
  nomeDaFase: (codigo: string) => string,
): GrupoDeBancas {
  return {
    chave: `fase-${fase.id}`,
    titulo: tituloDaFase(nomeDaFase(fase.codigo)),
    unidade: unidadeDaFase(fase),
    bancas: fase.bancasRequeridas.map((banca) => bancaDaFase(processo, fase, banca)),
  };
}

function faseDaEtapa(
  processo: ProcessoSeletivoDto,
  etapa: EtapaDoProcesso,
): FaseDoProcesso | undefined {
  return processo.cronogramaFases.find(
    (candidata) => candidata.codigo === etapa.identificacao.faseCodigo,
  );
}

function grupoDaEtapa(
  processo: ProcessoSeletivoDto,
  etapa: EtapaDoProcesso,
  nomeDaFase: (codigo: string) => string,
): GrupoDeBancas | null {
  const fase = faseDaEtapa(processo, etapa);
  // A API serve a banca da etapa pela fase dela: sem fase não há rota para consultar.
  if (fase === undefined || etapa.bancas.length === 0) return null;
  return {
    chave: `etapa-${etapa.id}`,
    titulo: `Etapa ${etapa.identificacao.nome} da fase ${nomeDaFase(fase.codigo)}`,
    unidade: unidadeDaFase(fase),
    bancas: etapa.bancas.map((banca) => bancaDaEtapa(processo, fase, etapa, banca)),
  };
}

/**
 * As bancas que o processo publicado declara, agrupadas por fase e por etapa, na ordem em que o
 * processo as traz. O nome da fase vem de quem chama; sem ele, vale o código.
 */
export function gruposDeBancas(
  processo: ProcessoSeletivoDto,
  nomeDaFase: (codigo: string) => string,
): GrupoDeBancas[] {
  const dasFases = processo.cronogramaFases
    .filter((fase) => fase.bancasRequeridas.length > 0)
    .map((fase) => grupoDaFase(processo, fase, nomeDaFase));
  const dasEtapas = processo.etapas
    .map((etapa) => grupoDaEtapa(processo, etapa, nomeDaFase))
    .filter((grupo): grupo is GrupoDeBancas => grupo !== null);
  return [...dasFases, ...dasEtapas];
}
