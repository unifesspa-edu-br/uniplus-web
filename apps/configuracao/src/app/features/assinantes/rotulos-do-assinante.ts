import {
  AssinanteDto,
  SituacaoDoCadastroDeAssinanteCodigo,
} from '@uniplus/shared-data/configuracao';
import { formatarDataBr } from '@uniplus/shared-utils';

const inativo = ({ situacao }: AssinanteDto): boolean =>
  situacao.codigo === SituacaoDoCadastroDeAssinanteCodigo.INATIVA;

/** Só se reenvia o convite de quem está ativo e ainda não aceitou. */
export function aguardaAceite(assinante: AssinanteDto): boolean {
  return !inativo(assinante) && !assinante.aceiteVigente;
}

/** O aceite de quem está inativo não vale: a reativação pede outro. */
export function rotuloDoAceite(assinante: AssinanteDto): string {
  if (inativo(assinante)) return 'Pede novo aceite ao reativar';
  const situacao = assinante.aceiteVigente ? 'Vigente' : 'Pendente';
  const quando = formatarDataBr(assinante.ultimoAceiteEm, 'short');
  return quando ? `${situacao} (último aceite em ${quando})` : situacao;
}
