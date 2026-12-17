import { Injectable, computed, inject, signal } from '@angular/core';
import { AuthService, pessoaDaSessao } from '@uniplus/shared-auth/bootstrap';
import { isApiOk } from '@uniplus/shared-core/http';
import { CapacidadesNaBancaApi } from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import { CapacidadesNaBanca, SEM_CAPACIDADES } from './capacidades-na-banca';

/** Como está a leitura das capacidades de um processo. */
export type LeituraDeCapacidades =
  | { readonly estado: 'lendo' }
  | { readonly estado: 'lida'; readonly capacidades: CapacidadesNaBanca }
  | { readonly estado: 'recusada' }
  | { readonly estado: 'indisponivel'; readonly mensagem: string };

const MENSAGEM_INDISPONIVEL =
  'Não foi possível confirmar o seu acesso agora. Tente de novo em instantes.';

/**
 * Guarda, por processo, o que a pessoa pode fazer pelas bancas em que está designada. A API manda a
 * resposta sem cache, porque a designação pode mudar: quem abre uma tela lê de novo com `ler`, e
 * quem já está nela usa o valor guardado com `capacidadesDe`. A memória é descartada quando a
 * pessoa da sessão muda; a renovação do token não a descarta.
 */
@Injectable({ providedIn: 'root' })
export class CapacidadesNaBancaDoProcesso {
  private readonly api = inject(CapacidadesNaBancaApi);
  private readonly auth = inject(AuthService);

  private readonly leituras = signal<ReadonlyMap<string, LeituraDeCapacidades>>(new Map());
  private readonly emAndamento = new Map<string, Promise<LeituraDeCapacidades>>();
  private readonly pessoa = computed(() => pessoaDaSessao(this.auth.sessao()));
  private pessoaDaMemoria: string | null = null;
  private geracao = 0;

  /** O valor guardado do processo; `lendo` enquanto não houver leitura, e quando a pessoa trocou. */
  capacidadesDe(processoId: string): LeituraDeCapacidades {
    return this.pessoa() === this.pessoaDaMemoria
      ? (this.leituras().get(processoId) ?? { estado: 'lendo' })
      : { estado: 'lendo' };
  }

  /** Lê de novo na API; chamadas ao mesmo tempo para o mesmo processo dividem a mesma leitura. */
  ler(processoId: string): Promise<LeituraDeCapacidades> {
    this.descartarSePessoaMudou();
    const andamento = this.emAndamento.get(processoId);
    if (andamento) return andamento;
    const geracao = this.geracao;
    const leitura = this.consultar(processoId).then((resultado) => {
      if (geracao === this.geracao) {
        this.emAndamento.delete(processoId);
        this.guardar(processoId, resultado);
      }
      return resultado;
    });
    this.emAndamento.set(processoId, leitura);
    return leitura;
  }

  private async consultar(processoId: string): Promise<LeituraDeCapacidades> {
    try {
      const resultado = await firstValueFrom(this.api.obter(processoId));
      if (isApiOk(resultado)) return { estado: 'lida', capacidades: resultado.data };
      if (resultado.status === 404) return { estado: 'lida', capacidades: SEM_CAPACIDADES };
      if (resultado.status === 401 || resultado.status === 403) return { estado: 'recusada' };
    } catch {
      // Sem rede: a pessoa recebe a mesma mensagem das demais falhas passageiras.
    }
    return { estado: 'indisponivel', mensagem: MENSAGEM_INDISPONIVEL };
  }

  private guardar(processoId: string, leitura: LeituraDeCapacidades): void {
    this.leituras.update((atual) => new Map(atual).set(processoId, leitura));
  }

  private descartarSePessoaMudou(): void {
    const pessoa = this.pessoa();
    if (pessoa === this.pessoaDaMemoria) return;
    this.geracao += 1;
    this.pessoaDaMemoria = pessoa;
    this.emAndamento.clear();
    this.leituras.set(new Map());
  }
}
