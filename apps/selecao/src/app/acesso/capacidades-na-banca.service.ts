import { Injectable, computed, inject, signal } from '@angular/core';
import { AuthService, pessoaDaSessao } from '@uniplus/shared-auth/bootstrap';
import { comRecusaDePermissaoTratadaNaChamada, isApiOk } from '@uniplus/shared-core/http';
import { CapacidadesNaBancaApi, type CapacidadesNaBancaDto } from '@uniplus/shared-data/selecao';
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
  private chaveDaLeitura(processoId: string, comoApoio: boolean): string {
    return `${processoId}|${comoApoio ? 'apoio' : 'guarda'}`;
  }
  private readonly pessoa = computed(() => pessoaDaSessao(this.auth.sessao()));
  private pessoaDaMemoria: string | null = null;
  private geracao = 0;

  /** A pessoa da sessão: quem exibe capacidades lê de novo quando ela muda. */
  readonly pessoaDaSessao = this.pessoa;

  /** O valor guardado do processo; `lendo` enquanto não houver leitura, e quando a pessoa trocou. */
  capacidadesDe(processoId: string): LeituraDeCapacidades {
    return this.pessoa() === this.pessoaDaMemoria
      ? (this.leituras().get(processoId) ?? { estado: 'lendo' })
      : { estado: 'lendo' };
  }

  /**
   * Lê de novo na API; chamadas ao mesmo tempo, para o mesmo processo e com o mesmo tratamento da recusa, dividem a mesma leitura. Quem
   * só apoia a tela (e mostra a falha por conta própria) passa `comoApoio`, para a recusa não
   * levar a pessoa para fora da página. Enquanto a leitura corre, o valor guardado fica `lendo`.
   */
  ler(processoId: string, comoApoio = false): Promise<LeituraDeCapacidades> {
    this.descartarSePessoaMudou();
    const chave = this.chaveDaLeitura(processoId, comoApoio);
    const andamento = this.emAndamento.get(chave);
    if (andamento) return andamento;
    this.guardar(processoId, { estado: 'lendo' });
    const leitura = this.lerParaAPessoaAtual(processoId, comoApoio);
    this.emAndamento.set(chave, leitura);
    return leitura;
  }

  /** Se a pessoa mudou durante a consulta, a resposta é descartada e a leitura recomeça para ela. */
  private async lerParaAPessoaAtual(
    processoId: string,
    comoApoio: boolean,
  ): Promise<LeituraDeCapacidades> {
    const geracao = this.geracao;
    const resultado = await this.consultar(processoId, comoApoio);
    this.descartarSePessoaMudou();
    if (geracao !== this.geracao) return this.ler(processoId, comoApoio);
    this.emAndamento.delete(this.chaveDaLeitura(processoId, comoApoio));
    this.guardar(processoId, resultado);
    return resultado;
  }

  private async consultar(processoId: string, comoApoio: boolean): Promise<LeituraDeCapacidades> {
    try {
      const consulta = comoApoio
        ? this.api.obter(processoId, comRecusaDePermissaoTratadaNaChamada())
        : this.api.obter(processoId);
      const resultado = await firstValueFrom(consulta);
      if (isApiOk(resultado)) return this.leituraDe(resultado.data);
      if (resultado.status === 404) return { estado: 'lida', capacidades: SEM_CAPACIDADES };
      if (resultado.status === 401 || resultado.status === 403) return { estado: 'recusada' };
    } catch {
      // Sem rede: a pessoa recebe a mesma mensagem das demais falhas passageiras.
    }
    return { estado: 'indisponivel', mensagem: MENSAGEM_INDISPONIVEL };
  }

  private leituraDe(capacidades: CapacidadesNaBancaDto): LeituraDeCapacidades {
    return {
      estado: 'lida',
      capacidades: {
        ...capacidades,
        bancasDeHomologacao: capacidades.bancasDeHomologacao ?? [],
        bancasDeAvaliacao: capacidades.bancasDeAvaliacao ?? [],
        bancasDeRecurso: capacidades.bancasDeRecurso ?? [],
        bancasComSessoes: capacidades.bancasComSessoes ?? [],
        bancasDaClassificacao: capacidades.bancasDaClassificacao ?? [],
      },
    };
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
