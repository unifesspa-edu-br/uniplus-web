import { DOCUMENT } from '@angular/common';
import { LeituraDosPreliminaresAbertos } from './leitura-dos-preliminares-abertos';
import { ChangeDetectionStrategy, Component, computed, inject, model, output } from '@angular/core';
import { AlertComponent, ConfirmDialogComponent } from '@uniplus/shared-ui/components';
import { nomeDaData, nomeDaParte } from './campos-da-retificacao';
import { dataLegivelDaRetificacao } from './data-legivel-da-retificacao';
import { identidadeDoCiclo } from './ciclos-novos-da-retificacao';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { ResumoDasExigenciasAlteradasComponent } from './exigencias/resumo-das-exigencias-alteradas.component';
import { ResumoDasBancasAlteradasComponent } from './bancas/resumo-das-bancas-alteradas.component';
import { ResumoDoArquivoComponent } from './configuracao-preparada/resumo-do-arquivo.component';
import { AssinantesDasFasesComponent } from './configuracao-preparada/assinantes-das-fases.component';
import { NomesDoArquivo } from './configuracao-preparada/nomes-do-arquivo.service';
import { partesQueMudam } from './configuracao-preparada/partes-que-mudam';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { formularioRetirado } from './formulario-retirado';
import type { DiferencaDasBancas } from './bancas/diferencas-das-bancas';
import { ponteiroDaParte } from './datas-da-retificacao';
import { lugarDaParte } from './lugar-da-parte';
import { PreenchimentoDasVagasDaRetificacao } from './vagas/preenchimento-das-vagas-da-retificacao.service';

interface ParteAlterada {
  readonly nome: string;
  readonly ponteiro: string;
}

/** Onde ficam as datas de cada parte do arquivo. */
const LISTAS_COM_DATAS: Readonly<Record<string, string>> = {
  Fases: '/cronograma/fases',
  Etapas: '/etapas',
};

/** A API dá a qualquer formulário o nome do formulário de inscrição, e aos motivos, o do cronograma. */
const NOMES_PELO_PONTEIRO: Readonly<Record<string, string>> = {
  '/formularios': 'Formulários',
  '/motivosDeDecisao': 'Motivos de decisão',
};

