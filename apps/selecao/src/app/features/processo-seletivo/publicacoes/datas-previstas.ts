import { isApiOk } from '@uniplus/shared-core/http';
import type {
  ConferenciaDoResultadoPreliminar,
  DocumentosEAtosDoProcessoApi,
  FaseComProdutosPrevistosDto,
  ProdutoPrevistoDto,
} from '@uniplus/shared-data/selecao';
import { map, type Observable } from 'rxjs';

import type { ModoDaChamada, ModoDaPublicacao } from './modo-da-publicacao';
import { ehResultado } from './previstos-do-edital';

type ModoPrevisto = Extract<ModoDaPublicacao, { tipo: 'previsto' }>;
type ModoComDatas = ModoPrevisto | ModoDaChamada;

/** O que a confirmação precisa saber sobre a data prevista no momento em que é aberta. */
export type LeituraDasDatas =
  | {
      readonly tipo: 'lida';
      readonly inicio: string | null;
      readonly fim: string | null;
      readonly aviso: string | null;
      /** A conferência como está agora; `null` quando não se publica o resultado de uma chamada. */
      readonly conferencia: ConferenciaDoResultadoPreliminar | null;
    }
  | { readonly tipo: 'recusada'; readonly mensagens: readonly string[] }
  | { readonly tipo: 'falhou' };

const FALHOU: LeituraDasDatas = { tipo: 'falhou' };
const SITUACAO_MUDOU = 'A situação desta chamada mudou. Confira de novo antes de publicar.';

/** O modo cuja publicação pode sair antes da data prevista; a correção não relê as datas. */
export function modoComDatas(modo: ModoDaPublicacao | null): ModoComDatas | null {
  if (modo?.tipo === 'chamada') return modo;
  if (modo?.tipo !== 'previsto' || modo.corrigido !== null) return null;
  return ehResultado(modo.item) ? modo : null;
}

/** Relê o início da fase e o fim do recurso que valem se a publicação sair agora. */
export function lerDatasPrevistas(
  api: DocumentosEAtosDoProcessoApi,
  processoId: string,
  modo: ModoComDatas,
): Observable<LeituraDasDatas> {
  return modo.tipo === 'chamada' ? lerDaChamada(api, modo) : lerDoItem(api, processoId, modo);
}

function lerDoItem(
  api: DocumentosEAtosDoProcessoApi,
  processoId: string,
  modo: ModoPrevisto,
): Observable<LeituraDasDatas> {
  return api
    .obterProdutosPrevistos(processoId)
    .pipe(map((resposta) => (isApiOk(resposta) ? datasDoItem(resposta.data.fases, modo) : FALHOU)));
}

function lerDaChamada(
  api: DocumentosEAtosDoProcessoApi,
  { chamada, conferencia }: ModoDaChamada,
): Observable<LeituraDasDatas> {
  return api
    .obterConferenciaDaChamada(chamada)
    .pipe(
      map((resposta) =>
        isApiOk(resposta) ? datasDaChamada(resposta.data, conferencia.ciclo) : FALHOU,
      ),
    );
}

/** Quem decide se ainda se publica é a API, por `podePublicar`. */
function datasDaChamada(
  atual: ConferenciaDoResultadoPreliminar,
  cicloDaTela: number,
): LeituraDasDatas {
  if (atual.podePublicar !== true || atual.ciclo !== cicloDaTela) return recusada(atual);
  const { inicioDaFase: inicio, prazoPrevisto: prazo } = atual;
  if (!inicioValido(inicio) || !prazoDaChamadaValido(prazo)) return FALHOU;
  return { tipo: 'lida', inicio, fim: prazo?.fim ?? null, aviso: null, conferencia: atual };
}

/** A mensagem da confirmação mostra as duas datas do prazo; nulo é não caber recurso. */
function prazoDaChamadaValido(prazo: ConferenciaDoResultadoPreliminar['prazoPrevisto']): boolean {
  if (prazo === undefined) return false;
  return prazo === null || [prazo.inicio, prazo.fim].every(dataValida);
}

function recusada({ impedimentos }: ConferenciaDoResultadoPreliminar): LeituraDasDatas {
  const mensagens = impedimentos.map(({ mensagem }) => mensagem);
  return { tipo: 'recusada', mensagens: mensagens.length > 0 ? mensagens : [SITUACAO_MUDOU] };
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
  const aviso = item.avisoAntesDePublicar ?? null;
  return { tipo: 'lida', inicio, fim, aviso, conferencia: null };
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
