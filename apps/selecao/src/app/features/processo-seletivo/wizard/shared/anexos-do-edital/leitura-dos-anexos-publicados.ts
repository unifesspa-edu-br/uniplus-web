import { computed, effect, signal, untracked } from '@angular/core';
import { acompanharLeitura } from '@uniplus/shared-ui/components';
import { isApiOk } from '@uniplus/shared-core/http';
import type { DocumentoDoAtoDto } from '@uniplus/shared-data/selecao';

import { tituloDoPasso } from '../titulo-do-passo';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { extensaoDoArquivo } from './anexos-do-edital';
import { AnexosDoEdital } from './envio-do-anexo.service';

type AnexosPublicados =
  | { readonly estado: 'lendo' }
  | { readonly estado: 'falha' }
  | { readonly estado: 'lido'; readonly anexos: readonly DocumentoDoAtoDto[] };

export interface AnexoEmConsulta {
  readonly chave: string;
  readonly documentoAPublicarId: string | null;
  readonly nome: string;
  readonly arquivo: string;
  readonly formato: string;
}

export class LeituraDosAnexosPublicados {
  readonly publicados = signal<AnexosPublicados | null>(null);
  private leituraAtual = 0;
  readonly acompanhamento = acompanharLeitura({
    falha: computed(() =>
      this.publicados()?.estado === 'falha'
        ? 'Não foi possível ler os anexos publicados deste processo.'
        : null,
    ),
    pendente: computed(() => this.publicados()?.estado === 'lendo'),
    recarregar: () => this.tentarDeNovo(),
    destino: tituloDoPasso,
  });

  constructor(
    private readonly store: ProcessoSeletivoStore,
    private readonly servico: AnexosDoEdital,
    private readonly publicado: () => boolean,
    private readonly atoId: () => string | null,
  ) {
    effect(() => this.acompanhar());
  }

  private acompanhar(): void {
    this.store.geracao();
    const id = this.store.processoSeletivoId();
    const atoId = this.atoId();
    const ler = this.publicado() && id !== null && atoId !== null;
    untracked(() => {
      if (!ler) this.publicados.set(null);
      else void this.ler(id, atoId);
    });
  }

  tentarDeNovo(): boolean {
    const id = this.store.processoSeletivoId();
    const atoId = this.atoId();
    if (id === null || atoId === null) return false;
    void this.ler(id, atoId);
    return true;
  }

  async ler(processoId: string, atoId: string): Promise<void> {
    const geracao = this.store.geracao();
    const leitura = ++this.leituraAtual;
    this.publicados.set({ estado: 'lendo' });
    const atos = await this.servico.listarAtos(processoId);
    if (geracao !== this.store.geracao() || leitura !== this.leituraAtual) return;
    const ato = isApiOk(atos) ? atos.data.find((item) => item.id === atoId) : undefined;
    this.publicados.set(
      ato === undefined ? { estado: 'falha' } : { estado: 'lido', anexos: ato.anexos },
    );
  }
}

export function formatoDoArquivo(nomeArquivo: string): string {
  return extensaoDoArquivo(nomeArquivo).toUpperCase();
}

export function comoAnexoPublicado(anexo: DocumentoDoAtoDto): AnexoEmConsulta {
  return {
    chave: anexo.documentoAPublicarId,
    documentoAPublicarId: anexo.documentoAPublicarId,
    nome: anexo.nomeDeExibicao ?? anexo.nomeArquivo,
    arquivo: anexo.nomeArquivo,
    formato: formatoDoArquivo(anexo.nomeArquivo),
  };
}
