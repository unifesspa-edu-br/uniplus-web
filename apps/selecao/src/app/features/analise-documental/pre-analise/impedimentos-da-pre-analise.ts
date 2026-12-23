import type {
  ImpedimentoDaPreAnaliseDto,
  PreAnaliseDoCadastroDto,
} from '@uniplus/shared-data/selecao';

import { CODIGO_DE_PRAZO_ENCERRADO } from '../cadastro/providencia-da-recusa';

const SEM_PEDIDO = 'Não é possível pedir reenvio neste cadastro agora.';
const SEM_CONCLUIR = 'Não é possível concluir esta pré-análise agora.';
const SEM_REABRIR = 'Não é possível reabrir esta pré-análise agora.';

/** Encerrado o prazo do formulário, o ato deixa de ser oferecido em vez de ficar indisponível. */
export function deixaDeOferecer(impedimentos: readonly ImpedimentoDaPreAnaliseDto[]): boolean {
  return impedimentos.some((impedimento) => impedimento.codigo === CODIGO_DE_PRAZO_ENCERRADO);
}

/** Os impedimentos que valem para um ponto: os gerais e os do próprio documento. */
export function impedimentosDoPonto(
  impedimentos: readonly ImpedimentoDaPreAnaliseDto[],
  itemId: string | undefined,
): readonly ImpedimentoDaPreAnaliseDto[] {
  return impedimentos.filter((i) => i.itemId === undefined || i.itemId === itemId);
}

function mensagens(impedimentos: readonly ImpedimentoDaPreAnaliseDto[]): readonly string[] {
  return [...new Set(impedimentos.map((impedimento) => impedimento.mensagem))];
}

function doCadastro(impedimentos: readonly ImpedimentoDaPreAnaliseDto[]) {
  return impedimentos.filter(({ itemId, chave }) => itemId === undefined && chave === undefined);
}

/** Os motivos que valem para qualquer pedido do cadastro. */
export function motivosGeraisDoPedido(pre: PreAnaliseDoCadastroDto): readonly string[] {
  const gerais = mensagens(doCadastro(pre.impedimentosDoPedido));
  if (gerais.length > 0 || pre.podeRegistrarPedido) return gerais;
  return pre.impedimentosDoPedido.length > 0 ? [] : [SEM_PEDIDO];
}

/** Os motivos só de um documento, além dos gerais. */
export function motivosDoDocumento(
  pre: PreAnaliseDoCadastroDto,
  itemId: string | undefined,
): readonly string[] {
  const proprios = pre.impedimentosDoPedido.filter((i) => itemId && i.itemId === itemId);
  if (proprios.length > 0) return [...motivosGeraisDoPedido(pre), ...mensagens(proprios)];
  const semExplicacao = !pre.podeRegistrarPedido && motivosGeraisDoPedido(pre).length === 0;
  return semExplicacao ? [SEM_PEDIDO] : [];
}

/** O item sem marcação não entra: a tela o confere com o que está marcado agora. */
export function motivosParaNaoConcluir(pre: PreAnaliseDoCadastroDto): readonly string[] {
  if (pre.podeConcluir) return [];
  const doAto = pre.impedimentosDaConclusao.filter((i) => i.chave === undefined);
  if (doAto.length > 0) return mensagens(doAto);
  return pre.impedimentosDaConclusao.length > 0 ? [] : [SEM_CONCLUIR];
}

export function motivosParaNaoReabrir(pre: PreAnaliseDoCadastroDto): readonly string[] {
  if (pre.podeReabrir) return [];
  const motivos = mensagens(pre.impedimentosDaReabertura);
  return motivos.length > 0 ? motivos : [SEM_REABRIR];
}
