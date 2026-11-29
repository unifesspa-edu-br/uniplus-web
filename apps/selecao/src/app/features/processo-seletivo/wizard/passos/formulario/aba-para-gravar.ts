import type { AbaDoFormulario } from './abas-do-formulario';
import type { FormularioParaEnviar } from './servicos/gravacao-dos-formularios.service';

/** A aba como a gravação a recebe: o formulário que ela edita, com o nome e a fase que as mensagens citam. */
export const abaParaGravar = ({
  codigo,
  nome,
  fase,
  ehInscricao,
  formulario,
}: AbaDoFormulario): FormularioParaEnviar => ({
  codigo,
  nome,
  fase,
  daInscricao: ehInscricao,
  obrigatorio: formulario.obrigatorio,
  consequenciaDaFaltaDeEnvio: formulario.consequenciaDaFaltaDeEnvio,
  conteudo: formulario.conteudo,
});
