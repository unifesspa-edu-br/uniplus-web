import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { useApiResource } from '@uniplus/shared-core/http';
import { FalhaDeLeituraComponent, acompanharLeitura } from '@uniplus/shared-ui/components';
import {
  certamePublicoDoPortalRequest,
  type CertamePublicoResponse,
  PORTAL_BASE_PATH,
} from '@uniplus/shared-data/portal';
import { CertamePublicacoesComponent } from '../publicacoes/certame-publicacoes';
import { CopiarLinkPublicacoesComponent } from './copiar-link-publicacoes';
import { paraPublicacoes } from '../publicacoes/publicacoes.repository';

@Component({
  selector: 'ptl-processo-compartilhado',
  standalone: true,
  imports: [CertamePublicacoesComponent, CopiarLinkPublicacoesComponent, FalhaDeLeituraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './processo-compartilhado.html',
})
export class ProcessoCompartilhadoComponent {
  readonly identificador = input.required<string>();
  private readonly basePath = inject(PORTAL_BASE_PATH);
  private readonly injector = inject(Injector);
  private readonly elemento = inject(ElementRef<HTMLElement>);
  /** A primeira resposta de cada processo pedido leva o foco; a nova tentativa cuida do seu. */
  private identificadorAtendido: string | undefined;
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');
  protected readonly consulta = useApiResource<CertamePublicoResponse>(() =>
    certamePublicoDoPortalRequest(this.basePath, this.identificador()),
  );
  protected readonly leitura = acompanharLeitura({
    falha: computed(() =>
      this.consulta.problem()?.status === 404
        ? null
        : this.consulta.problem() || this.consulta.error()
          ? 'Não foi possível carregar o processo.'
          : null,
    ),
    pendente: this.consulta.isLoading,
    recusada: computed(() => this.consulta.problem()?.status === 404),
    recarregar: () => this.consulta.reload(),
    registro: this.identificador,
    destino: () => this.titulo()?.nativeElement,
  });
  protected readonly publicacoes = computed(() => {
    const certame = this.consulta.data();
    return certame ? paraPublicacoes(certame) : undefined;
  });

  constructor() {
    effect(() => {
      const identificador = this.identificador();
      // Pedir outro processo zera o atendimento, para que a volta ao anterior leve o foco de novo.
      if (this.identificadorAtendido !== identificador) this.identificadorAtendido = undefined;
      if (this.consulta.isLoading() || this.identificadorAtendido !== undefined) return;
      const dados = this.consulta.data();
      if (dados && dados.identificador !== identificador) return;
      if (!dados && !this.consulta.problem() && !this.consulta.error()) return;
      this.identificadorAtendido = identificador;
      afterNextRender(() => this.focarPrimeiraResposta(identificador), { injector: this.injector });
    });
  }

  private focarPrimeiraResposta(identificador: string): void {
    if (this.identificador() !== identificador) return;
    const ativo = document.activeElement;
    if (ativo && ativo !== document.body && !this.elemento.nativeElement.contains(ativo)) return;
    const titulo = this.titulo()?.nativeElement;
    titulo?.scrollIntoView({ block: 'start' });
    titulo?.focus({ preventScroll: true });
  }
}
