import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  DocumentosEAtosDoProcessoApi,
  PublicacaoDoProcessoApi,
  type AtoDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import { acompanharLeitura } from '@uniplus/shared-ui/components';
import { ProcessoSeletivoStore } from '../processo-seletivo.store';

type Estado =
  | { estado: 'lendo' | 'falha' | 'semVersao' | 'naoConfirmada' }
  | { estado: 'lido'; ato: AtoDoProcessoDto };

function atoVeioCompleto(ato: AtoDoProcessoDto | undefined): ato is AtoDoProcessoDto {
  return (
    !!ato?.documentoPrincipal?.nomeArquivo &&
    !!ato.documentoPrincipal.documentoAPublicarId &&
    Array.isArray(ato.anexos)
  );
}

@Injectable()
export class LeituraDoAtoPublicado {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly publicacao = inject(PublicacaoDoProcessoApi);
  private readonly documentos = inject(DocumentosEAtosDoProcessoApi);
  private sequencia = 0;
  readonly estado = signal<Estado | null>(null);
  readonly ato = computed(() => {
    const atual = this.estado();
    return atual?.estado === 'lido' ? atual.ato : null;
  });
  readonly acompanhamento = acompanharLeitura({
    falha: computed(() =>
      this.estado()?.estado === 'falha'
        ? 'Não foi possível ler o edital e os anexos publicados deste processo.'
        : null,
    ),
    pendente: computed(() => this.estado()?.estado === 'lendo'),
    registro: computed(() => {
      const id = this.store.processoSeletivoId();
      return this.store.emConsulta() ? id : null;
    }),
    recarregar: () => this.tentarDeNovo(),
    destino: () => document.getElementById('anexo-edital-titulo'),
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.sequencia++);
    effect(() => {
      this.store.geracao();
      const id = this.store.processoSeletivoId();
      const consulta = this.store.emConsulta();
      const naoConfirmada = this.store.publicacaoNaoConfirmada();
      untracked(() => this.iniciar(consulta ? id : null, naoConfirmada));
    });
  }

  private iniciar(id: string | null, naoConfirmada: boolean): void {
    const sequencia = ++this.sequencia;
    if (id === null) this.estado.set(null);
    else if (naoConfirmada) this.estado.set({ estado: 'naoConfirmada' });
    else void this.ler(id, sequencia);
  }

  tentarDeNovo(): boolean {
    const id = this.store.processoSeletivoId();
    if (!this.store.emConsulta() || id === null || this.store.publicacaoNaoConfirmada())
      return false;
    this.iniciar(id, false);
    return true;
  }

  private async ler(id: string, sequencia: number): Promise<void> {
    this.estado.set({ estado: 'lendo' });
    try {
      const resposta = await firstValueFrom(this.publicacao.obterSnapshotVigente(id));
      if (sequencia !== this.sequencia) return;
      if (!resposta.ok) {
        const ausente =
          resposta.status === 422 &&
          resposta.problem.code === 'uniplus.selecao.snapshot.vigente_ausente';
        this.estado.set({ estado: ausente ? 'semVersao' : 'falha' });
      } else await this.lerAtos(id, resposta.data.atoId, sequencia);
    } catch {
      if (sequencia === this.sequencia) this.estado.set({ estado: 'falha' });
    }
  }

  private async lerAtos(id: string, atoId: string, sequencia: number): Promise<void> {
    const resposta = await firstValueFrom(this.documentos.listarAtosDoProcesso(id));
    if (sequencia !== this.sequencia) return;
    const ato = resposta.ok ? resposta.data.find((item) => item.id === atoId) : undefined;
    this.estado.set(atoVeioCompleto(ato) ? { estado: 'lido', ato } : { estado: 'falha' });
  }
}
