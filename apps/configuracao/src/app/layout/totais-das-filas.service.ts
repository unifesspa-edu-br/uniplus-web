import type { HttpResourceRequest } from '@angular/common/http';
import { computed, inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { useApiResource, withVendorMime } from '@uniplus/shared-core/http';
import {
  AUTORIZACAO_BASE_PATH,
  type TotaisDasFilasDeAcessoDto,
} from '@uniplus/shared-data/autorizacao';
import { AlteracoesDeAcesso } from '../acesso/alteracoes-de-acesso.service';
import { PERMISSOES_DAS_TELAS, type CaminhoDeTela } from '../acesso/permissoes-das-telas';

const CAMPO_DO_TOTAL_DE_CADA_TELA = new Map<CaminhoDeTela, keyof TotaisDasFilasDeAcessoDto>([
  ['acessos/providencias', 'providencias'],
  ['acessos/fila-do-gestor', 'gestaoDeAcessos'],
  ['acessos/fila-da-protecao-de-dados', 'representanteDoControlador'],
]);

/** Total de pendências de cada fila de acesso, para exibir no menu. */
@Injectable()
export class TotaisDasFilas {
  private readonly basePath = inject(AUTORIZACAO_BASE_PATH);
  private readonly permissoes = inject(PermissoesService);
  private readonly alteracoes = inject(AlteracoesDeAcesso);
  private readonly navegacaoConcluida = toSignal(
    inject(Router).events.pipe(
      filter((evento) => evento instanceof NavigationEnd),
      map((evento) => evento.id),
    ),
  );
  // Texto, e não a lista, para que a renovação das permissões sem mudança não repita a consulta.
  private readonly filasAcessiveis = computed(() =>
    [...CAMPO_DO_TOTAL_DE_CADA_TELA.keys()]
      .filter((tela) => this.permissoes.temAlguma(...PERMISSOES_DAS_TELAS[tela]))
      .join(' '),
  );
  private readonly consulta = useApiResource<TotaisDasFilasDeAcessoDto>(() => this.requisicao());

  totalDaTela(caminho: CaminhoDeTela): number | undefined {
    const campo = CAMPO_DO_TOTAL_DE_CADA_TELA.get(caminho);
    if (!campo || this.consulta.isLoading()) return undefined;
    return this.consulta.data()?.[campo] ?? undefined;
  }

  private requisicao(): HttpResourceRequest | undefined {
    this.alteracoes.alteracoesConfirmadas();
    this.navegacaoConcluida();
    if (this.filasAcessiveis() === '') return undefined;
    return {
      url: `${this.basePath}/api/autorizacao/filas-de-acesso/totais`,
      context: withVendorMime('totais-das-filas-de-acesso', 1),
    };
  }
}
