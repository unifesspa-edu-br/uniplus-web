import type { ProblemDetails } from '@uniplus/shared-core/http';
import type { FormularioApresentadoDoProcessoDto } from '@uniplus/shared-data/selecao';
import type { ErroDoServidor, SimulacaoDoFormulario } from '@uniplus/shared-inscricao/formulario';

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
}

export interface RecusaDoRascunho {
  /** Nulo quando toda recusa aponta uma resposta. */
  readonly geral: AvisoGeral | null;
  readonly dasRespostas: readonly Pick<ErroDoServidor, 'campo' | 'mensagem'>[];
  /** O que foi enviado: a posição de cada pessoa do grupo, na recusa, é a deste envio. */
  readonly enviada: SimulacaoDoFormulario;
}

const TITULO_COM_CAUSAS = 'O rascunho não foi salvo';

/** Causas que só aparecem quando a situação do envio mudou depois que a página a leu. */
const SITUACAO_DESATUALIZADA: ReadonlySet<string> = new Set([
  'uniplus.selecao.formulario_processo.envio_fora_do_prazo',
  'uniplus.selecao.preenchimento_da_convocacao.rascunho_so_antes_do_envio',
]);

export function situacaoDesatualizada({ code, errors = [] }: ProblemDetails): boolean {
  return [code, ...errors.map((causa) => causa.code)].some((c) => SITUACAO_DESATUALIZADA.has(c));
}

export function recusaDoRascunho(
  problema: ProblemDetails,
  titulo: string,
  enviada: SimulacaoDoFormulario,
): RecusaDoRascunho {
  const { porCampo, gerais } = separarRecusas(problema.errors);
  if (gerais.length > 0) {
    const geral = { titulo: TITULO_COM_CAUSAS, causas: gerais };
    return { geral, dasRespostas: porCampo, enviada };
  }
  const geral = porCampo.length > 0 ? null : { titulo, causas: [] };
  return { geral, dasRespostas: porCampo, enviada };
}

/** Cada recusa com o nome da pergunta e, nos grupos, com a posição que a pessoa tem agora na tela. */
export function recusasNoFormulario(
  recusa: RecusaDoRascunho,
  formulario: FormularioApresentadoDoProcessoDto,
  simulacaoAtual: SimulacaoDoFormulario,
): readonly RecusaNoFormulario[] {
  return recusasPorFormulario(recusa.dasRespostas, {
    formularios: [formulario],
    documentos: [],
    simulacao: recusa.enviada,
    simulacaoAtual,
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
