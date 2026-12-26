import { formatarDataBr, hojeNoFusoInstitucional } from '@uniplus/shared-utils';

import type { LeituraDaLinha } from './linha-do-cadastro';
import { podeConduzir } from './trabalho-da-banca';

const SEM_REGRAS =
  'As regras desta chamada não estão carregadas. Aguarde ou atualize a página antes de assumir.';
const SEM_ESCOLHA = 'Nesta banca quem avalia não escolhe os cadastros.';
const SEM_PERMISSAO_PARA_ASSUMIR = 'Os cadastros desta chamada ainda não podem ser assumidos.';

/** O que fazer na banca em que quem avalia não escolhe os cadastros, conforme quem lê. */
export function textoDeQuemNaoEscolhe(conduz: boolean): string {
  const providencia = conduz
    ? 'Você pode atribuir este cadastro na lista de cadastros da banca.'
    : 'Peça a atribuição à presidência.';
  return `${SEM_ESCOLHA} ${providencia}`;
}

/**
 * Por que o cadastro disponível não pode ser assumido agora, com todos os motivos, na ordem em que
 * a API os recusa; nulo quando pode. A API confere de novo no envio.
 */
export function impedimentoParaAssumir(chamadaId: string, leitura: LeituraDaLinha): string | null {
  const { resumo, agora } = leitura;
  const regras = resumo?.chamadas.find((chamada) => chamada.id === chamadaId);
  if (!resumo || !regras) return SEM_REGRAS;
  const semEscolha = textoDeQuemNaoEscolhe(podeConduzir(leitura.trabalho, resumo));
  const motivos = [
    regras.permiteAssumir ? null : motivoDeNaoPermitir(regras.analiseComecaEm, agora, semEscolha),
    motivoDoLimite(regras.limite, resumo.minhasEmAnalise),
  ];
  return motivos.filter((motivo) => motivo !== null).join(' ') || null;
}

export function quantidadeDeCadastros(quantidade: number): string {
  return `${quantidade} ${quantidade === 1 ? 'cadastro' : 'cadastros'}`;
}

/** Quem decide é `permiteAssumir`; a data só escolhe como explicar a recusa. */
function motivoDeNaoPermitir(
  comecaEm: string | null | undefined,
  agora: Date,
  semEscolha: string,
): string {
  if (comecaEm === undefined) return SEM_PERMISSAO_PARA_ASSUMIR;
  if (comecaEm === null || comecaEm <= hojeNoFusoInstitucional(agora)) return semEscolha;
  return `A análise dos cadastros desta chamada ainda não começou. Ela começa em ${formatarDataBr(comecaEm)}.`;
}

function motivoDoLimite(limite: number | null, emAnalise: number): string | null {
  if (limite === null || emAnalise < limite) return null;
  return `Você já tem ${quantidadeDeCadastros(emAnalise)} em análise. Nesta banca cada pessoa fica com no máximo ${quantidadeDeCadastros(limite)} em análise.`;
}
