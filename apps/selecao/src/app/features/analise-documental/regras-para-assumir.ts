import type { LeituraDaLinha } from './linha-do-cadastro';
import { podeConduzir } from './trabalho-da-banca';

const SEM_REGRAS =
  'As regras desta chamada não estão carregadas. Aguarde ou atualize a lista antes de assumir.';
const SEM_ESCOLHA = 'Nesta banca quem avalia não escolhe os cadastros.';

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
  const { resumo, agora, trabalho } = leitura;
  const regras = resumo?.chamadas.find((chamada) => chamada.id === chamadaId);
  if (!resumo || !regras) return SEM_REGRAS;
  const semEscolha = textoDeQuemNaoEscolhe(podeConduzir(leitura.trabalho, resumo));
  const motivos = [
    regras.permiteAssumir
      ? null
      : trabalho.motivoDeNaoPermitir(regras.analiseComecaEm, agora, semEscolha),
    motivoDoLimite(regras.limite, resumo.minhasEmAnalise, trabalho.emAndamento),
  ];
  return motivos.filter((motivo) => motivo !== null).join(' ') || null;
}

export function quantidadeDeCadastros(quantidade: number): string {
  return `${quantidade} ${quantidade === 1 ? 'cadastro' : 'cadastros'}`;
}

function motivoDoLimite(
  limite: number | null,
  comAPessoa: number,
  emAndamento: string,
): string | null {
  if (limite === null || comAPessoa < limite) return null;
  return `Você já tem ${quantidadeDeCadastros(comAPessoa)} ${emAndamento}. Nesta banca cada pessoa fica com no máximo ${quantidadeDeCadastros(limite)} ${emAndamento}.`;
}
