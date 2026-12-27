import type {
  FormularioDaPreAnaliseDto,
  ImpedimentoDaPreAnaliseDto,
  PreAnaliseDoCadastroDto,
} from '@uniplus/shared-data/selecao';

import type { PontoEnviado } from '../cadastro/ponto-enviado';
import { itemDoPonto } from '../cadastro/pontos-do-cadastro';
import { CODIGO_DE_PRAZO_ENCERRADO } from '../cadastro/providencia-da-recusa';

export const LIMITE_DE_PEDIDOS = 100;
const SEM_MOTIVO_NO_EDITAL =
  'O edital não traz motivo para pedir reenvio. Você pode concluir sem pedido.';
const LIMITE_ATINGIDO = `Este cadastro já tem ${LIMITE_DE_PEDIDOS} pedidos de reenvio, o máximo permitido. Para pedir outro, retire um deles.`;
const SEM_CONCLUIR = 'Não é possível concluir esta pré-análise agora.';
const SEM_REABRIR = 'Não é possível reabrir esta pré-análise agora.';

/** Encerrado o prazo do formulário, o ato deixa de ser oferecido em vez de ficar indisponível. */
export function deixaDeOferecer(impedimentos: readonly ImpedimentoDaPreAnaliseDto[]): boolean {
  return impedimentos.some((impedimento) => impedimento.codigo === CODIGO_DE_PRAZO_ENCERRADO);
}

function mensagens(impedimentos: readonly ImpedimentoDaPreAnaliseDto[]): readonly string[] {
  return [...new Set(impedimentos.map((impedimento) => impedimento.mensagem))];
}

export function prazoDoFormulario(
  pre: PreAnaliseDoCadastroDto,
  formularioCodigo: string | undefined,
): FormularioDaPreAnaliseDto | undefined {
  return pre.formularios.find((prazo) => prazo.formularioCodigo === formularioCodigo);
}

/** Só se pede de novo o que tem item e formulário identificados, com o prazo dele aberto. */
export function aceitaPedido(pre: PreAnaliseDoCadastroDto, ponto: PontoEnviado): boolean {
  const prazo = prazoDoFormulario(pre, ponto.formularioCodigo);
  return itemDoPonto(ponto) !== null && prazo?.prazoEncerrado === false;
}

/** Por que não se faz pedido novo em nenhum ponto do cadastro; nulo quando se pode. */
export function motivoParaNaoPedir(
  pre: PreAnaliseDoCadastroDto,
  quantidadeDePedidos: number,
): string | null {
  if (pre.motivos.length === 0) return SEM_MOTIVO_NO_EDITAL;
  return quantidadeDePedidos >= LIMITE_DE_PEDIDOS ? LIMITE_ATINGIDO : null;
}

/** O item sem marcação não entra: a tela o confere com o que está marcado agora. */
export function motivosParaNaoConcluir(pre: PreAnaliseDoCadastroDto): readonly string[] {
  if (pre.podeConcluir) return [];
  const impedimentos = pre.impedimentosDaConclusao ?? [];
  const doAto = impedimentos.filter((i) => !('chave' in i) || !i.chave);
  if (doAto.length > 0) return mensagens(doAto);
  return impedimentos.length > 0 ? [] : [SEM_CONCLUIR];
}

export function motivosParaNaoReabrir(pre: PreAnaliseDoCadastroDto): readonly string[] {
  if (pre.podeReabrir) return [];
  const motivos = mensagens(pre.impedimentosDaReabertura ?? []);
  return motivos.length > 0 ? motivos : [SEM_REABRIR];
}
