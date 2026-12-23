import { formatarDataBr } from '@uniplus/shared-utils';

import type { LeituraDaLinha } from './linha-do-cadastro';

const SEM_REGRAS =
  'As regras desta chamada não estão carregadas. Aguarde ou atualize a lista antes de assumir.';
const SEM_ESCOLHA =
  'Nesta banca quem avalia não escolhe os cadastros. Peça a atribuição à presidência.';
const SEM_PERMISSAO_PARA_ASSUMIR = 'Os cadastros desta chamada ainda não podem ser assumidos.';

/**
 * Por que o cadastro disponível não pode ser assumido agora, com todos os motivos, na ordem em que
 * a API os recusa; nulo quando pode. A API confere de novo no envio.
 */
export function impedimentoParaAssumir(chamadaId: string, leitura: LeituraDaLinha): string | null {
  const { resumo, agora } = leitura;
  const regras = resumo?.chamadas.find((chamada) => chamada.id === chamadaId);
  if (!resumo || !regras) return SEM_REGRAS;
  const motivos = [
    regras.permiteAssumir ? null : motivoDeNaoPermitir(regras.analiseAPartirDe, agora),
    motivoDoLimite(regras.limite, resumo.minhasEmAnalise),
  ];
  return motivos.filter((motivo) => motivo !== null).join(' ') || null;
}

export function quantidadeDeCadastros(quantidade: number): string {
  return `${quantidade} ${quantidade === 1 ? 'cadastro' : 'cadastros'}`;
}

/** Quem decide é `permiteAssumir`; o instante só escolhe como explicar a recusa. */
function motivoDeNaoPermitir(fimDoEnvio: string | null, agora: Date): string {
  if (fimDoEnvio === null) return SEM_PERMISSAO_PARA_ASSUMIR;
  if (agora >= new Date(fimDoEnvio)) return SEM_ESCOLHA;
  const momento = formatarDataBr(fimDoEnvio, 'datetime');
  return `O prazo de envio desta chamada ainda não terminou. Os cadastros não podem ser assumidos antes de ${momento}, horário de Belém.`;
}

function motivoDoLimite(limite: number | null, emAnalise: number): string | null {
  if (limite === null || emAnalise < limite) return null;
  return `Você já tem ${quantidadeDeCadastros(emAnalise)} em análise. Nesta banca cada pessoa fica com no máximo ${quantidadeDeCadastros(limite)} em análise.`;
}
