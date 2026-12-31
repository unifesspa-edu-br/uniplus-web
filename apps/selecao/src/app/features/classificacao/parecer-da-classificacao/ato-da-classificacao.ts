import type { HttpContext } from '@angular/common/http';
import { Injectable, inject, type Provider } from '@angular/core';
import type { Cursor, ProblemDetails } from '@uniplus/shared-core/http';
import {
  PareceresDaClassificacaoApi,
  type ConsultaDosPareceres,
  type LocalDaDecisao,
  type PedidoDoParecerDaClassificacao,
} from '@uniplus/shared-data/selecao';
import {
  podeEmitirParecerDaClassificacao,
  type CapacidadesNaBanca,
} from '../../../acesso/capacidades-na-banca';
import { ehRecusaDeAcesso } from '../../../acesso/recusa-de-acesso';
import { AtoDoParecer, type TextosDoAto } from '../../parecer-da-banca/ato-do-parecer';
import { MotivosDoDialogo } from '../../parecer-da-banca/motivos-do-dialogo';
import { ParecerAberto } from './parecer-aberto';
import { RECUSAS_DA_CLASSIFICACAO, pedeNovaLeitura } from './recusas-da-classificacao';
import {
  TEXTOS_DA_PAGINA_DA_CLASSIFICACAO,
  TEXTOS_EM_CONJUNTO_DA_CLASSIFICACAO,
  textoDaConfirmacaoDoParecer,
} from './textos-da-classificacao';

/** Só o parecer desfavorável leva itens do edital e texto complementar. */
const CAMPOS_DO_DESFAVORAVEL = ['itensDescumpridos', 'textoComplementar'] as const;

@Injectable()
export class AtoDaClassificacao extends AtoDoParecer<
  ConsultaDosPareceres,
  PedidoDoParecerDaClassificacao
> {
  private readonly pareceres = inject(PareceresDaClassificacaoApi);
  private readonly aberto = inject(ParecerAberto);
  readonly recusas = RECUSAS_DA_CLASSIFICACAO;
  readonly textos: TextosDoAto = {
    pagina: TEXTOS_DA_PAGINA_DA_CLASSIFICACAO,
    emConjunto: {
      ...TEXTOS_EM_CONJUNTO_DA_CLASSIFICACAO,
      confirmacao: (quantidade) => textoDaConfirmacaoDoParecer(this.aberto.sentido(), quantidade),
    },
  };

  bancasDoAto(capacidades: CapacidadesNaBanca) {
    return capacidades.bancasDaClassificacao;
  }

  podeDarParecer(capacidades: CapacidadesNaBanca): boolean {
    return podeEmitirParecerDaClassificacao(capacidades);
  }

  pedidoEmConjunto(motivoId: string, inscricaoIds: string[]): PedidoDoParecerDaClassificacao {
    return this.aberto.pedido(motivoId, inscricaoIds);
  }

  override camposDoDialogo(): readonly string[] {
    return this.aberto.sentido() === 'DESFAVORAVEL' ? CAMPOS_DO_DESFAVORAVEL : [];
  }

  enviar(local: LocalDaDecisao, pedido: PedidoDoParecerDaClassificacao, contexto: HttpContext) {
    return this.pareceres.emitir(local, pedido, contexto);
  }

  override listarIdentificadores(
    local: LocalDaDecisao,
    consulta: ConsultaDosPareceres,
    cursor?: Cursor,
  ) {
    return this.pareceres.identificadores(local, consulta, cursor);
  }

  override trataRecusaDaLeitura(problema: ProblemDetails): boolean {
    return pedeNovaLeitura(problema) || ehRecusaDeAcesso(problema);
  }
}

export const ATO_DA_CLASSIFICACAO: Provider[] = [
  ParecerAberto,
  { provide: MotivosDoDialogo, useExisting: ParecerAberto },
  { provide: AtoDoParecer, useClass: AtoDaClassificacao },
];
