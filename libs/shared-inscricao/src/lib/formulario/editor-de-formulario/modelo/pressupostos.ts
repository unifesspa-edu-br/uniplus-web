import { quemCita, quemUsaCalculadoDe } from './citacoes';
import { nomeDoDado, recusaPorCalculadoEmUso } from './codigos';
import { ContextoDaRemocao } from './contexto-do-editor';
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
  contexto: ContextoDaRemocao,
): ResultadoDaEdicao {
  const recusa =
    recusaDaRetiradaDoPressuposto(conteudo, dadoCodigo, contexto.nomes) ??
    recusaPorCalculadoUsado(conteudo, dadoCodigo, contexto);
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

function recusaPorCalculadoUsado(
  conteudo: ConteudoDoFormulario,
  dadoCodigo: string,
  contexto: ContextoDaRemocao,
): string | null {
  const quem = quemUsaCalculadoDe(conteudo, dadoCodigo, contexto);
  if (quem === undefined) return null;
  return recusaPorCalculadoEmUso({
    acao: `retirar “${nomeDoDado(contexto.nomes, dadoCodigo)}” dos pressupostos`,
    verbo: 'retirar',
    quem: quem.descricao,
    calculado: nomeDoDado(contexto.nomes, quem.citado),
    origem: 'desse dado',
  });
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
