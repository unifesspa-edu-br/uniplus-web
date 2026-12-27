import {
  type FormularioDaConvocacaoResumoDto,
  type IdentificacaoDaConvocacao,
  SituacaoDoPrazoDeEnvioCodigo as Prazo,
} from '@uniplus/shared-data/selecao';

import { motivoDeNaoEnviar } from '../impedimento-do-envio';
import { foiEnviado } from '../situacao-do-envio';
import { titulosQueDistinguem } from '../titulo-do-formulario';
import { type LinkDoPedido, linkDoFormulario } from './link-do-formulario';
import { instanteEmBelem } from '../../instante-em-belem';

/** Até quando se pode corrigir um formulário já enviado. */
export interface PrazoParaCorrigir {
  readonly codigo: string;
  readonly frase: string;
  /** Só com o prazo aberto. */
  readonly link: LinkDoPedido | null;
}

/**
 * O prazo de cada formulário enviado nesta convocação, para quem recebeu parecer preliminar: o parecer
 * não diz o formulário nem o prazo. Quem diz se ele está aberto é a API, nunca o relógio do aparelho.
 */
export function prazosParaCorrigir(
  convocacao: IdentificacaoDaConvocacao,
  resumos: readonly FormularioDaConvocacaoResumoDto[],
): readonly PrazoParaCorrigir[] {
  const titulos = titulosQueDistinguem(resumos);
  return resumos.flatMap((resumo, ordem) => prazoDe(convocacao, resumo, titulos[ordem]));
}

function prazoDe(
  convocacao: IdentificacaoDaConvocacao,
  resumo: FormularioDaConvocacaoResumoDto,
  titulo: string,
): readonly PrazoParaCorrigir[] {
  const { codigo, fimDoEnvio, situacaoDoPrazo } = resumo;
  if (!foiEnviado(resumo) || fimDoEnvio === null) return [];
  const fim = instanteEmBelem(fimDoEnvio);
  if (situacaoDoPrazo.codigo !== Prazo.ABERTO) {
    return [{ codigo, frase: `${titulo}: o prazo de envio terminou em ${fim}.`, link: null }];
  }
  const impedimento = motivoDeNaoEnviar(resumo);
  const frase = `${titulo}: ${impedimento ?? `você pode corrigir e enviar de novo até ${fim}.`}`;
  return [{ codigo, frase, link: linkDoFormulario({ convocacao, codigo }, titulo) }];
}
