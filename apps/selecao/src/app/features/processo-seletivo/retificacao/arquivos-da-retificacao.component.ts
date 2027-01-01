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
import { ReactiveFormsModule } from '@angular/forms';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import {
  FileUploadComponent,
  RecusaDoCampoComponent,
  FalhaDeLeituraComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import {
  LIMITE_DE_ANEXOS_DO_EDITAL,
  TAMANHO_MAXIMO_DO_ANEXO_MB,
} from '@uniplus/shared-data/envio-de-documentos';

import {
  identificadorDoAnexo,
  identificadorDoCampo,
  nomeDoCampoDaRetificacao,
} from './campos-da-retificacao';
import { ArquivosDaRetificacao } from './arquivos-da-retificacao';
import { AnexosDaPublicacaoComponent } from '../publicacoes/anexos-da-publicacao.component';
import { faltasDoCampo, type FaltaDoCampo } from './falta-do-campo';
import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';

@Component({
  selector: 'sel-arquivos-da-retificacao',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FileUploadComponent,
    AnexosDaPublicacaoComponent,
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
  readonly nomeDoCampo = input<(campo: string) => string>(() => 'Parte da configuração');
  protected readonly identificador = identificadorDoCampo;
  protected readonly nomeDoCampoDaRetificacao = nomeDoCampoDaRetificacao;
  protected readonly identificadorDoAnexo = identificadorDoAnexo;
  protected readonly arquivos = inject(ArquivosDaRetificacao);
  protected readonly limite = LIMITE_DE_ANEXOS_DO_EDITAL;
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
    registro: this.processoSeletivoId,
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

  protected faltasDe(campo: string): readonly FaltaDoCampo[] {
    return faltasDoCampo(this.arquivos.faltas(), campo, this.mostrarFaltas());
  }

  protected faltasDeConfirmacao(): readonly FaltaDoCampo[] {
    return this.arquivos
      .faltas()
      .filter(
        (falta) =>
          /^anexos\[\d+\]\.documentoId$/.test(falta.campo) &&
          (this.mostrarFaltas() || falta.mostraAntesDoEnvio),
      );
  }

  protected invalido(campo: string): boolean {
    return this.recusasDe(campo).length > 0 || this.faltasDe(campo).length > 0;
  }
}
