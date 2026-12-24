import { Injectable, inject, signal } from '@angular/core';
import type { LocalDaDecisao } from '@uniplus/shared-data/selecao';
import type { CapacidadesNaBanca } from '../../acesso/capacidades-na-banca';
import { CapacidadesNaBancaDoProcesso } from '../../acesso/capacidades-na-banca.service';
import { AtoDoParecer } from './ato-do-parecer';

export type SituacaoDoAcesso = 'verificando' | 'permitido' | 'negado' | 'indisponivel';

/** O acesso de quem está na tela ao ato desta banca, lido de novo a cada entrada e atualização. */
@Injectable()
export class AcessoPelaBanca {
  private readonly capacidades = inject(CapacidadesNaBancaDoProcesso);
  private readonly ato: AtoDoParecer = inject(AtoDoParecer);
  private geracao = 0;
  private readonly estado = signal<SituacaoDoAcesso>('verificando');
  private readonly banca = signal<string | null>(null);
  private readonly lidas = signal<CapacidadesNaBanca | null>(null);
  readonly situacao = this.estado.asReadonly();
  readonly nomeDaBanca = this.banca.asReadonly();
  readonly capacidadesLidas = this.lidas.asReadonly();

  async ler(local: LocalDaDecisao): Promise<void> {
    const geracao = ++this.geracao;
    this.estado.set('verificando');
    this.banca.set(null);
    this.lidas.set(null);
    const leitura = await this.capacidades.ler(local.processoId, true);
    if (geracao !== this.geracao) return;
    if (leitura.estado !== 'lida') {
      this.estado.set(leitura.estado === 'indisponivel' ? 'indisponivel' : 'negado');
      return;
    }
    this.aplicar(local, leitura.capacidades);
  }

  /** A API recusou uma leitura depois de o acesso ter sido confirmado. */
  negar(): void {
    this.estado.set('negado');
  }

  private aplicar(local: LocalDaDecisao, capacidades: CapacidadesNaBanca): void {
    const banca = this.ato
      .bancasDoAto(capacidades)
      .find((item) => item.faseId === local.faseId && item.bancaId === local.bancaId);
    this.banca.set(banca?.nome ?? null);
    this.lidas.set(capacidades);
    this.estado.set(banca && this.ato.podeDarParecer(capacidades) ? 'permitido' : 'negado');
  }
}
