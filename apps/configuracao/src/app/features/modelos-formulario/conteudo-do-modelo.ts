import type {
  OperadorCodigo,
  ConteudoDoModeloInput,
  ModeloFormularioView,
} from '@uniplus/shared-data/configuracao';
import {
  CODIGOS_EM_TEXTO,
  conteudoComCodigos,
  type ConteudoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';
import {
  paginasDaResposta,
  itensDaResposta,
  gruposDaResposta,
  termosDaResposta,
} from './conteudo-da-resposta';
import { EscolhaFaltando, operadorDoPedido, tipoDeCampoDoPedido } from '../../shared/contrato';
import {
  paginasParaOModelo,
  gruposParaOModelo,
  itensParaOModelo,
  termosParaOModelo,
} from './codigos-de-pagina-e-obrigatoriedade';
import { pendenciasDoConteudo, type PendenciaDoConteudo } from './pendencias-do-conteudo';
import {
  documentoDoModelo,
  documentoParaOModelo,
  indeferimentoParaOModelo,
} from './documentos-do-modelo';

type DocumentosDoEditor = Pick<
  ConteudoDoFormulario<number, OperadorCodigo>,
  'documentosExigidos' | 'gruposDeDocumentos'
>;

/** Os documentos e os grupos do editor, dentro do conjunto de documentos que o modelo grava. */
function conjuntoParaOModelo({ documentosExigidos, gruposDeDocumentos }: DocumentosDoEditor) {
  return {
    documentosExigidos: documentosExigidos?.map(documentoParaOModelo) ?? [],
    gruposDeDocumentos: gruposDeDocumentos?.map(grupoDeDocumentosParaOModelo) ?? [],
  };
}

function grupoDeDocumentosParaOModelo(
  grupo: NonNullable<DocumentosDoEditor['gruposDeDocumentos']>[number],
) {
  return {
    ...grupo,
    indeferimento: grupo.indeferimento && indeferimentoParaOModelo(grupo.indeferimento),
    documentos: grupo.documentos.map(documentoParaOModelo),
  };
}

/** O conteúdo do editor como o modelo o grava: cada operador e cada tipo de renderização no código do contrato. */
export function conteudoParaOModelo(conteudo: ConteudoDoFormulario<number>): ConteudoDoModeloInput {
  const { documentosExigidos, gruposDeDocumentos, ...convertido } = conteudoComCodigos(conteudo, {
    operador: operadorDoPedido,
    tipoDeCampo: tipoDeCampoDoPedido,
  });
  return {
    ...convertido,
    pressupostos: convertido.pressupostos ?? [],
    paginas: paginasParaOModelo(convertido.paginas),
    itens: itensParaOModelo(convertido.itens),
    grupos: gruposParaOModelo(convertido.grupos),
    termos: termosParaOModelo(convertido.termos),
    conjuntoDeDocumentos: conjuntoParaOModelo({ documentosExigidos, gruposDeDocumentos }),
  };
}

export type ConteudoParaOModelo =
  | { readonly completo: true; readonly conteudo: ConteudoDoModeloInput }
  | {
      readonly completo: false;
      readonly faltando: string;
      readonly pendencias: readonly PendenciaDoConteudo[];
    };

/** Monta o conteúdo do pedido ou diz qual escolha obrigatória a pessoa ainda não fez. */
export function montarConteudoParaOModelo(
  conteudo: ConteudoDoFormulario<number>,
): ConteudoParaOModelo {
  const pendencias = pendenciasDoConteudo(conteudo);
  if (pendencias.length > 0) {
    return { completo: false, faltando: 'os campos indicados', pendencias };
  }
  try {
    return { completo: true, conteudo: conteudoParaOModelo(conteudo) };
  } catch (erro) {
    if (erro instanceof EscolhaFaltando)
      return { completo: false, faltando: erro.oQue, pendencias };
    throw erro;
  }
}

function conteudoDaRespostaNoEditor(conteudo: ModeloFormularioView['conteudo']) {
  const { conjuntoDeDocumentos, ...demais } = conteudo;
  return {
    ...demais,
    paginas: paginasDaResposta(conteudo.paginas),
    itens: itensDaResposta(conteudo.itens),
    grupos: gruposDaResposta(conteudo.grupos),
    termos: termosDaResposta(conteudo.termos),
    documentosExigidos: conjuntoDeDocumentos.documentosExigidos.map(documentoDoModelo),
    gruposDeDocumentos: conjuntoDeDocumentos.gruposDeDocumentos.map((grupo) => ({
      ...grupo,
      documentos: grupo.documentos.map(documentoDoModelo),
    })),
  };
}

/** O conteúdo que o modelo devolve, na forma do editor: cada código é convertido no texto que a tela confere. */
export function conteudoDoModelo(conteudo: ModeloFormularioView['conteudo']): ConteudoDoFormulario {
  return conteudoComCodigos<number, string, string, string, string>(
    conteudoDaRespostaNoEditor(conteudo),
    CODIGOS_EM_TEXTO,
  );
}
