import { Injectable, computed, inject } from '@angular/core';
import type { ActivatedRouteSnapshot, CanDeactivateFn, Route } from '@angular/router';
import { ConfirmacaoDeSaida } from '../wizard/shared/saida-com-ato-digitado.guard';
import { PermissaoDeEnviarARetificacao } from './permissao-de-enviar-a-retificacao';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { PreenchimentoDasVagasDaRetificacao } from './vagas/preenchimento-das-vagas-da-retificacao.service';

export const saidaDaRetificacaoGuard: CanDeactivateFn<{ confirmarSaida(): boolean }> = (
  pagina,
  rota,
  _atual,
  proxima,
) => contemRota(proxima.root, rota.routeConfig) || pagina.confirmarSaida();

function contemRota(rota: ActivatedRouteSnapshot, configuracao: Route | null): boolean {
  return (
    configuracao !== null &&
    (rota.routeConfig === configuracao ||
      rota.children.some((filha) => contemRota(filha, configuracao)))
  );
}

@Injectable()
export class SaidaDaRetificacao {
  private readonly publicacao = inject(PublicacaoDaRetificacao);
  private readonly permissao = inject(PermissaoDeEnviarARetificacao);
  private readonly confirmacao = inject(ConfirmacaoDeSaida);
  private readonly preenchimento = inject(PreenchimentoDasVagasDaRetificacao);
  /** Há mudança na configuração, inclusive a que ainda está incompleta. */
  readonly configuracaoAlterada = computed(
    () =>
      this.publicacao.edicao.alterada() ||
      this.preenchimento.temEscolhaEmAndamento() ||
      this.publicacao.edicao.entradasInvalidas.temAlguma() ||
      this.publicacao.edicao.faltasDasDatas().length > 0,
  );
  /** Há algo digitado ou escolhido que se perde ao descartar ou ao sair. */
  readonly preenchido = computed(
    () =>
      this.configuracaoAlterada() ||
      this.publicacao.ato.preenchido() ||
      this.publicacao.ciclos.marcados().length > 0 ||
      this.publicacao.arquivos.preenchido(),
  );

  readonly pendente = computed(() => {
    const envio = this.publicacao.envio.estado().estado;
    if (envio === 'concluido') return false;
    return envio === 'enviando' || envio === 'naoConfirmado' || this.preenchido();
  });

  confirmar(): boolean {
    return !this.pendente() || this.confirmacao.confirmar(this.mensagem());
  }

  private mensagem(): string {
    if (this.publicacao.envio.estado().estado === 'naoConfirmado')
      return 'A retificação pode ter sido gravada. Confira em Publicações antes de enviar outra. Sair mesmo assim?';
    if (!this.permissao.podeEnviar())
      return 'O que você preencheu será perdido: não é gravado nem passa para outra pessoa. Sair mesmo assim?';
    return 'A retificação que você preencheu ainda não foi publicada e não fica guardada. Sair mesmo assim?';
  }
}
