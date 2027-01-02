import type { ConferenciaDoResultadoPreliminar } from '@uniplus/shared-data/selecao';
import { formatarDataBr } from '@uniplus/shared-utils';

import type { ModoDaPublicacao } from './modo-da-publicacao';

export const FALTA_O_TEXTO_DO_RESULTADO = 'Envie o documento com o texto do resultado.';
export const CHAMADA_SEM_CONFIRMACAO =
  'Não recebemos a confirmação. Confira a situação antes de tentar de novo.';

/** O que o formulário diz ao confirmar e ao terminar uma publicação. */
export interface TextosDaPublicacao {
  readonly tituloDaConfirmacao: string;
  readonly confirmacao: string;
  readonly publicado: { readonly titulo: string; readonly detalhe: string };
  /** A frase da resposta que não chegou; sem ela, vale a da lista de documentos. */
  readonly semConfirmacao?: string;
}

const TEXTOS_DO_DOCUMENTO: TextosDaPublicacao = {
  tituloDaConfirmacao: 'Publicar o documento?',
  confirmacao:
    'A publicação não pode ser desfeita. Depois de publicado, o documento só se corrige por errata ou retificação.',
  publicado: {
    titulo: 'Documento publicado',
    detalhe: 'Ele já aparece na lista de documentos publicados.',
  },
};

export function textosDaPublicacao(modo: ModoDaPublicacao | null): TextosDaPublicacao {
  if (modo?.tipo !== 'chamada') return TEXTOS_DO_DOCUMENTO;
  return {
    tituloDaConfirmacao: 'Publicar o resultado?',
    confirmacao: confirmacaoDaChamada(modo.conferencia),
    publicado: { titulo: 'Resultado publicado', detalhe: 'O ato aparece nesta página.' },
    semConfirmacao: CHAMADA_SEM_CONFIRMACAO,
  };
}

function confirmacaoDaChamada(conferencia: ConferenciaDoResultadoPreliminar): string {
  const { chamadaNumero, faseNome, totalDePessoas } = conferencia;
  const pessoas = totalDePessoas === 1 ? 'pessoa' : 'pessoas';
  return [
    `${chamadaNumero}ª chamada · ${faseNome}: ${totalDePessoas} ${pessoas}.`,
    prazoPrevistoDe(conferencia),
    'A publicação não pode ser desfeita.',
  ].join(' ');
}

/** O `fim` é o primeiro instante recusado. */
function prazoPrevistoDe({ prazoPrevisto }: ConferenciaDoResultadoPreliminar): string {
  if (!prazoPrevisto) return 'Não há prazo de recurso previsto para mostrar.';
  const inicio = formatarDataBr(prazoPrevisto.inicio, 'datetime');
  const fim = formatarDataBr(prazoPrevisto.fim, 'datetime');
  return `Prazo de recurso previsto: a partir de ${inicio} e antes de ${fim}.`;
}
