import { type Observable, Subject, debounceTime, filter, map, switchMap } from 'rxjs';
import type { ApiResult } from '@uniplus/shared-core/http';
import type {
  AvaliacaoDaInscricaoDto,
  AvaliacaoDaInscricaoRequest,
} from '@uniplus/shared-data/selecao';

/** O tempo sem nova mudança antes de consultar: quem digita não dispara uma consulta por tecla. */
export const ESPERA_DA_CONSULTA_MS = 400;

type RespostaDaAvaliacao = ApiResult<AvaliacaoDaInscricaoDto>;

interface Pedido {
  readonly revisao: number;
  readonly corpo: AvaliacaoDaInscricaoRequest;
}

/**
 * A consulta da avaliação à API, depois da espera e só com o último pedido. Guarda a revisão das
 * respostas do candidato: a resposta de uma consulta vale só se a revisão não avançou desde o pedido.
 */
export class ConsultaDaAvaliacao {
  private revisaoAtual = 0;
  private readonly pedidos = new Subject<Pedido>();

  /** As respostas da API que ainda valem; a que descreve uma revisão anterior é descartada. */
  readonly respostas: Observable<RespostaDaAvaliacao> = this.pedidos.pipe(
    debounceTime(ESPERA_DA_CONSULTA_MS),
    switchMap(({ revisao, corpo }) =>
      this.avaliar(corpo).pipe(map((resultado) => ({ revisao, resultado }))),
    ),
    filter(({ revisao }) => revisao === this.revisaoAtual),
    map(({ resultado }) => resultado),
  );

  constructor(
    private readonly avaliar: (
      corpo: AvaliacaoDaInscricaoRequest,
    ) => Observable<RespostaDaAvaliacao>,
  ) {}

  revisao(): number {
    return this.revisaoAtual;
  }

  avancarRevisao(): void {
    this.revisaoAtual++;
  }

  pedir(corpo: AvaliacaoDaInscricaoRequest): void {
    this.pedidos.next({ revisao: this.revisaoAtual, corpo });
  }
}
