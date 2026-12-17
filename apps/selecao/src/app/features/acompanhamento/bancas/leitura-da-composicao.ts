import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  ProblemI18nService,
  STATUS_HTTP,
  comRecusaDePermissaoTratadaNaChamada,
  type ApiResult,
} from '@uniplus/shared-core/http';
import { LeiturasEmOrdem } from '../../processo-seletivo/leitura';
import {
  ComposicaoDasBancasApi,
  type ComposicaoDaBancaDto,
  type LocalDaBanca,
} from '@uniplus/shared-data/selecao';

export type SituacaoDaComposicao =
  | { readonly estado: 'fechada' | 'lendo' | 'nao-encontrada' | 'acesso-negado' }
  | { readonly estado: 'falha'; readonly mensagem: string }
  | { readonly estado: 'lida'; readonly composicao: ComposicaoDaBancaDto };

/**
 * A leitura da composição de uma banca, provida pelo componente da banca: cada banca guarda a
 * própria situação. A recusa por permissão (403) é dita na tela, e a leitura mais nova vence a
 * que ainda estiver voltando.
 */
@Injectable()
export class LeituraDaComposicao {
  private readonly api = inject(ComposicaoDasBancasApi);
  private readonly i18n = inject(ProblemI18nService);
  private readonly interna = signal<SituacaoDaComposicao>({ estado: 'fechada' });
  private readonly ordem = new LeiturasEmOrdem();
  private readonly ultima = signal<ComposicaoDaBancaDto | null>(null);

  readonly situacao = this.interna.asReadonly();
  /**
   * A última composição lida com sucesso. Continua disponível enquanto uma releitura falha, para
   * os diálogos abertos não desaparecerem com o resultado de uma operação ainda por conferir.
   */
  readonly composicaoLida = this.ultima.asReadonly();

  /** Lê a composição; ao reler uma composição já lida, ela continua na tela até a resposta. */
  async ler(local: LocalDaBanca): Promise<void> {
    const aindaVale = this.ordem.iniciar();
    if (this.interna().estado !== 'lida') this.interna.set({ estado: 'lendo' });
    const situacao = await this.consultar(local);
    if (!aindaVale()) return;
    this.interna.set(situacao);
    if (situacao.estado === 'lida') this.ultima.set(situacao.composicao);
  }

  private async consultar(local: LocalDaBanca): Promise<SituacaoDaComposicao> {
    try {
      const resultado = await firstValueFrom(
        this.api.obterComposicao(local, comRecusaDePermissaoTratadaNaChamada()),
      );
      return this.situacaoDa(resultado);
    } catch {
      return { estado: 'falha', mensagem: this.i18n.semResposta().title };
    }
  }

  private situacaoDa(resultado: ApiResult<ComposicaoDaBancaDto>): SituacaoDaComposicao {
    if (resultado.ok) return { estado: 'lida', composicao: resultado.data };
    if (resultado.status === STATUS_HTTP.NAO_ENCONTRADO) return { estado: 'nao-encontrada' };
    if (resultado.status === STATUS_HTTP.SEM_PERMISSAO) return { estado: 'acesso-negado' };
    return { estado: 'falha', mensagem: this.i18n.resolve(resultado.problem).title };
  }
}
