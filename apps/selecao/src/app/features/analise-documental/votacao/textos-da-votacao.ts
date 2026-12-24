import { type VotacaoNaListaDto, SituacaoDaVotacaoCodigo } from '@uniplus/shared-data/selecao';

/** Os votos que faltam são os do quórum, contados pela API. */
export function quantoFaltaParaEncerrar(faltam: number): string {
  if (faltam === 0) return 'Votos completos';
  return faltam === 1 ? 'Falta 1 voto' : `Faltam ${faltam} votos`;
}

/** Com a votação aberta, a lista diz quanto falta; depois, o rótulo da API basta. */
export function situacaoNaLista({ situacao, faltam, euVotei }: VotacaoNaListaDto): string {
  if (situacao.codigo !== SituacaoDaVotacaoCodigo.ABERTA) return situacao.rotulo;
  const meuVoto = euVotei ? ' Você já votou.' : '';
  return `${quantoFaltaParaEncerrar(faltam)}.${meuVoto}`;
}
