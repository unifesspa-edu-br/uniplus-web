import type { EnviosDeArquivos } from './envios-de-arquivos';
import { LIMITE_DE_ANEXOS_DO_ATO, recusaDoNomeDoAnexo } from './regras-dos-anexos';

/** Os arquivos do formulário, para conferir antes de publicar. */
export interface ArquivosParaPublicar {
  readonly principal: EnviosDeArquivos;
  readonly anexos: EnviosDeArquivos;
}

/** O que impede de publicar por causa dos arquivos: cada recusa é a que o servidor faria. */
export function impedimentosDosArquivos(arquivos: ArquivosParaPublicar): readonly string[] {
  return [
    ...impedimentosDoPrincipal(arquivos.principal),
    ...impedimentosDosAnexos(arquivos.anexos),
  ];
}

const ANEXO_NAO_ENVIADO_POR_COMPLETO =
  'Há anexo que ainda não foi confirmado. Aguarde o envio e a verificação, ou retire o anexo.';

function impedimentosDoPrincipal(principal: EnviosDeArquivos): readonly string[] {
  if (principal.arquivos().length === 0) return ['Envie o documento principal, em PDF.'];
  if (principal.naoConfirmados() === 0) return [];
  return [
    'O documento principal ainda não foi confirmado. Aguarde o envio e a verificação, ou retire o arquivo.',
  ];
}

function impedimentosDosAnexos(anexos: EnviosDeArquivos): readonly string[] {
  return [
    ...(anexos.arquivos().length > LIMITE_DE_ANEXOS_DO_ATO
      ? [`O documento aceita no máximo ${LIMITE_DE_ANEXOS_DO_ATO} anexos.`]
      : []),
    ...(anexos.naoConfirmados() > 0 ? [ANEXO_NAO_ENVIADO_POR_COMPLETO] : []),
    ...recusasDosNomesDosAnexos(anexos),
  ];
}

function recusasDosNomesDosAnexos(anexos: EnviosDeArquivos): readonly string[] {
  return anexos.selados().flatMap((anexo) => {
    const recusa = recusaDoNomeDoAnexo(anexo.nome, anexo.nomeArquivo);
    return recusa === null ? [] : [`Anexo ${anexo.nomeArquivo}: ${recusa}`];
  });
}
