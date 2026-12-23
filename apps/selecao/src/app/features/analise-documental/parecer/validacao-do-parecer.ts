import { ResultadoDoDocumentoCodigo } from '@uniplus/shared-data/selecao';

import type {
  CampoDoAceite,
  CampoDoDocumento,
  ErrosDoAceite,
  ErrosDoDocumento,
  ErrosDoParecer,
} from './erros-do-parecer';
import type { ValoresDoDocumento, ValoresDoParecer } from './formulario-do-parecer';
import type { DocumentosEConferencia } from './pedido-do-parecer';
import {
  MAXIMO_DE_ITENS_DO_EDITAL,
  PEDIDO_COM_TUDO_ACEITO,
  TAMANHO_MAXIMO_DO_TEXTO,
  TODO_ITEM_DE_CONFERENCIA_EXIGE_MARCACAO,
} from './pontos-a-decidir';
import { todosAceitos } from './situacao-dos-documentos';

export interface PreenchimentoDoParecer extends DocumentosEConferencia {
  readonly valores: ValoresDoParecer;
  readonly motivosFavoraveis: ReadonlySet<string>;
  readonly motivosDesfavoraveis: ReadonlySet<string>;
  /** Documentos com item do edital digitado e recusado, ainda no campo. */
  readonly comItemRecusado: ReadonlySet<string>;
}

const TAMANHO_EM_TEXTO = TAMANHO_MAXIMO_DO_TEXTO.toLocaleString('pt-BR');

export function errosDePreenchimento(preenchimento: PreenchimentoDoParecer): ErrosDoParecer {
  return {
    documentos: errosDosDocumentos(preenchimento),
    conferencia: errosDaConferencia(preenchimento),
    aceite: errosDoAceite(preenchimento),
  };
}

function preenchidos<T extends string>(
  erros: Record<T, string>,
): Readonly<Partial<Record<T, string>>> {
  const comTexto = Object.entries<string>(erros).filter(([, texto]) => texto !== '');
  return Object.fromEntries(comTexto) as Partial<Record<T, string>>;
}

function errosDosDocumentos(
  preenchimento: PreenchimentoDoParecer,
): Record<string, ErrosDoDocumento> {
  const pares = preenchimento.documentos.map(({ itemId }) => {
    const valores = preenchimento.valores.documentos[itemId];
    return [itemId, errosDoDocumento(itemId, valores, preenchimento)] as const;
  });
  return Object.fromEntries(pares.filter(([, erros]) => Object.keys(erros).length > 0));
}

function errosDoDocumento(
  itemId: string,
  valores: ValoresDoDocumento | undefined,
  preenchimento: PreenchimentoDoParecer,
): ErrosDoDocumento {
  if (!valores?.resultado) return { resultado: 'Decida se o documento é aceito ou não aceito.' };
  if (valores.resultado === ResultadoDoDocumentoCodigo.ACEITO) return {};
  return preenchidos<Exclude<CampoDoDocumento, 'geral' | 'resultado'>>({
    motivoId: erroDoMotivo(valores.motivoId, preenchimento.motivosDesfavoraveis),
    texto: erroDoTexto(valores.texto, 'Escreva o texto.'),
    itensDoEdital: erroDosItens(valores, preenchimento.comItemRecusado.has(itemId)),
  });
}

function erroDoMotivo(motivoId: string, oferecidos: ReadonlySet<string>): string {
  return oferecidos.has(motivoId) ? '' : 'Escolha o motivo.';
}

function erroDoTexto(texto: string, falta: string): string {
  const informado = texto.trim();
  if (informado === '') return falta;
  return informado.length > TAMANHO_MAXIMO_DO_TEXTO
    ? `O texto pode ter no máximo ${TAMANHO_EM_TEXTO} caracteres.`
    : '';
}

function erroDosItens({ itensDoEdital }: ValoresDoDocumento, itemRecusado: boolean): string {
  if (itemRecusado) return 'Corrija ou apague o item recusado antes de registrar.';
  return itensDoEdital.length > MAXIMO_DE_ITENS_DO_EDITAL
    ? `Informe no máximo ${MAXIMO_DE_ITENS_DO_EDITAL} itens do edital por documento.`
    : '';
}

function errosDaConferencia({ chaves, valores }: PreenchimentoDoParecer): Record<string, string> {
  if (!TODO_ITEM_DE_CONFERENCIA_EXIGE_MARCACAO) return {};
  const semResposta = chaves.filter((chave) => !valores.conferencia[chave]);
  return Object.fromEntries(
    semResposta.map((chave) => [chave, 'Marque uma resposta para este item.']),
  );
}

function errosDoAceite(preenchimento: PreenchimentoDoParecer): ErrosDoAceite {
  const { documentos, valores, motivosFavoraveis } = preenchimento;
  if (!todosAceitos(documentos, valores)) return {};
  const { motivoFavoravel, textoDoAceite } = PEDIDO_COM_TUDO_ACEITO;
  return preenchidos<CampoDoAceite>({
    motivoFavoravelId: motivoFavoravel
      ? erroDoMotivo(valores.motivoFavoravelId, motivosFavoraveis)
      : '',
    textoDoAceite: textoDoAceite
      ? erroDoTexto(valores.textoDoAceite, 'Escreva a justificativa do aceite.')
      : '',
  });
}
