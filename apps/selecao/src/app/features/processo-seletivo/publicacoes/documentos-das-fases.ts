import type {
  AtoDoProcessoDto,
  FaseComProdutosPrevistosDto,
  ProdutosPrevistosDoProcessoDto,
} from '@uniplus/shared-data/selecao';

import { itensDaConsulta } from './previstos-do-edital';

/**
 * A fase de cada documento que um item dela publicou, só nas fases em que a pessoa publica: é por
 * essas fases que ela abre o arquivo. O ato não diz a fase dele; quem diz é o item do edital.
 */
export function fasesDosDocumentos(
  consulta: ProdutosPrevistosDoProcessoDto,
): ReadonlyMap<string, string> {
  const alcancadas = consulta.fases.filter((fase) => fase.temPermissaoParaPublicar);
  return new Map(
    alcancadas.flatMap((fase) =>
      atosDaFase(consulta, fase)
        .flatMap(documentosDoAto)
        .map((documentoId) => [documentoId, fase.id] as const),
    ),
  );
}

function atosDaFase(
  consulta: ProdutosPrevistosDoProcessoDto,
  fase: FaseComProdutosPrevistosDto,
): readonly AtoDoProcessoDto[] {
  return itensDaConsulta({ ...consulta, fases: [fase], etapasSemFase: [] })
    .flatMap((item) => [item.ato, ...item.publicacoesAnteriores, ...item.correcoes])
    .flatMap((ato) => (ato ? [ato] : []));
}

function documentosDoAto(ato: AtoDoProcessoDto): readonly string[] {
  return [ato.documentoPrincipal, ...ato.anexos].map((documento) => documento.documentoAPublicarId);
}
