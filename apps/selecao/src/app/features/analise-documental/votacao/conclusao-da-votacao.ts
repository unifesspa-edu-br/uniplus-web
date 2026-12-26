import {
  type CadastroAbertoDto,
  type PedidoDeParecerDaVotacaoDto,
  type PedidoDeVotoDto,
  type VotacaoDto,
  type VotoDto,
  SituacaoDaVotacaoCodigo,
} from '@uniplus/shared-data/selecao';

import type { ConclusaoDaConsulta } from '../../comum-das-bancas/envio-conferido';
import { textoGravado } from '../parecer/conclusao-do-parecer';

type ConteudoDoVoto = Pick<PedidoDeVotoDto, 'sentido' | 'marcacoes' | 'observacao'>;

function comparavelDoVoto({ sentido, marcacoes, observacao }: ConteudoDoVoto): string {
  const marcadas = marcacoes.map(({ chave, resposta }) => JSON.stringify([chave, resposta])).sort();
  return JSON.stringify([sentido, marcadas, textoGravado(observacao)]);
}

function comparavelDoMeuVoto(voto: VotoDto | null | undefined): string {
  return voto ? comparavelDoVoto({ ...voto, sentido: voto.sentido.codigo }) : '';
}

function estaAberta({ situacao }: VotacaoDto): boolean {
  return situacao.codigo === SituacaoDaVotacaoCodigo.ABERTA;
}

/**
 * Reconhece o voto pelo próprio voto da votação em curso, o único que a consulta traz. «Não
 * registrado» só se diz enquanto a mesma votação segue aberta como estava antes do envio.
 */
export function conclusaoDoVoto(antes: VotoDto | null | undefined, enviado: PedidoDeVotoDto) {
  const doEnvio = comparavelDoVoto(enviado);
  const deAntes = comparavelDoMeuVoto(antes);
  return (votacao: VotacaoDto): ConclusaoDaConsulta => {
    if (votacao.numeroDaVotacao !== enviado.numeroDaVotacao) return 'diferente';
    const lido = comparavelDoMeuVoto(votacao.minhaParticipacao.meuVoto);
    if (lido === doEnvio) return 'registrado';
    return estaAberta(votacao) && lido === deAntes ? 'nao-registrado' : 'diferente';
  };
}

/** Mostra que a votação encerrou, e não quem a encerrou. */
export function conclusaoDoEncerramento(numeroDaVotacao: number) {
  return (votacao: VotacaoDto): ConclusaoDaConsulta => {
    if (votacao.votacaoAnteriorSemDecisao === numeroDaVotacao) return 'registrado';
    if (votacao.numeroDaVotacao !== numeroDaVotacao) return 'diferente';
    return estaAberta(votacao) ? 'nao-registrado' : 'registrado';
  };
}

interface Decisao {
  readonly motivoId?: string | null;
  readonly fundamentacao?: string | null;
  readonly itensDoEdital?: readonly string[] | null;
}

function comparavelDaDecisao({ motivoId, fundamentacao, itensDoEdital }: Decisao): string {
  const itens = (itensDoEdital ?? []).map(textoGravado);
  return JSON.stringify([motivoId ?? null, textoGravado(fundamentacao), itens]);
}

/** Reconhece o parecer final pelo que vale no cadastro depois do envio. */
export function conclusaoDoParecerFinal(
  anteriorId: string | null,
  enviado: PedidoDeParecerDaVotacaoDto,
) {
  return ({ parecerVigente }: CadastroAbertoDto): ConclusaoDaConsulta => {
    if (!parecerVigente || parecerVigente.parecerId === anteriorId) return 'nao-registrado';
    const igual = comparavelDaDecisao(parecerVigente) === comparavelDaDecisao(enviado);
    return igual ? 'registrado' : 'diferente';
  };
}
