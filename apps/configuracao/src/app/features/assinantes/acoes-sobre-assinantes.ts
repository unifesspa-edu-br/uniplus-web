import { Injectable, inject } from '@angular/core';
import { ApiResult, ProblemI18nService, textoDaRecusaOuTitulo } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { AssinanteDto, AssinantesApi } from '@uniplus/shared-data/configuracao';
import { AssinantesStore } from './assinantes.store';
import { EscritaDosAssinantes } from './escrita-dos-assinantes';

const RESULTADO_NAO_CONFIRMADO =
  'Não foi possível confirmar se a ação foi feita. Confira a lista antes de repetir.';

/** As ações sobre um cadastro existente, sempre sobre a versão lida na lista. */
@Injectable()
export class AcoesSobreAssinantes {
  private readonly api = inject(AssinantesApi);
  private readonly store = inject(AssinantesStore);
  private readonly escrita = inject(EscritaDosAssinantes);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);

  reenviarConvite(assinante: AssinanteDto): void {
    const unidadeId = this.store.unidadeId();
    if (unidadeId === null) return;
    const envio = this.api.reenviarConvite(unidadeId, assinante.id, assinante.versaoDoCadastro);
    this.escrita.executar(envio, (result) => this.concluir(result, 'Convite reenviado.'));
  }

  /** Toda resposta relê a lista: recusa, versão antiga ou falha deixam a tela desatualizada. */
  private concluir(result: ApiResult<AssinanteDto>, feito: string): void {
    if (result.ok) {
      this.notifications.success(this.escrita.aviso(feito));
      this.escrita.relerLista(feito);
      return;
    }
    const aviso = this.avisoDaRecusa(result);
    this.notifications.warning(this.escrita.aviso(aviso));
    this.escrita.relerLista(aviso);
  }

  /** Sem resposta ou com falha do servidor, a ação pode ter sido feita. */
  private avisoDaRecusa({ problem }: Extract<ApiResult<AssinanteDto>, { ok: false }>): string {
    if (problem.status === 0 || problem.status >= 500) return RESULTADO_NAO_CONFIRMADO;
    return textoDaRecusaOuTitulo(problem, this.problemI18n.resolve(problem).title);
  }
}
