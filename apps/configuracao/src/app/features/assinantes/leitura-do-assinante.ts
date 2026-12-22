import { Injectable, computed, inject, signal } from '@angular/core';
import {
  ProblemI18nService,
  UseApiResourceRef,
  useApiResource,
  withVendorMime,
} from '@uniplus/shared-core/http';
import {
  AssinanteDto,
  AssinantesApi,
  ContatosDoAssinanteDto,
} from '@uniplus/shared-data/configuracao';
import { AssinantesStore } from './assinantes.store';

/**
 * O cadastro e os contatos da pessoa aberta. A API registra cada leitura dos contatos: eles só são
 * pedidos com a pessoa aberta, e fechar os descarta.
 */
@Injectable()
export class LeituraDoAssinante {
  private readonly api = inject(AssinantesApi);
  private readonly store = inject(AssinantesStore);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly aberto = signal<AssinanteDto | null>(null);

  private readonly leituraDoCadastro = useApiResource<AssinanteDto>(() => {
    const url = this.url();
    return url === null ? undefined : { url, context: withVendorMime('assinante', 1) };
  });

  /**
   * Os contatos se leem depois do cadastro: a versão enviada na alteração nunca é mais nova que os
   * dados conferidos na tela.
   */
  private readonly leituraDosContatos = useApiResource<ContatosDoAssinanteDto>(() => {
    const url = this.url();
    if (url === null || this.leituraDoCadastro.isLoading() || !this.leituraDoCadastro.data()) {
      return undefined;
    }
    return { url: `${url}/contatos`, context: withVendorMime('contatos-de-assinante', 1) };
  });

  readonly cadastro = this.leituraDoCadastro.data;
  readonly contatos = this.leituraDosContatos.data;
  readonly carregando = computed(
    () => this.leituraDoCadastro.isLoading() || this.leituraDosContatos.isLoading(),
  );
  readonly falha = computed(
    () =>
      this.mensagemDaFalha(this.leituraDoCadastro) ?? this.mensagemDaFalha(this.leituraDosContatos),
  );
  /** As duas leituras chegaram e nenhuma está em curso ou falhou. */
  readonly completa = computed(
    () => !this.carregando() && this.falha() === null && this.contatos() !== null,
  );

  abrir(assinante: AssinanteDto): void {
    this.aberto.set(assinante);
  }

  fechar(): void {
    this.aberto.set(null);
  }

  /** Relê o cadastro e, em seguida, os contatos. */
  reler(): void {
    this.leituraDoCadastro.reload();
  }

  /** A pessoa de uma unidade que saiu da tela não é lida de novo por outra. */
  private url(): string | null {
    const aberto = this.aberto();
    if (aberto === null || aberto.unidadeId !== this.store.unidadeId()) return null;
    return this.api.urlDoAssinante(aberto.unidadeId, aberto.id);
  }

  private mensagemDaFalha(leitura: UseApiResourceRef<unknown>): string | null {
    const problema = leitura.problem();
    if (problema) return this.problemI18n.resolve(problema).title;
    return leitura.error() === undefined ? null : this.problemI18n.semResposta().title;
  }
}
