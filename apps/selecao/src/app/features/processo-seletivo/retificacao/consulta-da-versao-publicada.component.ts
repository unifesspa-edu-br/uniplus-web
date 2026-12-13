import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  carregarEsquemasDoDocumento,
  type EsquemasDoDocumento,
} from '@uniplus/shared-data/selecao';
import { VisualizacaoDoDocumentoComponent } from '../rascunho-importado/documento/visualizacao-do-documento.component';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { listarDatas } from './datas-da-retificacao';
import { nomeDaParte } from './campos-da-retificacao';
import { dataLegivelDaRetificacao } from './data-legivel-da-retificacao';

@Component({
  selector: 'sel-consulta-da-versao-publicada',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [VisualizacaoDoDocumentoComponent],
  template: `
    <h2>Versão publicada</h2>
    @if (esquemas(); as contrato) {
      @if (edicao.documento(); as documento) {
        <sel-visualizacao-do-documento [documento]="documento" [esquemas]="contrato" />
      }
    } @else if (falha()) {
      <p role="alert">Não foi possível carregar os detalhes da versão publicada.</p>
      <button type="button" class="btn btn--secondary" (click)="carregar()">Tentar de novo</button>
    } @else {
      <p role="status">Carregando os detalhes da versão publicada…</p>
    }
    <h3>Cronograma</h3>
    @if (partes().length) {
      <ul class="u-list">
        @for (parte of partes(); track parte.parte + parte.chave) {
          <li>
            {{ nomeDaParte(parte) }}: início {{ legivel(parte.inicio) }}, fim
            {{ legivel(parte.fim) }}
          </li>
        }
      </ul>
    } @else {
      <p>Não há datas no cronograma.</p>
    }
    <h3>Formulários</h3>
    @if (formularios().length) {
      <ul class="u-list">
        @for (formulario of formularios(); track formulario.codigo) {
          <li>{{ formulario.titulo }}</li>
        }
      </ul>
    } @else {
      <p>Não há formulários.</p>
    }
  `,
})
export class ConsultaDaVersaoPublicadaComponent {
  protected readonly edicao = inject(RetificacaoEmEdicao);
  protected readonly esquemas = signal<EsquemasDoDocumento | null>(null);
  protected readonly falha = signal(false);

  constructor() {
    void this.carregar();
  }

  protected async carregar(): Promise<void> {
    this.falha.set(false);
    try {
      this.esquemas.set(await carregarEsquemasDoDocumento());
    } catch {
      this.falha.set(true);
    }
  }
  protected readonly partes = computed(() => {
    const documento = this.edicao.documento();
    return documento ? listarDatas(documento) : [];
  });
  protected readonly formularios = computed(() => this.edicao.documento()?.formularios ?? []);
  protected readonly nomeDaParte = nomeDaParte;
  protected readonly legivel = dataLegivelDaRetificacao;
}
