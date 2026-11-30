import { prazoDeEnvio } from './prazo-de-envio';
import type { AbaDoFormulario } from './abas-do-formulario';
import type { FormularioParaEnviar } from './servicos/gravacao-dos-formularios.service';

/** A aba como a gravação a recebe: o formulário que ela edita, com o nome e a fase que as mensagens citam. */
export const abaParaGravar = (aba: AbaDoFormulario): FormularioParaEnviar => ({
  codigo: aba.codigo,
  nome: aba.nome,
  fase: aba.fase,
  daInscricao: aba.ehInscricao,
  obrigatorio: aba.formulario.obrigatorio,
  consequenciaDaFaltaDeEnvio: aba.formulario.consequenciaDaFaltaDeEnvio,
  ...prazoDeEnvio(aba.formulario),
  conteudo: aba.formulario.conteudo,
});
