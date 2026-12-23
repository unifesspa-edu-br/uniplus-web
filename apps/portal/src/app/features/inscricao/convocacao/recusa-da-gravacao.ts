import { type ProblemDetails, motivoDaRecusa } from '@uniplus/shared-core/http';
import type { FormularioApresentadoDoProcessoDto } from '@uniplus/shared-data/selecao';
import type {
  DocumentosAvaliados,
  ErroDoServidor,
  SimulacaoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';

import type { Operacao } from '../formulario/gravacao-da-inscricao.tipo';
import type { RecusaDoResumo } from '../formulario/preenchimento-dos-formularios';
import { separarRecusas } from '../formulario/recusas-da-inscricao';
import {
  type RecusaNoFormulario,
  recusasPorFormulario,
} from '../formulario/recusas-por-formulario';

/** O que não aponta uma resposta, como o prazo encerrado ou o servidor fora do ar. */
export interface AvisoGeral {
  readonly titulo: string;
  readonly causas: readonly string[];
  readonly cadastroEmAnalise?: boolean;
}

/** O que a pessoa pediu e o que foi mandado: a posição de cada pessoa do grupo, na recusa, é a dele. */
interface PedidoDeGravacao {
  readonly operacao: Operacao;
  readonly enviada: SimulacaoDoFormulario;
}

export interface RecusaDaGravacao extends PedidoDeGravacao {
  /** Nulo quando toda recusa aponta uma resposta ou um documento. */
  readonly geral: AvisoGeral | null;
  readonly dasRespostas: readonly Pick<ErroDoServidor, 'campo' | 'mensagem'>[];
}

const TITULO_COM_CAUSAS: Readonly<Record<Operacao, string>> = {
  salvando: 'O rascunho não foi salvo',
  enviando: 'O formulário não foi enviado',
};
const ENVIO_SEM_CONFIRMACAO =
  'Não foi possível confirmar se o formulário foi enviado. Envie de novo: se o primeiro envio tiver chegado e você não tiver mudado nada, não é gerado outro comprovante.';

const CADASTRO_EM_ANALISE = 'uniplus.selecao.preenchimento_da_convocacao.cadastro_em_analise';

/** Causas que só aparecem quando a situação do envio mudou depois que a página a leu. */
const SITUACAO_DESATUALIZADA: ReadonlySet<string> = new Set([
  'uniplus.selecao.formulario_processo.envio_fora_do_prazo',
  'uniplus.selecao.preenchimento_da_convocacao.rascunho_so_antes_do_envio',
  'uniplus.selecao.preenchimento_da_convocacao.enviado_em_outra_convocacao',
  CADASTRO_EM_ANALISE,
]);

export function situacaoDesatualizada(problema: ProblemDetails): boolean {
  return codigosDe(problema).some((codigo) => SITUACAO_DESATUALIZADA.has(codigo));
}

function codigosDe({ code, errors = [] }: ProblemDetails): readonly string[] {
  return [code, ...errors.map((causa) => causa.code)];
}

export function recusaDaGravacao(
  problema: ProblemDetails,
  titulo: string,
  pedido: PedidoDeGravacao,
): RecusaDaGravacao {
  const { porCampo, gerais } = separarRecusas(problema.errors);
  const cadastroEmAnalise = codigosDe(problema).includes(CADASTRO_EM_ANALISE);
  if (gerais.length > 0) {
    const geral = { titulo: TITULO_COM_CAUSAS[pedido.operacao], causas: gerais, cadastroEmAnalise };
    return { ...pedido, geral, dasRespostas: porCampo };
  }
  const causas = detalheDe(problema, titulo);
  const geral = porCampo.length > 0 ? null : { titulo, causas, cadastroEmAnalise };
  return { ...pedido, geral, dasRespostas: porCampo };
}

/** A conferência de endereços vem antes de gravar: com ela fora do ar, a API não grava nada. */
export function recusadaAntesDeGravar({ code }: ProblemDetails): boolean {
  return code.endsWith('.geo_indisponivel');
}

/** O envio cuja resposta se perdeu: pode ter sido gravado, e a pessoa precisa saber que pode repetir. */
export function recusaSemConfirmacao(titulo: string, pedido: PedidoDeGravacao): RecusaDaGravacao {
  return { ...pedido, geral: { titulo, causas: [ENVIO_SEM_CONFIRMACAO] }, dasRespostas: [] };
}

/** O que a API explica além do título, quando a recusa não aponta uma resposta. */
function detalheDe(problema: ProblemDetails, titulo: string): readonly string[] {
  const motivo = motivoDaRecusa(problema);
  return motivo === titulo ? [] : [motivo];
}

interface ReferenciasNaTela {
  readonly formulario: FormularioApresentadoDoProcessoDto;
  readonly documentos: DocumentosAvaliados | null;
  readonly simulacao: SimulacaoDoFormulario;
}

/** Cada recusa com o nome da pergunta ou do documento e, nos grupos, com a posição atual da pessoa. */
export function recusasNoFormulario(
  recusa: RecusaDaGravacao,
  { formulario, documentos, simulacao }: ReferenciasNaTela,
): readonly RecusaNoFormulario[] {
  return recusasPorFormulario(recusa.dasRespostas, {
    formularios: [formulario],
    documentos: documentos?.fases.flatMap((fase) => fase.documentos) ?? [],
    simulacao: recusa.enviada,
    simulacaoAtual: simulacao,
  }).itens;
}

/** As recusas que o formulário sabe mostrar junto da resposta. */
export function recusasJuntoDasRespostas(
  recusas: readonly RecusaNoFormulario[],
): readonly ErroDoServidor[] {
  return recusas
    .filter((recusa) => recusa.destino.tipo !== 'sem-localizacao')
    .map(({ campo, mensagem, destino }) => ({ campo, mensagem, destino }));
}

/** O resumo tira a recusa que o formulário já desfez, porque a pessoa mudou a resposta. */
export function resumoDasRecusas(
  recusas: readonly RecusaNoFormulario[],
  vigentes: readonly ErroDoServidor[],
): readonly RecusaDoResumo[] {
  return recusas
    .map((recusa, ordem) => ({ ...recusa, chave: String(ordem), formularioTitulo: '' }))
    .filter(
      ({ campo, mensagem, destino }) =>
        destino.tipo === 'sem-localizacao' ||
        vigentes.some((v) => v.campo === campo && v.mensagem === mensagem),
    );
}
