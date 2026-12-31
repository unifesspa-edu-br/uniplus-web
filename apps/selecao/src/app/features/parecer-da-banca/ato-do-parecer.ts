import type { HttpContext } from '@angular/common/http';
import type { ApiResult, Cursor, ProblemDetails } from '@uniplus/shared-core/http';
import type { IdentificadorDaInscricaoDto, LocalDaDecisao } from '@uniplus/shared-data/selecao';
import type { TabelaDeRecusas } from '@uniplus/shared-ui/components';
import type { Observable } from 'rxjs';
import type { CapacidadesNaBanca } from '../../acesso/capacidades-na-banca';

export interface BancaDoAto {
  readonly faseId: string;
  readonly bancaId: string;
  readonly nome: string;
}

export interface RecusasDoAto {
  readonly tabela: TabelaDeRecusas;
  readonly campoDoCodigo: Readonly<Record<string, string>>;
}

export interface TextosDaPaginaDoParecer {
  readonly titulo: string;
  readonly verificandoAcesso: string;
  readonly acessoNegado: string;
}

export interface TextosDoParecerEmConjunto {
  readonly titulo: string;
  readonly semInscricoes: string;
  readonly repitaOEnvio: string;
  readonly semMotivoCadastrado: string;
  readonly legendaDoMotivo: string;
  readonly escolhaOMotivo: string;
  readonly pedidoInterrompido: string;
  readonly operacaoEmCurso: string;
  confirmacao(quantidade: number): string;
  progresso(feitas: number, total: number): string;
  conclusao(feitas: number): string;
  resultadoParcial(feitas: number, total: number): string;
  recusaDoPedido(feitasAntes: number): string;
}

export interface TextosDoAto {
  readonly pagina: TextosDaPaginaDoParecer;
  readonly emConjunto: TextosDoParecerEmConjunto;
}

/**
 * O que um ato da banca, dado por inscrição, informa às peças comuns da tela: quem pode praticá-lo,
 * quais motivos aceita, como o pedido em conjunto é montado e enviado, e o que a tela diz.
 */
export abstract class AtoDoParecer<Filtro = unknown, Pedido extends object = object> {
  abstract readonly recusas: RecusasDoAto;
  abstract readonly textos: TextosDoAto;

  abstract bancasDoAto(capacidades: CapacidadesNaBanca): readonly BancaDoAto[];
  abstract podeDarParecer(capacidades: CapacidadesNaBanca): boolean;
  abstract pedidoEmConjunto(motivoId: string, inscricaoIds: string[]): Pedido;
  /** Os campos, além do motivo, que o diálogo mostra agora e em que se corrige a recusa da API. */
  camposDoDialogo?(): readonly string[];
  abstract enviar(
    local: LocalDaDecisao,
    pedido: Pedido,
    contexto: HttpContext,
  ): Observable<ApiResult<unknown>>;
  /**
   * As inscrições do filtro que ainda podem receber o parecer em conjunto. Só existe no ato que
   * oferece o parecer a todo o filtro.
   */
  listarIdentificadores?(
    local: LocalDaDecisao,
    filtro: Filtro,
    cursor?: Cursor,
  ): Observable<ApiResult<readonly IdentificadorDaInscricaoDto[]>>;
  /** A recusa da leitura do filtro que o ato explica no diálogo e trata na tela, além das comuns. */
  trataRecusaDaLeitura?(problema: ProblemDetails): boolean;
}
