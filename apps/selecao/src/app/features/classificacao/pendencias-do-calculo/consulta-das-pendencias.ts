import {
  STATUS_HTTP,
  motivoDaRecusa,
  paginaDoErro,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import type { RecusaDoCampo } from '@uniplus/shared-ui/components';

import type { SituacaoDaLista } from '../../inscricoes/lista-de-inscricoes-por-cursor';

/** O que a página mostra abaixo do campo da causa. */
export type VistaDaConsulta = 'sem-causa' | 'recusada' | 'nao-encontrado' | 'sem-acesso' | 'lista';

export function vistaDaConsulta(
  causa: string | null,
  situacao: SituacaoDaLista,
  problema: ProblemDetails | null,
): VistaDaConsulta {
  if (causa === null) return 'sem-causa';
  if (problema?.status === STATUS_HTTP.RECUSA_DE_NEGOCIO) return 'recusada';
  if (situacao.estado === 'nao-encontrado') return 'nao-encontrado';
  if (situacao.estado === 'acesso-negado') return 'sem-acesso';
  return 'lista';
}

/** Os motivos da recusa 422, todos e na ordem da API; vazio quando não houve recusa dela. */
export function recusasDaConsulta(problema: ProblemDetails | null): readonly RecusaDoCampo[] {
  if (problema?.status !== STATUS_HTTP.RECUSA_DE_NEGOCIO) return [];
  const causas = problema.errors?.length
    ? problema.errors
    : [{ code: problema.code, message: motivoDaRecusa(problema) }];
  return causas.map(({ code, message }) => ({
    codigo: code,
    mensagem: message,
    pagina: paginaDoErro(problema, code),
  }));
}

/** O motivo da falha que se pode tentar de novo; `null` quando não há o que repetir. */
export function falhaDaConsulta(
  situacao: SituacaoDaLista,
  problema: ProblemDetails | null,
): string | null {
  if (situacao.estado !== 'falha') return null;
  if (problema?.status === STATUS_HTTP.RECUSA_DE_NEGOCIO) return null;
  return problema ? motivoDaRecusa(problema) : situacao.mensagem;
}

export interface LeituraDasPendencias {
  /** O nome da causa escolhida. */
  readonly causa: string | null;
  readonly carregando: boolean;
  readonly lido: boolean;
  readonly nestaPagina: number;
  readonly total: number | null;
}

/** O texto da região de situação; vazio quando outro aviso já diz o que houve. */
export function anuncioDaConsulta(leitura: LeituraDasPendencias): string {
  if (leitura.carregando) return 'Carregando';
  if (leitura.causa === null || !leitura.lido || leitura.nestaPagina === 0) return '';
  const pagina = `${leitura.nestaPagina} nesta página`;
  if (leitura.total === null) return `${leitura.causa}: ${pagina}.`;
  const inscricoes = leitura.total === 1 ? 'inscrição' : 'inscrições';
  return `${leitura.causa}: ${leitura.total} ${inscricoes} no total, ${pagina}.`;
}
