import { Injectable, computed, inject, signal } from '@angular/core';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import type { BancaDeAvaliacaoDto, LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';

import { bancaDeAvaliacao } from '../../acesso/capacidades-na-banca';
import { CapacidadesNaBancaDoProcesso } from '../../acesso/capacidades-na-banca.service';
import { ehImpedimentoPorInscricao } from '../../acesso/recusa-de-acesso';
import { TRABALHO_DA_BANCA } from './trabalho-da-banca';

/** `sem-acesso` cobre a banca inexistente e a sem acesso: a API responde o mesmo às duas. */
export type SituacaoDoAcesso =
  | 'verificando'
  | 'permitido'
  | 'sem-acesso'
  | 'inscrito'
  | 'indisponivel';

export type FimDoAcesso = Extract<SituacaoDoAcesso, 'sem-acesso' | 'inscrito'>;

const BANCA_NAO_ENCONTRADA = 'uniplus.selecao.processo_seletivo.nao_encontrado';

export interface RecusasDaBanca {
  /** O 403 ou o 404 que a lista, a busca ou o resumo receberam. */
  readonly daLeitura: ProblemDetails | null;
  readonly aoAssumir: ProblemDetails | null;
  readonly aoAtribuir: ProblemDetails | null;
}

function encerraAoAssumir(recusa: ProblemDetails | null): boolean {
  if (recusa === null) return false;
  return recusa.code === BANCA_NAO_ENCONTRADA || ehImpedimentoPorInscricao(recusa);
}

/** Ao atribuir, o processo não encontrado pode ser só a perda da condução da banca. */
function encerraAoAtribuir(recusa: ProblemDetails | null): boolean {
  return recusa !== null && ehImpedimentoPorInscricao(recusa);
}

/** O fim do acesso à banca que as recusas provam; nulo quando não provam. */
export function fimDoAcesso(recusas: RecusasDaBanca): FimDoAcesso | null {
  const { daLeitura, aoAssumir, aoAtribuir } = recusas;
  const provas = [
    daLeitura,
    encerraAoAssumir(aoAssumir) ? aoAssumir : null,
    encerraAoAtribuir(aoAtribuir) ? aoAtribuir : null,
  ].filter((recusa) => recusa !== null);
  if (provas.length === 0) return null;
  return provas.some(ehImpedimentoPorInscricao) ? 'inscrito' : 'sem-acesso';
}

/** A banca da rota e se a pessoa pode trabalhar nela. */
@Injectable()
export class AcessoAAnalise {
  private readonly capacidades = inject(CapacidadesNaBancaDoProcesso);
  private readonly trabalho = inject(TRABALHO_DA_BANCA);
  private readonly daRota = signal<LocalDaBancaDeAvaliacao | null>(null);
  private readonly atual = signal<SituacaoDoAcesso>('verificando');
  private geracao = 0;
  readonly local = this.daRota.asReadonly();
  readonly situacao = this.atual.asReadonly();
  /** A banca da rota, só enquanto a pessoa pode trabalhar nela. */
  readonly localPermitido = computed(() => (this.atual() === 'permitido' ? this.daRota() : null));
  readonly banca = signal<BancaDeAvaliacaoDto | null>(null);

  iniciar(local: LocalDaBancaDeAvaliacao): void {
    this.daRota.set(local);
    void this.lerDesignacao(local);
  }

  tentarDeNovo(): void {
    const local = this.daRota();
    if (local) void this.lerDesignacao(local);
  }

  encerrar(fim: FimDoAcesso): void {
    this.atual.set(fim);
  }

  private async lerDesignacao(local: LocalDaBancaDeAvaliacao): Promise<void> {
    const geracao = ++this.geracao;
    this.atual.set('verificando');
    this.banca.set(null);
    const leitura = await this.capacidades.ler(local.processoId, true);
    if (geracao !== this.geracao) return;
    if (leitura.estado !== 'lida') {
      this.atual.set(leitura.estado === 'indisponivel' ? 'indisponivel' : 'sem-acesso');
      return;
    }
    this.admitir(bancaDeAvaliacao(leitura.capacidades, local));
  }

  /** A banca da rota só vale se for do trabalho desta tela. */
  private admitir(daRota: BancaDeAvaliacaoDto | null): void {
    const banca = daRota && this.trabalho.atende(daRota) ? daRota : null;
    this.banca.set(banca);
    this.atual.set(banca ? 'permitido' : 'sem-acesso');
  }
}
