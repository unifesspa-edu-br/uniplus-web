import type { HttpContext } from '@angular/common/http';
import { Injectable, inject, type Provider } from '@angular/core';
import type { Cursor } from '@uniplus/shared-core/http';
import {
  DecisoesDaHomologacaoApi,
  IdentificadoresDaApuracaoApi,
  ResultadoDaDecisaoDaHomologacaoCodigo,
  SituacaoDoParecerNaApuracaoCodigo,
  SugestaoNaApuracaoCodigo,
  TipoMotivoDeDecisaoCodigo,
  type FiltroDaApuracao,
  type LocalDaDecisao,
  type PedidoDeParecer,
} from '@uniplus/shared-data/selecao';
import {
  podeDecidirAHomologacao,
  type CapacidadesNaBanca,
} from '../../../acesso/capacidades-na-banca';
import { AtoDoParecer } from '../../parecer-da-banca/ato-do-parecer';
import { TIPO_DOS_MOTIVOS_DO_CADASTRO } from '../../parecer-da-banca/motivos-do-dialogo';
import { CAMPO_DO_CODIGO_DA_DECISAO, TABELA_DE_RECUSAS_DA_DECISAO } from './recusas-da-decisao';
import { TEXTOS_DA_HOMOLOGACAO } from './textos-da-homologacao';

@Injectable()
export class AtoDaHomologacao extends AtoDoParecer<FiltroDaApuracao, PedidoDeParecer> {
  private readonly decisoes = inject(DecisoesDaHomologacaoApi);
  private readonly identificadores = inject(IdentificadoresDaApuracaoApi);
  readonly textos = TEXTOS_DA_HOMOLOGACAO;
  readonly recusas = {
    tabela: TABELA_DE_RECUSAS_DA_DECISAO,
    campoDoCodigo: CAMPO_DO_CODIGO_DA_DECISAO,
  };

  bancasDoAto(capacidades: CapacidadesNaBanca) {
    return capacidades.bancasDeHomologacao;
  }

  podeDarParecer(capacidades: CapacidadesNaBanca): boolean {
    return podeDecidirAHomologacao(capacidades);
  }

  /** Em conjunto só se defere: o indeferimento é feito uma inscrição por vez. */
  pedidoEmConjunto(motivoId: string, inscricaoIds: string[]): PedidoDeParecer {
    return { resultado: ResultadoDaDecisaoDaHomologacaoCodigo.DEFERIDA, motivoId, inscricaoIds };
  }

  enviar(local: LocalDaDecisao, pedido: PedidoDeParecer, contexto: HttpContext) {
    return this.decisoes.decidir(local, pedido, contexto);
  }

  override listarIdentificadores(local: LocalDaDecisao, filtro: FiltroDaApuracao, cursor?: Cursor) {
    const filtroDeferivel: FiltroDaApuracao = {
      ...filtro,
      sugestao: SugestaoNaApuracaoCodigo.DEFERIR,
      situacaoDoParecer: SituacaoDoParecerNaApuracaoCodigo.SEM_PARECER,
    };
    return this.identificadores.listar(local, filtroDeferivel, cursor);
  }
}

/** Quem hospeda uma peça comum da tela do parecer na homologação fornece o ato por aqui. */
export const ATO_DA_HOMOLOGACAO: Provider[] = [
  { provide: AtoDoParecer, useClass: AtoDaHomologacao },
  {
    provide: TIPO_DOS_MOTIVOS_DO_CADASTRO,
    useValue: TipoMotivoDeDecisaoCodigo.HOMOLOGACAO_DAS_INSCRICOES,
  },
];
