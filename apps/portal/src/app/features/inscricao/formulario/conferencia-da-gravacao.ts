import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, map, switchMap } from 'rxjs';
import { type InscricaoDto, SituacaoInscricaoCodigo } from '@uniplus/shared-data/selecao';

import { AvaliacaoDaInscricaoEstado, type SituacaoNoPedido } from './avaliacao-da-inscricao.estado';
import { ConsultaRepetivel } from './consulta-repetivel';
import { Operacao, SituacaoRelida, TentativaDeGravacao } from './gravacao-da-inscricao.tipo';
import { InscricaoDoCandidatoService } from './inscricao-do-candidato.service';
import { LeituraDaInscricao } from './leitura-da-inscricao';

@Injectable()
export class ConferenciaDaGravacao {
  private readonly servico = inject(InscricaoDoCandidatoService);
  private readonly leitura = inject(LeituraDaInscricao);
  private readonly avaliacao = inject(AvaliacaoDaInscricaoEstado);
  readonly consulta = new ConsultaRepetivel();

  tentativa(operacao: Operacao, numeroDoRecibo: number | null): TentativaDeGravacao | null {
    const inscricao = this.leitura.inscricao();
    if (!inscricao) return null;
    return {
      operacao,
      eTag: inscricao.eTag,
      correcao: inscricao.situacao.codigo === SituacaoInscricaoCodigo.ENVIADA,
      numeroDoComprovante:
        Math.max(numeroDoRecibo ?? 0, this.leitura.inscricaoNaLista()?.numeroDoComprovante ?? 0) ||
        null,
    };
  }

  /**
   * A gravação pode ter acontecido sem a resposta chegar: o formulário só se libera com o ETag relido.
   * Uma mudança de ETag atualiza a tela; se a releitura falha, o aviso orienta a recarregar.
   */
  relerAGravada(eTagDaTentativa?: string): Observable<boolean> {
    return this.consulta.acompanhar(() => this.consultarAGravada(eTagDaTentativa));
  }

  private consultarAGravada(eTagDaTentativa?: string): Observable<boolean> {
    const processoId = this.leitura.processoId();
    if (processoId === null) return EMPTY;
    const pedido = this.avaliacao.situacaoNoPedido();
    return this.servico.obter(processoId).pipe(
      map((resultado) => {
        if (resultado.ok) this.adotarRelida(resultado.data, eTagDaTentativa, pedido);
        return resultado.ok;
      }),
    );
  }

  private adotarRelida(
    inscricao: InscricaoDto,
    eTagDaTentativa: string | undefined,
    pedido: SituacaoNoPedido,
  ): void {
    if (inscricao.eTag === eTagDaTentativa) this.leitura.adotarRevisao(inscricao);
    else {
      this.leitura.adotar(inscricao);
      this.avaliacao.aplicarDaGravacao(inscricao.avaliacao, pedido);
    }
  }

  relerComSituacao(operacao: Operacao, eTagDaTentativa?: string): Observable<boolean> {
    return this.consulta.acompanhar(() =>
      this.consultarAGravada(eTagDaTentativa).pipe(
        switchMap((lida) =>
          lida && operacao === 'enviando' ? this.leitura.relerASituacao() : [lida],
        ),
      ),
    );
  }

  situacaoRelida(): SituacaoRelida {
    return {
      inscricao: this.leitura.inscricao(),
      numeroDoComprovante: this.leitura.inscricaoNaLista()?.numeroDoComprovante ?? null,
      aceitaEnvio: this.leitura.aceitaEnvio(),
    };
  }
}

export function correcaoPendenteEncerrou(
  anterior: InscricaoDto | null,
  relida: InscricaoDto,
): boolean {
  return anterior?.alteracaoNaoEnviada != null && relida.alteracaoNaoEnviada == null;
}
