import { isApiOk } from '@uniplus/shared-core/http';
import type {
  DocumentosEAtosDoProcessoApi,
  FaseComProdutosPrevistosDto,
  ProdutoPrevistoDto,
} from '@uniplus/shared-data/selecao';
import { map, type Observable } from 'rxjs';

import type { ModoDaPublicacao } from './modo-da-publicacao';

type ModoPrevisto = Extract<ModoDaPublicacao, { tipo: 'previsto' }>;

/** O que a confirmação precisa saber sobre a data prevista no momento em que é aberta. */
export type LeituraDasDatas =
  | {
      readonly tipo: 'lida';
      readonly inicio: string | null;
      readonly fim: string | null;
      readonly aviso: string | null;
    }
  | { readonly tipo: 'falhou' };

const FALHOU: LeituraDasDatas = { tipo: 'falhou' };

/** Relê o início da fase e o fim do recurso que valem se a publicação sair agora. */
export function lerDatasPrevistas(
  api: DocumentosEAtosDoProcessoApi,
  processoId: string,
  modo: ModoPrevisto,
): Observable<LeituraDasDatas> {
  return api
    .obterProdutosPrevistos(processoId)
    .pipe(map((resposta) => (isApiOk(resposta) ? datasDoItem(resposta.data.fases, modo) : FALHOU)));
}

function datasDoItem(
  fases: readonly FaseComProdutosPrevistosDto[],
  { faseId, item }: ModoPrevisto,
): LeituraDasDatas {
  const fase = fases.find((valor) => valor.id === faseId);
  const atual = fase && encontrar(fase, item.id);
  if (!fase || !atual || atual.ato !== null || atual.ciclo !== item.ciclo) return FALHOU;
  return datasLidas(fase.inicioDaFase, atual);
}

function encontrar(fase: FaseComProdutosPrevistosDto, id: string): ProdutoPrevistoDto | undefined {
  return [...fase.produtos, ...fase.etapas.flatMap((etapa) => etapa.produtos)].find(
    (item) => item.id === id,
  );
}

function datasLidas(inicio: string | null | undefined, item: ProdutoPrevistoDto): LeituraDasDatas {
  if (!inicioValido(inicio) || !prazoValido(item)) return FALHOU;
  const prazo = item.prazoPrevistoDoRecurso;
  const fim = item.cabeRecurso && prazo ? prazo.fim : null;
  return { tipo: 'lida', inicio, fim, aviso: item.avisoAntesDePublicar ?? null };
}

/** Nulo é fase sem data declarada; ausente é resposta incompleta. */
function inicioValido(inicio: string | null | undefined): inicio is string | null {
  return inicio !== undefined && (inicio === null || dataValida(inicio));
}

function prazoValido(item: ProdutoPrevistoDto): boolean {
  const prazo = item.prazoPrevistoDoRecurso;
  if (typeof item.cabeRecurso !== 'boolean' || prazo === undefined) return false;
  if (!item.cabeRecurso) return true;
  return prazo !== null && dataValida(prazo.fim);
}

function dataValida(data: string): boolean {
  return Number.isFinite(Date.parse(data));
}
