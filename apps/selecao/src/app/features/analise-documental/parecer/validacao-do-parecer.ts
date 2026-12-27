import type { ErrosDosDocumentos } from '../../comum-das-bancas/erros-dos-documentos';
import { erroDoMotivo, erroDoTexto, preenchidos } from '../../comum-das-bancas/regras-do-parecer';
import type { CampoDoAceite, ErrosDoAceite, ErrosDoParecer } from './erros-do-parecer';
import type { ValoresDoParecer } from './formulario-do-parecer';

/** O que o parecer tem para conferir além das decisões sobre os documentos. */
export interface PreenchimentoDoParecer {
  readonly chaves: readonly string[];
  /** Se o parecer leva o motivo e o texto do aceite. */
  readonly comAceite: boolean;
  readonly valores: ValoresDoParecer;
  readonly motivosFavoraveis: ReadonlySet<string>;
}

export function errosDePreenchimento(
  documentos: ErrosDosDocumentos,
  preenchimento: PreenchimentoDoParecer,
): ErrosDoParecer {
  return {
    documentos,
    conferencia: errosDaConferencia(preenchimento),
    aceite: errosDoAceite(preenchimento),
  };
}

function errosDaConferencia({ chaves, valores }: PreenchimentoDoParecer): Record<string, string> {
  const semResposta = chaves.filter((chave) => !valores.conferencia[chave]);
  return Object.fromEntries(
    semResposta.map((chave) => [chave, 'Marque uma resposta para este item.']),
  );
}

function errosDoAceite(preenchimento: PreenchimentoDoParecer): ErrosDoAceite {
  const { comAceite, valores, motivosFavoraveis } = preenchimento;
  if (!comAceite) return {};
  return preenchidos<CampoDoAceite>({
    motivoFavoravelId: erroDoMotivo(valores.motivoFavoravelId, motivosFavoraveis),
    textoDoAceite: erroDoTexto(valores.textoDoAceite, 'Escreva a justificativa do aceite.'),
  });
}
