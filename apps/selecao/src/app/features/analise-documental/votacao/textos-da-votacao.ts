import {
  type LugarNaVotacaoDto,
  type VotacaoEncerradaDto,
  type VotacaoNaListaDto,
  type VotoRegistradoDto,
  SituacaoDaVotacaoCodigo,
} from '@uniplus/shared-data/selecao';

/**
 * Os votos que faltam são os do quórum, contados pela API: alcançado o mínimo, ainda pode haver
 * integrante sem votar.
 */
export function quantoFaltaParaEncerrar(faltam: number): string {
  if (faltam === 0) return 'Mínimo de votos alcançado';
  return faltam === 1 ? 'Falta 1 voto' : `Faltam ${faltam} votos`;
}

/** Com a votação aberta, a lista diz quanto falta; depois, o rótulo da API basta. */
export function situacaoNaLista({ situacao, faltam, euVotei }: VotacaoNaListaDto): string {
  if (situacao.codigo !== SituacaoDaVotacaoCodigo.ABERTA) return situacao.rotulo;
  const meuVoto = euVotei ? ' Você já votou.' : '';
  return `${quantoFaltaParaEncerrar(faltam)}.${meuVoto}`;
}

/** Como a tela cita um integrante; a API omite o nome que a designação não tem. */
export function nomeDoLugar({ funcao, nome, souEu }: LugarNaVotacaoDto): string {
  const quem = nome ? `${funcao.rotulo}: ${nome}` : funcao.rotulo;
  return souEu ? `${quem} (você)` : quem;
}

export function quantosNaoVotaram(quantidade: number): string {
  if (quantidade === 0) return 'Todos os integrantes já votaram.';
  if (quantidade === 1) return '1 integrante ainda não votou.';
  return `${quantidade} integrantes ainda não votaram.`;
}

type Encerramento = Pick<VotacaoEncerradaDto, 'numeroDaVotacao' | 'novaVotacao'>;

export function avisoDoEncerramento(encerrada: Encerramento | null): string {
  if (!encerrada?.novaVotacao) return 'A votação foi encerrada.';
  const { numeroDaVotacao, novaVotacao } = encerrada;
  return `A votação ${numeroDaVotacao} terminou sem decisão, e a votação ${novaVotacao} está aberta.`;
}

export function avisoDoVoto(registrado: VotoRegistradoDto | null): string {
  if (!registrado?.votacaoEncerrada) return 'Voto registrado.';
  return `Voto registrado. ${avisoDoEncerramento(registrado)}`;
}
