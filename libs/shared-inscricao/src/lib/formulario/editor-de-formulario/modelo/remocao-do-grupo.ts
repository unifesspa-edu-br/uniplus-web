import { recusaPorCalculadoUsado } from './citacoes';
import { nomeDoDado } from './codigos';
import { ContextoDaRemocao } from './contexto-do-editor';
import { ConteudoDoFormulario, GrupoDoFormulario } from './tipos';

export function recusaDaRemocaoDoGrupo(
  conteudo: ConteudoDoFormulario,
  grupo: GrupoDoFormulario,
  contexto: ContextoDaRemocao,
): string | undefined {
  return grupo.subitens
    .map((campo) =>
      recusaPorCalculadoUsado(conteudo, campo.dadoCodigo, contexto, {
        acao: `remover o grupo “${grupo.rotulo}”`,
        verbo: 'remover',
        origem: `do campo “${nomeDoDado(contexto.nomes, campo.dadoCodigo)}” do grupo`,
      }),
    )
    .find((recusa) => recusa !== null);
}
