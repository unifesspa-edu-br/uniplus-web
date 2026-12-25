import type { AnaliseComBancasDoProcessoDto, LocalDaBanca } from '@uniplus/shared-data/selecao';

/** Uma banca que o processo publicado declara, com o lugar dela para consultar a composição. */
export interface BancaDoProcesso {
  readonly nome: string;
  /** Códigos das categorias de documento que a banca julga; vazio quando não há recorte. */
  readonly recorte: readonly string[];
  readonly local: LocalDaBanca;
}

/** As bancas de uma fase ou de uma etapa, com a unidade que cuida delas. */
export interface GrupoDeBancas {
  readonly chave: string;
  readonly titulo: string;
  readonly unidade: string;
  readonly bancas: readonly BancaDoProcesso[];
}

export function tituloDaFase(nome: string): string {
  return `Fase ${nome}`;
}

/** As modalidades só entram no nome quando outra análise do mesmo lugar tem o mesmo rótulo. */
function nomeDaBanca(
  analise: AnaliseComBancasDoProcessoDto,
  numero: number,
  doLugar: readonly AnaliseComBancasDoProcessoDto[],
): string {
  const nome = analise.bancas.length > 1 ? `${analise.rotulo} ${numero}` : analise.rotulo;
  const repetido = doLugar.filter((outra) => outra.rotulo === analise.rotulo).length > 1;
  return repetido && analise.modalidades.length > 0
    ? `${nome} — modalidades ${analise.modalidades.join(', ')}`
    : nome;
}

function bancasDaAnalise(
  processoId: string,
  analise: AnaliseComBancasDoProcessoDto,
  doLugar: readonly AnaliseComBancasDoProcessoDto[],
): BancaDoProcesso[] {
  const faseId = analise.fase.id;
  const etapaId = analise.etapa?.id ?? null;
  return analise.bancas.map(({ bancaId, numero }) => ({
    nome: nomeDaBanca(analise, numero, doLugar),
    recorte: analise.categorias,
    local: { processoId, faseId, etapaId, bancaId },
  }));
}

function chaveDoLugar({ fase, etapa }: AnaliseComBancasDoProcessoDto): string {
  return etapa ? `etapa-${etapa.id}` : `fase-${fase.id}`;
}

function grupoDoLugar(
  processoId: string,
  chave: string,
  doLugar: readonly AnaliseComBancasDoProcessoDto[],
): GrupoDeBancas {
  const [{ fase, etapa, unidade }] = doLugar;
  return {
    chave,
    titulo: etapa ? `Etapa ${etapa.nome} da fase ${fase.nome}` : tituloDaFase(fase.nome),
    unidade: `${unidade.sigla} — ${unidade.nome}`,
    bancas: doLugar.flatMap((analise) => bancasDaAnalise(processoId, analise, doLugar)),
  };
}

/** As bancas agrupadas por fase e por etapa, na ordem em que as análises chegam. */
export function gruposDeBancas(
  processoId: string,
  analises: readonly AnaliseComBancasDoProcessoDto[],
): GrupoDeBancas[] {
  const porLugar = new Map<string, AnaliseComBancasDoProcessoDto[]>();
  for (const analise of analises) {
    const chave = chaveDoLugar(analise);
    porLugar.set(chave, [...(porLugar.get(chave) ?? []), analise]);
  }
  return [...porLugar].map(([chave, doLugar]) => grupoDoLugar(processoId, chave, doLugar));
}
