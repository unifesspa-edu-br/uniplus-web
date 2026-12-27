import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  type OnChanges,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  type CertamePublicadoDto,
  SELECAO_BASE_PATH,
  certamePublicadoRequest,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  DialogComponent,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  IndisponivelPeloMotivoDirective,
  PageHeaderComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { instanteLegivelComSegundos } from '@uniplus/shared-utils';

import { nomeDaChamada } from '../nome-da-chamada';
import { ChamadaDaManifestacaoComponent } from './chamada-da-manifestacao.component';
import { ComprovanteDaManifestacaoComponent } from './comprovante-da-manifestacao.component';
import { lerManifestacao } from './leitura-da-manifestacao';
import { RegistroDaManifestacao } from './registro-da-manifestacao';
import {
  CURSO_NAO_INFORMADO,
  MANIFESTAR_NAO_GARANTE_VAGA,
  QUEM_NAO_MANIFESTA_PERDE,
} from './textos-da-manifestacao';

/** A manifestação de interesse de quem está na conta, em um processo seletivo. */
@Component({
  selector: 'ptl-manifestacao-de-interesse-page',
  standalone: true,
  imports: [
    AlertComponent,
    ChamadaDaManifestacaoComponent,
    ComprovanteDaManifestacaoComponent,
    DialogComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    IndisponivelPeloMotivoDirective,
    PageHeaderComponent,
    RouterLink,
    SpinnerComponent,
  ],
  providers: [RegistroDaManifestacao],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './manifestacao-de-interesse.page.html',
  styleUrl: './manifestacao-de-interesse.page.css',
  host: { class: 'ptl-page' },
})
export class ManifestacaoDeInteressePage implements OnChanges {
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly avisoDoResultado = viewChild<ElementRef<HTMLElement>>('avisoDoResultado');
  protected readonly registro = inject(RegistroDaManifestacao);
  protected readonly textos = {
    garantia: MANIFESTAR_NAO_GARANTE_VAGA,
    perda: QUEM_NAO_MANIFESTA_PERDE,
    cursoNaoInformado: CURSO_NAO_INFORMADO,
  };

  readonly processoId = input.required<string>();

  ngOnChanges(): void {
    this.registro.descartar();
  }

  private readonly lida = lerManifestacao(this.processoId, () => this.titulo());
  protected readonly consulta = this.lida.consulta;
  /** Só o nome e o endereço público do processo: a falha desta leitura não impede a manifestação. */
  protected readonly processo = useApiResource<CertamePublicadoDto>(() =>
    certamePublicadoRequest(this.basePath, this.processoId()),
  );
  protected readonly recusaDaLeitura = this.lida.recusa;
  protected readonly leitura = this.lida.leitura;
  protected readonly confirmacaoPedida = computed(() => {
    const chamada = this.registro.chamada();
    if (!chamada) return null;
    const nome = nomeDaChamada(chamada.numeroDaChamada);
    return { nome, fim: instanteLegivelComSegundos(chamada.fim) };
  });
  protected readonly comprovanteRecebido = computed(() => {
    const resultado = this.registro.resultado();
    return resultado?.tipo === 'registrada' ? resultado.comprovante : null;
  });
  protected readonly registrada = computed(() => {
    const comprovante = this.comprovanteRecebido();
    if (!comprovante) return null;
    const quando = instanteLegivelComSegundos(comprovante.confirmadaEm);
    const nome = nomeDaChamada(comprovante.numeroDaChamada);
    return `Sua manifestação na ${nome} foi registrada em ${quando}.`;
  });
  protected readonly recusa = computed(() => {
    const resultado = this.registro.resultado();
    return resultado?.tipo === 'recusada' ? resultado.orientacao : null;
  });

  protected confirmar(): void {
    this.registro.confirmar(this.processoId(), () => this.consulta.reler());
  }

  /** Quem desistiu volta ao botão; quem enviou vai ao aviso do que aconteceu. */
  protected aoFecharDialogo(): void {
    if (this.registro.resultado()) this.avisoDoResultado()?.nativeElement.focus();
  }

  private titulo(): HTMLElement | null {
    return this.host.nativeElement.querySelector('h1');
  }
}
