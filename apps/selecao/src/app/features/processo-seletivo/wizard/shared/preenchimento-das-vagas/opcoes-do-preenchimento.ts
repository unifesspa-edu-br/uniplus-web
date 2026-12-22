import { TipoRegraCodigo, type RegraCatalogoDto } from '@uniplus/shared-data/selecao';

export interface OpcoesDoPreenchimento {
  readonly ocupacao: readonly RegraCatalogoDto[];
  readonly quadro: readonly RegraCatalogoDto[];
  readonly momento: readonly RegraCatalogoDto[];
  readonly conjunto: readonly string[];
}

function mesmoConjunto(codigos: readonly string[], conjunto: readonly string[]): boolean {
  const primeiro = new Set(codigos);
  const segundo = new Set(conjunto);
  return primeiro.size === segundo.size && [...primeiro].every((codigo) => segundo.has(codigo));
}

interface Entrada {
  regras: readonly RegraCatalogoDto[];
  conjunto: readonly string[];
  temOfertaAberta: boolean;
}

function aceita(codigos: readonly string[] | null | undefined, entrada: Entrada): boolean {
  return codigos == null ? entrada.temOfertaAberta : mesmoConjunto(codigos, entrada.conjunto);
}

function aceitaOcupacao(r: RegraCatalogoDto, entrada: Entrada): boolean {
  return (
    r.tipo.codigo === TipoRegraCodigo.REGRA_OCUPACAO_VAGAS && aceita(r.ordemDeOcupacao, entrada)
  );
}

function aceitaQuadro(r: RegraCatalogoDto, entrada: Entrada): boolean {
  return (
    r.tipo.codigo === TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO &&
    aceita(
      r.quadroDeRemanejamento?.map((l) => l.modalidadeCodigo),
      entrada,
    )
  );
}

export function opcoesDoMomento(regras: readonly RegraCatalogoDto[]): readonly RegraCatalogoDto[] {
  return regras.filter((r) => r.tipo.codigo === TipoRegraCodigo.REGRA_MOMENTO_REMANEJAMENTO);
}

export function opcoesDoPreenchimento(entrada: Entrada): OpcoesDoPreenchimento {
  const { regras, conjunto } = entrada;
  return {
    conjunto,
    ocupacao: regras.filter((r) => aceitaOcupacao(r, entrada)),
    quadro: regras.filter((r) => aceitaQuadro(r, entrada)),
    momento: opcoesDoMomento(regras),
  };
}
