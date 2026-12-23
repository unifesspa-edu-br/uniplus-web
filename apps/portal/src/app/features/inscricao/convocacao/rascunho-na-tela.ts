import type {
  AvaliacaoDaConvocacaoRequest,
  RascunhoDaConvocacaoRequest,
} from '@uniplus/shared-data/selecao';
import type { RespostaFixa, SimulacaoDoFormulario } from '@uniplus/shared-inscricao/formulario';

import {
  aceitesDosTermos,
  gruposDoCorpo,
  respostasDoCorpo,
} from '../formulario/corpo-da-inscricao';
import { edicaoDoFormulario } from '../formulario/edicoes-nao-salvas';
import type { FormularioCarregado } from '../formulario/formularios-da-inscricao';
import type { EdicaoDoFormulario } from '../formulario/tipos-das-edicoes-nao-salvas';

/** O que o formulário da tela tem agora. */
export interface PreenchimentoNaTela {
  readonly simulacao: SimulacaoDoFormulario;
  readonly termosAceitos: readonly string[];
}

export interface RascunhoNaTela extends PreenchimentoNaTela {
  /** O que a pessoa mudou e ainda não foi salvo. */
  readonly edicao: EdicaoDoFormulario;
}

/**
 * Compara a tela com o gravado. As respostas que vêm da conta ficam fora da edição: a pessoa não as
 * digita aqui, e por isso elas não pedem aviso de saída nem conferência depois de um conflito.
 */
export function rascunhoNaTela(
  gravado: FormularioCarregado,
  { simulacao, termosAceitos }: PreenchimentoNaTela,
  fixas: Readonly<Record<string, RespostaFixa>>,
): RascunhoNaTela {
  const termosPorFormulario = new Map([[gravado.formulario.codigo, termosAceitos]]);
  const edicao = edicaoDoFormulario(gravado, { simulacao, termosAceitos: termosPorFormulario });
  const respostas = Object.fromEntries(
    Object.entries(edicao.respostas).filter(([dado]) => !(dado in fixas)),
  );
  return { simulacao, termosAceitos, edicao: { ...edicao, respostas } };
}

/** As respostas da tela como o servidor as junta ao que já está gravado. */
export function respostasDaTela(
  { gravado }: FormularioCarregado,
  simulacao: SimulacaoDoFormulario,
): AvaliacaoDaConvocacaoRequest {
  return {
    respostas: respostasDoCorpo(gravado.respostas ?? {}, simulacao),
    grupos: gruposDoCorpo(gravado.grupos ?? {}, simulacao),
  };
}

/** O corpo do salvamento, com cada grupo inteiro e todos os termos aceitos, que substituem os gravados. */
export function corpoDoRascunho(
  carregado: FormularioCarregado,
  { simulacao, termosAceitos }: PreenchimentoNaTela,
): RascunhoDaConvocacaoRequest {
  const { formulario } = carregado;
  return {
    ...respostasDaTela(carregado, simulacao),
    aceites: aceitesDosTermos(new Map([[formulario.codigo, termosAceitos]]), [formulario]),
  };
}
