import { quemCita } from './citacoes';
import { nomeDoDado } from './codigos';
import { ConteudoDoFormulario, ResultadoDaEdicao } from './tipos';

export function acrescentarPressuposto(
  conteudo: ConteudoDoFormulario,
  dadoCodigo: string,
): ConteudoDoFormulario {
  return { ...conteudo, pressupostos: [...(conteudo.pressupostos ?? []), dadoCodigo] };
}

/** Remove o pressuposto. Recusa quando uma regra o cita: a condição ficaria sobre dado desconhecido. */
export function removerPressuposto(
  conteudo: ConteudoDoFormulario,
  dadoCodigo: string,
  nomes: ReadonlyMap<string, string>,
): ResultadoDaEdicao {
  const recusa = recusaDaRetiradaDoPressuposto(conteudo, dadoCodigo, nomes);
  if (recusa !== null) return { ok: false, recusa };
  return { ok: true, conteudo: conteudoSemOPressuposto(conteudo, dadoCodigo) };
}

function recusaDaRetiradaDoPressuposto(
  conteudo: ConteudoDoFormulario,
  dadoCodigo: string,
  nomes: ReadonlyMap<string, string>,
): string | null {
  const quem = quemCita(conteudo, dadoCodigo)[0];
  return quem === undefined
    ? null
    : `Não é possível retirar “${nomeDoDado(nomes, dadoCodigo)}”: ${quem.descricao} cita esse dado.`;
}

export function conteudoSemOPressuposto(
  conteudo: ConteudoDoFormulario,
  dadoCodigo: string,
): ConteudoDoFormulario {
  return {
    ...conteudo,
    pressupostos: (conteudo.pressupostos ?? []).filter((dado) => dado !== dadoCodigo),
  };
}
