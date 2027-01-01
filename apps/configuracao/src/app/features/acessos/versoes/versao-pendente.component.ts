import { SituacaoDoAnexo } from '@uniplus/shared-data/autorizacao';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type { VersaoPendenteDto } from '@uniplus/shared-data/autorizacao';
import {
  AlertComponent,
  FileUploadComponent,
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
  TagComponent,
} from '@uniplus/shared-ui/components';
import { AVISO_DE_AUTORIA } from './autoria-da-versao';
import { ID_DO_TITULO_DA_VERSAO_PENDENTE } from './destaque-da-versao';
import type { AcoesDoPerfil } from './estado-do-perfil';
import { ResumoDaVersaoComponent } from './resumo-da-versao.component';

const DOCUMENTO_ENVIAVEL: readonly string[] = [
  SituacaoDoAnexo.AGUARDANDO_ENVIO,
  SituacaoDoAnexo.RECUSADO,
];

/** A versão pendente de um perfil, com o envio do documento que falta e o cancelamento. */
@Component({
  selector: 'cfg-versao-pendente',
  standalone: true,
  imports: [
    AlertComponent,
    FileUploadComponent,
    IndisponivelPeloMotivoDirective,
    ResumoDaVersaoComponent,
    SpinnerComponent,
    TagComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './versao-pendente.component.html',
})
export class VersaoPendenteComponent {
  readonly versao = input.required<VersaoPendenteDto>();
  readonly nomeVigente = input.required<string>();
  readonly descricaoVigente = input.required<string>();
  readonly acoes = input.required<AcoesDoPerfil>();
  /** A versão é a do link aberto, por exemplo o de um aviso por e-mail. */
  readonly doLink = input(false);
  readonly indisponivel = input.required<boolean>();
  readonly enviandoDocumento = input.required<boolean>();
  readonly erroDoDocumento = input.required<string | null>();
  readonly arquivoDoDocumento = input.required<File | null>();
  readonly cancelar = output<void>();
  readonly abrirDocumento = output<void>();
  readonly documentoEscolhido = output<File | null>();
  protected readonly idDoTitulo = ID_DO_TITULO_DA_VERSAO_PENDENTE;
  protected readonly avisoDeAutoria = AVISO_DE_AUTORIA;
  protected readonly tentando = signal(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly recusado = computed(
    () => this.versao().situacaoDoDocumento.codigo === SituacaoDoAnexo.RECUSADO,
  );
  protected readonly faltaDocumento = computed(() =>
    DOCUMENTO_ENVIAVEL.includes(this.versao().situacaoDoDocumento.codigo),
  );
  protected readonly tentativaOferecida = computed(
    () =>
      this.arquivoDoDocumento() !== null && (this.erroDoDocumento() !== null || this.tentando()),
  );
  protected readonly motivoDaTentativa = computed<string | null>(() => {
    if (this.enviandoDocumento()) return 'cfg-documento-enviando';
    return this.indisponivel() ? 'cfg-documento-tela-ocupada' : null;
  });

  constructor() {
    effect(() => {
      if (this.arquivoDoDocumento() !== null) return;
      if (this.host.nativeElement.contains(document.activeElement) && this.tentando()) {
        this.host.nativeElement.querySelector<HTMLElement>(`#${this.idDoTitulo}`)?.focus();
      }
      this.tentando.set(false);
    });
  }

  protected tentarDeNovo(): void {
    if (this.enviandoDocumento() || this.indisponivel()) return;
    this.tentando.set(true);
    this.documentoEscolhido.emit(this.arquivoDoDocumento());
  }
}
