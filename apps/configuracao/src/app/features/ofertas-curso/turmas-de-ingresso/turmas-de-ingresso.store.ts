import { Injectable, computed, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  ProblemI18nService,
  STATUS_HTTP,
  useApiResource,
  withVendorMime,
} from '@uniplus/shared-core/http';
import {
  CONFIGURACAO_BASE_PATH,
  OfertaCursoDto,
  TurmaDeIngressoDto,
} from '@uniplus/shared-data/configuracao';

/** A oferta de curso do endereço e as turmas de ingresso dela, como a API as devolve. */
@Injectable()
export class TurmasDeIngressoStore {
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);
  readonly ofertaId = inject(ActivatedRoute).snapshot.paramMap.get('ofertaId') ?? '';
  private readonly urlDaOferta = `${this.basePath}/api/configuracao/ofertas-curso/${encodeURIComponent(this.ofertaId)}`;

  private readonly leituraDaOferta = useApiResource<OfertaCursoDto>(() => ({
    url: this.urlDaOferta,
    context: withVendorMime('oferta-curso', 1),
  }));
  private readonly leituraDasTurmas = useApiResource<readonly TurmaDeIngressoDto[]>(() => ({
    url: `${this.urlDaOferta}/turmas`,
    context: withVendorMime('turma-de-ingresso', 1),
  }));
  private readonly leituras = [this.leituraDaOferta, this.leituraDasTurmas] as const;

  readonly oferta = this.leituraDaOferta.data;
  /** `null` enquanto não foram lidas: lista vazia só existe quando a API a devolve. */
  readonly turmas = this.leituraDasTurmas.data;
  readonly carregando = computed(() => this.leituras.some((leitura) => leitura.isLoading()));
  readonly inexistente = computed(() =>
    this.leituras.some((leitura) => leitura.problem()?.status === STATUS_HTTP.NAO_ENCONTRADO),
  );
  /** A falha que a nova tentativa pode resolver: a oferta inexistente tem o próprio aviso. */
  readonly falha = computed(() => (this.inexistente() ? null : this.mensagemDaFalha()));

  tentarNovamente(): void {
    if (!this.carregando()) this.recarregar();
  }

  /** Relê a oferta junto: uma escrita pode ter descoberto que ela não existe mais. */
  recarregar(): void {
    this.leituras.forEach((leitura) => leitura.reload());
  }

  private mensagemDaFalha(): string | null {
    const problema = this.leituras
      .map((leitura) => leitura.problem())
      .find((item) => item !== null);
    if (problema) return this.problemI18n.resolve(problema).title;
    const semResposta = this.leituras.some((leitura) => leitura.error() !== undefined);
    return semResposta ? this.problemI18n.semResposta().title : null;
  }
}
