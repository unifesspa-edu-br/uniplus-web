import type {
  FormularioDaPreAnaliseDto,
  ImpedimentoDaPreAnaliseDto,
  PreAnaliseDoCadastroDto,
} from '@uniplus/shared-data/selecao';

import type { PontoEnviado } from '../cadastro/ponto-enviado';
import { CODIGO_DE_PRAZO_ENCERRADO } from '../cadastro/providencia-da-recusa';

const SEM_PEDIDO = 'Não é possível pedir reenvio neste cadastro agora.';
const SEM_CONCLUIR = 'Não é possível concluir esta pré-análise agora.';
const SEM_REABRIR = 'Não é possível reabrir esta pré-análise agora.';

/** Encerrado o prazo do formulário, o ato deixa de ser oferecido em vez de ficar indisponível. */
export function deixaDeOferecer(impedimentos: readonly ImpedimentoDaPreAnaliseDto[]): boolean {
  return impedimentos.some((impedimento) => impedimento.codigo === CODIGO_DE_PRAZO_ENCERRADO);
}

/** Os campos com que um impedimento aponta documentos e dados. */
const CAMPOS_DO_PONTO = ['formularioCodigo', 'exigenciaId', 'dadoCodigo', 'ocorrenciaId'] as const;

function mensagens(impedimentos: readonly ImpedimentoDaPreAnaliseDto[]): readonly string[] {
  return [...new Set(impedimentos.map((impedimento) => impedimento.mensagem))];
}

function apontaPonto(impedimento: ImpedimentoDaPreAnaliseDto): boolean {
  return CAMPOS_DO_PONTO.some((campo) => impedimento[campo] !== undefined);
}

/** O campo que o impedimento não traz não restringe; o item da lista não é ponto de pedido. */
function valeParaPonto(impedimento: ImpedimentoDaPreAnaliseDto, ponto: PontoEnviado): boolean {
  if (impedimento.chave !== undefined) return false;
  return CAMPOS_DO_PONTO.every(
    (campo) => impedimento[campo] === undefined || impedimento[campo] === ponto[campo],
  );
}

export function prazoDoFormulario(
  pre: PreAnaliseDoCadastroDto,
  formularioCodigo: string | undefined,
): FormularioDaPreAnaliseDto | undefined {
  return pre.formularios.find((prazo) => prazo.formularioCodigo === formularioCodigo);
}

/** Encerrado o prazo para aquele ponto, o pedido deixa de ser oferecido nele. */
export function pedidoEncerrado(pre: PreAnaliseDoCadastroDto, ponto: PontoEnviado): boolean {
  if (prazoDoFormulario(pre, ponto.formularioCodigo)?.prazoEncerrado) return true;
  return deixaDeOferecer(pre.impedimentosDoPedido.filter((i) => valeParaPonto(i, ponto)));
}

/** Os motivos que valem para qualquer pedido do cadastro. */
export function motivosGeraisDoPedido(pre: PreAnaliseDoCadastroDto): readonly string[] {
  const doCadastro = pre.impedimentosDoPedido.filter(
    (i) => !apontaPonto(i) && i.chave === undefined,
  );
  if (doCadastro.length > 0 || pre.podeRegistrarPedido) return mensagens(doCadastro);
  return pre.impedimentosDoPedido.length > 0 ? [] : [SEM_PEDIDO];
}

/** Os motivos só de um documento ou dado, além dos gerais. */
export function motivosDoPonto(
  pre: PreAnaliseDoCadastroDto,
  ponto: PontoEnviado,
): readonly string[] {
  const proprios = pre.impedimentosDoPedido.filter(
    (i) => apontaPonto(i) && valeParaPonto(i, ponto),
  );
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
