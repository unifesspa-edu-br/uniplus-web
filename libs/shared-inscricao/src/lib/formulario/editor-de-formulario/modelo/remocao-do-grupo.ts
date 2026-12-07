import { type CitanteDeCalculado, quemUsaCalculadoDe } from './citacoes';
import { nomeDoDado, recusaPorCalculadoEmUso } from './codigos';
import { ContextoDaRemocao } from './contexto-do-editor';
import { ConteudoDoFormulario, GrupoDoFormulario, ItemDoFormulario } from './tipos';

export function recusaDaRemocaoDoGrupo(
  conteudo: ConteudoDoFormulario,
  grupo: GrupoDoFormulario,
  contexto: ContextoDaRemocao,
): string | undefined {
  return grupo.subitens
    .map((campo) => recusaDoCampoRemovido(conteudo, grupo, campo, contexto))
    .find((recusa) => recusa !== undefined);
}

function recusaDoCampoRemovido(
  conteudo: ConteudoDoFormulario,
  grupo: GrupoDoFormulario,
  campo: ItemDoFormulario,
  contexto: ContextoDaRemocao,
): string | undefined {
  const quem = quemUsaCalculadoDe(conteudo, campo.dadoCodigo, contexto);
  if (!quem) return undefined;
  return mensagemDaRemocaoDoGrupo(grupo, campo, quem, contexto.nomes);
}

function mensagemDaRemocaoDoGrupo(
  grupo: GrupoDoFormulario,
  campo: ItemDoFormulario,
  quem: CitanteDeCalculado,
  nomes: ReadonlyMap<string, string>,
): string {
  return recusaPorCalculadoEmUso({
    acao: `remover o grupo “${grupo.rotulo}”`,
    verbo: 'remover',
    quem: quem.descricao,
    calculado: nomeDoDado(nomes, quem.citado),
    origem: `do campo “${nomeDoDado(nomes, campo.dadoCodigo)}” do grupo`,
  });
}