@Component({
  selector: 'sel-confirmacao-da-retificacao',
  standalone: true,
  imports: [
    ConfirmDialogComponent,
    AlertComponent,
    ResumoDasExigenciasAlteradasComponent,
    ResumoDasBancasAlteradasComponent,
    ResumoDoArquivoComponent,
    AssinantesDasFasesComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    sel-resumo-do-arquivo {
      display: block;
      margin-block-start: var(--space-4);
    }
  `,
  template: `
    <ui-confirm-dialog
      [(visible)]="visivel"
      heading="Enviar retificação"
      [message]="mensagem()"
      [additionalDescriptionId]="idDosAvisos()"
      confirmLabel="Enviar retificação"
      (confirmed)="confirmado.emit()"
    >
      <p>
        <strong
          >A conferência não cobre o edital, o número do ato, os anexos nem o motivo: o envio
          confere esses dados.</strong
        >
      </p>
      <p>Partes alteradas:</p>
      <ul class="u-list">
        @for (parte of partesAlteradas(); track $index) {
          <li>
            @if (edicao.arquivoCompleto()) {
              {{ parte.nome }}
            } @else if (parte.lugar) {
              <button
                type="button"
                class="btn btn--tertiary btn--quebrar-linha"
                (click)="selecionarParte(parte.lugar)"
              >
                {{ parte.nome }}
              </button>
            } @else {
              {{ parte.nome }}: não se altera nesta tela. Para mudar, use “Substituir toda a
              configuração”, com um arquivo.
            }
            @for (alteracao of parte.datas; track $index) {
              <span>
                — {{ nomeDaParte(alteracao) }}, {{ nomeDaData(alteracao.campo) }}:
                {{ legivel(alteracao.antes) }} → {{ legivel(alteracao.depois) }}</span
              >
            }
          </li>
        }
        @for (alteracao of datasSemParte(); track $index) {
          <li>
            {{ nomeDaParte(alteracao) }}, {{ nomeDaData(alteracao.campo) }}:
            {{ legivel(alteracao.antes) }} → {{ legivel(alteracao.depois) }}
          </li>
        }
      </ul>
      @if (!preliminares.conferida()) {
        <p>A lista de resultados com recurso aberto não foi conferida.</p>
      }
      @if (publicacao.alteracoes().length === 0 && !edicao.arquivoCompleto()) {
        <p><strong>Nenhuma data muda nesta retificação</strong></p>
      }
      @if (publicacao.ciclos.disponiveis().length) {
        @if (publicacao.ciclos.marcados().length) {
          <p>Novos ciclos de recurso:</p>
          <ul class="u-list">
            @for (ciclo of publicacao.ciclos.marcados(); track identidadeDoCiclo(ciclo)) {
              <li class="quebra-palavra-longa">{{ ciclo.rotulo }}</li>
            }
          </ul>
        } @else {
          <p>Nenhum ciclo novo</p>
        }
      }
      @if (haFormularioRetirado()) {
        <p>
          A retirada de formulário preserva os envios já feitos, suas respostas, arquivos, aceites,
          comprovantes e versões anteriores.
        </p>
      }
      @if (edicao.arquivoCompleto()) {
        <sel-resumo-do-arquivo />
      } @else {
        <sel-resumo-das-exigencias-alteradas />
      }
      @if (analiseDaJanela(); as analise) {
        @if (avisosDaJanela().length) {
          <div id="avisos-da-retificacao">
            <ui-alert variant="warning" [dynamic]="false">
              <ul class="u-list">
                @for (aviso of avisosDaJanela(); track $index) {
                  <li class="quebra-palavra-longa">{{ aviso.mensagem }}</li>
                }
              </ul>
            </ui-alert>
          </div>
        }
        <sel-assinantes-das-fases [fases]="analise.assinantesDasFases" />
      }
      <sel-resumo-das-bancas-alteradas (selecionado)="selecionarBanca($event)" />
      @if (publicacao.arquivos.anexos(); as anexos) {
        @if (anexos.length === 0) {
          <p><strong>A versão nova ficará sem anexos</strong></p>
        } @else {
          <p>Anexos da nova versão:</p>
          <ul class="u-list">
            @for (anexo of anexos; track $index) {
              <li class="quebra-palavra-longa">{{ anexo.nome }}</li>
            }
          </ul>
        }
      } @else {
        <p>Os anexos da versão vigente serão mantidos.</p>
      }
    </ui-confirm-dialog>
  `,
})
export class ConfirmacaoDaRetificacaoComponent {
  protected readonly preliminares = inject(LeituraDosPreliminaresAbertos);
  readonly visivel = model(false);
  readonly confirmado = output<void>();
  readonly bancaSelecionada = output<DiferencaDasBancas>();
  protected selecionarBanca(diferenca: DiferencaDasBancas): void {
    this.visivel.set(false);
    this.bancaSelecionada.emit(diferenca);
  }
  private readonly documento = inject(DOCUMENT);
  /** Sem o lugar na tela, a janela fica aberta e o foco não se perde. */
  protected selecionarParte(lugar: string): void {
    const destino = this.documento.getElementById(lugar);
    if (!destino) return;
    this.visivel.set(false);
    setTimeout(() => this.focarParte(destino));
  }
  private focarParte(destino: HTMLElement | null): void {
    if (!destino) return;
    // O destino fora da ordem do Tab torna-se focável; botão e campo já o são e não saem dela.
    if (destino.tabIndex < 0) destino.tabIndex = -1;
    destino.focus();
    destino.scrollIntoView?.({ block: 'nearest' });
  }
  protected readonly publicacao = inject(PublicacaoDaRetificacao);
  /** A janela mostra a análise do envio, feita antes de abrir; a do arquivo é de outra instância. */
  protected readonly analiseDaJanela = computed(() =>
    this.publicacao.analiseAtual() ? this.publicacao.analise.resultado() : null,
  );
  protected readonly avisosDaJanela = computed(() => this.analiseDaJanela()?.avisos ?? []);
  protected readonly idDosAvisos = computed(() =>
    this.avisosDaJanela().length ? 'avisos-da-retificacao' : null,
  );
  protected readonly partesAlteradas = computed(() => {
    const partes = this.partesDaAnalise();
    return partes.map((parte) => ({
      nome: parte.nome,
      ponteiro: parte.ponteiro,
      lugar: lugarDaParte(parte.ponteiro, {
        temModalidades: this.preenchimento.conjunto().length > 0,
        identificadorPublicado: !!this.edicao
          .base()
          ?.documento.identificacao?.identificadorLegivel?.trim(),
      }),
      datas: this.publicacao.alteracoes().filter((data) => pertenceAParte(parte.ponteiro, data)),
    }));
  });
  protected readonly datasSemParte = computed(() => {
    const partes = this.partesDaAnalise();
    return this.publicacao
      .alteracoes()
      .filter((data) => !partes.some((parte) => pertenceAParte(parte.ponteiro, data)));
  });
  protected readonly edicao = inject(RetificacaoEmEdicao);
  private readonly preenchimento = inject(PreenchimentoDasVagasDaRetificacao);
  private readonly nomesDoArquivo = inject(NomesDoArquivo, { optional: true });
  private readonly partesDoArquivo = computed(() => {
    const base = this.edicao.base()?.documento;
    const arquivo = this.edicao.documentoParaMostrar();
    if (!base || !arquivo || !this.nomesDoArquivo) return [];
    return partesQueMudam(base, arquivo, this.nomesDoArquivo.dosCadastros()).map((nome) => ({
      nome,
      ponteiro: LISTAS_COM_DATAS[nome] ?? '',
    }));
  });
  private partesDaAnalise(): readonly ParteAlterada[] {
    if (!this.publicacao.analiseAtual()) return [];
    if (this.edicao.arquivoCompleto()) return this.partesDoArquivo();
    const partes = this.publicacao.analise.resultado()?.partesAlteradas ?? [];
    return partes.map(({ nome, ponteiro }) => ({
      nome: NOMES_PELO_PONTEIRO[ponteiro] ?? nome,
      ponteiro,
    }));
  }
  /** O processo da versão publicada abre a mensagem, que o leitor de tela lê junto com o título. */
  protected readonly mensagem = computed(() => {
    const { nome, identificadorLegivel } = this.edicao.base()?.documento.identificacao ?? {};
    const identificador = identificadorLegivel ? ` (identificador ${identificadorLegivel})` : '';
    const processo = nome ? `Processo: ${nome}${identificador}. ` : '';
    return `${processo}Confira as alterações antes de enviar.`;
  });
  protected haFormularioRetirado(): boolean {
    const base = this.edicao.base()?.documento;
    const editado = this.edicao.documento();
    return !!base && !!editado && formularioRetirado(base, editado);
  }
  protected readonly identidadeDoCiclo = identidadeDoCiclo;
  protected readonly nomeDaParte = nomeDaParte;
  protected readonly nomeDaData = nomeDaData;
  protected readonly legivel = dataLegivelDaRetificacao;
}

function pertenceAParte(
  ponteiro: string,
  data: import('./datas-da-retificacao').DataAlterada,
): boolean {
  const endereco = `${ponteiroDaParte(data)}/${data.campo}`;
  return !!ponteiro && (endereco === ponteiro || endereco.startsWith(`${ponteiro}/`));
}
