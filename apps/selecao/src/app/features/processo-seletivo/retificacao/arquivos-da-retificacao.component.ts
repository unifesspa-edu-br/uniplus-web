import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import {
  FileUploadComponent,
  RecusaDoCampoComponent,
  FalhaDeLeituraComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import {
  EXTENSOES_DO_ANEXO,
  LIMITE_DE_ANEXOS,
  TAMANHO_MAXIMO_DO_ANEXO_MB,
} from '../wizard/shared/anexos-do-edital/anexos-do-edital';
import { ArquivosDaRetificacao, FALTA_DO_PDF } from './arquivos-da-retificacao';
import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';

@Component({
  selector: 'sel-arquivos-da-retificacao',
  standalone: true,
  imports: [
    FileUploadComponent,
    RecusaDoCampoComponent,
    FalhaDeLeituraComponent,
    FalhaDaApiComponent,
  ],
  templateUrl: './arquivos-da-retificacao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArquivosDaRetificacaoComponent {
  readonly processoSeletivoId = input.required<string>();
  readonly recusas = input<readonly RecusaDoProblema[]>([]);
  readonly mostrarFaltas = input(false);
  protected readonly arquivos = inject(ArquivosDaRetificacao);
  protected readonly extensoes = EXTENSOES_DO_ANEXO;
  protected readonly limite = LIMITE_DE_ANEXOS;
  protected readonly tamanho = TAMANHO_MAXIMO_DO_ANEXO_MB;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly acompanhamento = acompanharLeitura({
    falha: computed(() =>
      this.arquivos.leitura() === 'falha'
        ? 'Não foi possível ler os anexos da versão vigente. Você pode mantê-los ou tentar novamente.'
        : null,
    ),
    pendente: computed(() => this.arquivos.leitura() === 'lendo'),
    recarregar: () => void this.arquivos.lerAnexosDaVersaoVigente(this.processoSeletivoId()),
    destino: () => this.host.nativeElement.querySelector('h2'),
  });

  constructor() {
    effect(() => {
      const recusas = this.recusas();
      untracked(() => this.arquivos.guardarRecusas(recusas));
    });
    effect(() => {
      const id = this.processoSeletivoId();
      untracked(() => void this.arquivos.lerAnexosDaVersaoVigente(id));
    });
  }

  protected recusasDe(campo: string): readonly RecusaDoProblema[] {
    return this.recusas().filter((recusa) => recusa.campo === campo);
  }

  protected faltasDe(campo: string): readonly Pick<RecusaDoProblema, 'campo' | 'mensagem'>[] {
    return this.arquivos
      .faltas()
      .filter(
        (falta) =>
          falta.campo === campo && (this.mostrarFaltas() || falta.mensagem !== FALTA_DO_PDF),
      );
  }

  protected invalido(campo: string): boolean {
    return this.recusasDe(campo).length > 0 || this.faltasDe(campo).length > 0;
  }

  protected valor(evento: Event): string {
    return (evento.target as HTMLInputElement).value;
  }
}
