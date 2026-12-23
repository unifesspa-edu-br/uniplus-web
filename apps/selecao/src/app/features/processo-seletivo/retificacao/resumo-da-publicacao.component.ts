import { eCampoDeCiclo, indiceDoCiclo, problemaComCampoDeCiclo } from './recusa-de-ciclo-novo';
import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RecusaDoCampoComponent } from '@uniplus/shared-ui/components';
import { paginaDoErro } from '@uniplus/shared-core/http';
import type { FalhaDaPublicacao } from './falha-local-da-retificacao';
import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import { checklistDaResposta } from '../wizard/passos/revisao/problemas-da-publicacao';
import type { FaltaDoCampo } from './falta-do-campo';
import {
  ORIENTACAO_PARA_CORRIGIR_O_ARQUIVO,
  temRecusaDoArquivo,
} from './configuracao-preparada/recusa-do-arquivo';
import type { RecusaOrdenada } from '../wizard/shared/recusas/ordem-das-recusas';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import {
  CODIGO_FORMULARIO_OBRIGATORIO,
  type recusasDeFormularioObrigatorio,
} from './recusas-de-formulario-obrigatorio';

export const TITULO_DA_FALHA_DE_PUBLICACAO = 'Não foi possível publicar a retificação';

@Component({
  selector: 'sel-resumo-da-publicacao',
  standalone: true,
  imports: [FalhaDaApiComponent, RecusaDoCampoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (faltas().length) {
      <section tabindex="-1" id="resumo-das-faltas" aria-labelledby="titulo-das-faltas">
        <h2 class="form-section__title" id="titulo-das-faltas">
          Confira os campos antes de publicar
        </h2>
        <ul class="u-list">
          @for (falta of faltas(); track $index) {
            <li>
              <button
                type="button"
                class="btn btn--tertiary btn--quebrar-linha"
                (click)="focar(falta.campo)"
              >
                {{ nome(falta.campo) }}: {{ falta.mensagem }}
              </button>
            </li>
          }
        </ul>
      </section>
    }
    @if (problema(); as falha) {
      <section
        tabindex="-1"
        id="resumo-da-falha"
        aria-labelledby="titulo-da-falha"
        aria-describedby="descricao-da-falha"
      >
        <h2 class="form-section__title" id="titulo-da-falha">{{ titulo() }}</h2>
        @if (recusasDeFormulario().length && !recusasMistas()) {
          <ul class="u-list">
            @for (recusa of recusasDeFormulario(); track recusa.chave) {
              <li>
                <a [href]="'#retificacao-parte-' + recusa.chave"
                  >{{ recusa.nome }}: {{ recusa.mensagem }}</a
                >
                <ui-recusa-do-campo [recusas]="[recusa.recusa]" />
              </li>
            }
          </ul>
        }
        @if (recusasMistas()) {
          <ul class="u-list">
            @for (item of itensDasRecusas(); track $index) {
              <li>
                @if (item.fase; as fase) {
                  <a [href]="'#retificacao-parte-' + fase.chave"
                    >{{ fase.nome }}: {{ fase.mensagem }}</a
                  >
                  <ui-recusa-do-campo [recusas]="[fase.recusa]" />
                } @else if (item.recusa; as recusa) {
                  <ui-recusa-do-campo [recusas]="[recusa]" />
                } @else {
                  {{ item.mensagem }}
                }
              </li>
            }
          </ul>
        }
        <sel-falha-da-api
          id="descricao-da-falha"
          [problema]="falhaComOsTextosDasExigencias(falha)"
          [nomeDoCampo]="nome"
        >
          @if (corrigirOArquivo()) {
            <p>{{ orientacaoParaCorrigirOArquivo }}</p>
          }
          @if (publicacao.recusasDasExigencias().length) {
            <ul class="u-list">
              @for (item of publicacao.recusasDasExigencias(); track $index) {
                <li>
                  <button
                    type="button"
                    class="btn btn--tertiary btn--quebrar-linha"
                    (click)="focar(item.recusa.campo)"
                  >
                    {{ nome(item.recusa.campo) }}
                  </button>
                </li>
              }
            </ul>
          }
          @if (recusasDasBancasRetiradas().length) {
            <p>Há problemas em bancas ou itens retirados. Confira as bancas antes de publicar.</p>
            @for (recusa of recusasDasBancasRetiradas(); track recusa.ordem) {
              <div tabindex="-1" [attr.data-ordem-da-recusa]="recusa.ordem">
                <ui-recusa-do-campo [recusas]="[recusa]" />
              </div>
              @if (cabecalhoDaBanca(recusa); as cabecalho) {
                <a [href]="'#' + cabecalho.id" (click)="focarCabecalho($event, cabecalho)">
                  Conferir a banca
                </a>
              }
            }
            <a href="#retificacao-bancas-titulo">Conferir bancas e recurso</a>
          }
          @if (recusasDasEtapasRetiradas().length) {
            <p>Recusas de etapas retiradas do documento atual:</p>
            <ui-recusa-do-campo [recusas]="recusasDasEtapasRetiradas()" />
            <a href="#retificacao-datas-titulo">Conferir datas e etapas</a>
          }
          @for (campo of camposDosCiclos(); track $index) {
            <button
              type="button"
              class="btn btn--tertiary btn--quebrar-linha"
              (click)="focar(campo)"
            >
              Conferir {{ nome(campo) }}
            </button>
          }
          @if (checklist().length) {
            <ul class="u-list">
              @for (item of checklist(); track $index) {
                <li>
                  {{ item.descricaoHumana }} — {{ item.baseLegal }}
                  @if (item.motivo) {
                    — {{ item.motivo }}
                  }
                </li>
              }
            </ul>
          }
        </sel-falha-da-api>
      </section>
    }
  `,
})
export class ResumoDaPublicacaoComponent {
  readonly recusasDeFormulario = input<ReturnType<typeof recusasDeFormularioObrigatorio>>([]);
  readonly recusasDasBancasRetiradas = input<readonly RecusaOrdenada[]>([]);
  readonly recusasDasEtapasRetiradas = input<
    readonly import('@uniplus/shared-core/http').RecusaDoProblema[]
  >([]);
  readonly faltas = input<readonly FaltaDoCampo[]>([]);
  readonly problema = input<FalhaDaPublicacao | null>(null);
  readonly titulo = input(TITULO_DA_FALHA_DE_PUBLICACAO);
  /** A configuração veio inteira de um arquivo: as recusas dela saem como texto, sem ligação. */
  readonly arquivoEmUso = input(false);
  protected readonly orientacaoParaCorrigirOArquivo = ORIENTACAO_PARA_CORRIGIR_O_ARQUIVO;
  protected readonly corrigirOArquivo = computed(() => {
    const problema = this.problema();
    if (!problema || !this.arquivoEmUso()) return false;
    return temRecusaDoArquivo(problema) || this.checklist().length > 0;
  });
  protected readonly publicacao = inject(PublicacaoDaRetificacao);
  private readonly documento = inject(DOCUMENT);
  protected readonly recusasMistas = computed(() => {
    const erros = this.problema()?.errors ?? [];
    return (
      !this.arquivoEmUso() &&
      erros.some((erro) => erro.code === CODIGO_FORMULARIO_OBRIGATORIO) &&
      erros.some((erro) => erro.code !== CODIGO_FORMULARIO_OBRIGATORIO)
    );
  });
  protected readonly itensDasRecusas = computed(() => {
    const problema = this.problema();
    const erros = problema?.errors ?? [];
    if (!problema) return [];
    return erros.map((erro, ordem) => ({
      mensagem: erro.message,
      recusa: dadosDaRecusa(erro, problema),
      fase:
        erro.code === CODIGO_FORMULARIO_OBRIGATORIO
          ? this.recusasDeFormulario().find((item) => item.recusa.ordem === ordem)
          : undefined,
    }));
  });
  protected readonly checklist = computed(() => {
    const problema = this.problema();
    return problema && !('origem' in problema)
      ? checklistDaResposta(problema).obrigatoriedadesReprovadas
      : [];
  });
  protected readonly camposDosCiclos = computed(() => {
    const problema = this.problema();
    if (!problema) return [];
    return (problemaComCampoDeCiclo(problema).errors ?? []).flatMap(({ field }) =>
      field && eCampoDeCiclo(field) ? [field] : [],
    );
  });
  protected cabecalhoDaBanca(recusa: RecusaOrdenada): HTMLElement | null {
    const entrada = [...(this.publicacao.recusasDosItens?.() ?? new Map())].find(([, recusas]) =>
      recusas.some((item) => item.ordem === recusa.ordem),
    );
    if (!entrada) return null;
    const chave: unknown = JSON.parse(entrada[0]);
    if (!Array.isArray(chave) || typeof chave[0] !== 'string') return null;
    const elementos = this.documento.querySelectorAll<HTMLElement>('[data-chave-da-banca]');
    const elemento = [...elementos].find((item) => item.dataset['chaveDaBanca'] === chave[0]);
    return elemento?.closest('[role="group"]')?.querySelector<HTMLElement>('h6') ?? null;
  }

  protected focarCabecalho(evento: Event, cabecalho: HTMLElement): void {
    evento.preventDefault();
    cabecalho.tabIndex = -1;
    cabecalho.focus();
    cabecalho.scrollIntoView?.({ block: 'nearest' });
  }

  protected readonly nome = (campo: string): string =>
    this.publicacao.nomeDoCampo(campo) || 'Parte da configuração';
  protected falhaComOsTextosDasExigencias(falha: FalhaDaPublicacao): FalhaDaPublicacao {
    const erros = this.recusasMistas() ? [] : this.errosParaResumo(falha);
    return { ...falha, errors: erros };
  }
  private errosParaResumo(falha: FalhaDaPublicacao) {
    return (falha.errors ?? [])
      .filter(
        (erro) =>
          !this.recusasDeFormulario().some(
            (item) => item.recusa.ordem === falha.errors?.indexOf(erro),
          ),
      )
      .map((erro) => {
        const recusa = this.publicacao
          .recusasDasExigencias()
          .find((item) => item.recusa.ordem === falha.errors?.indexOf(erro));
        return recusa ? { ...erro, message: recusa.recusa.mensagem } : erro;
      });
  }

  protected focar(campo: string): void {
    const campoEncontrado = this.encontrarCampo(campo);
    const elemento =
      this.destinoDoFoco(campoEncontrado) ?? this.documento.getElementById('titulo-carga');
    elemento?.focus();
    elemento?.scrollIntoView?.({ block: 'nearest' });
  }

  private encontrarCampo(campo: string): HTMLElement | null {
    const idDoCiclo = indiceDoCiclo(campo) !== null ? this.publicacao.destinoDoCiclo(campo) : null;
    return (
      (idDoCiclo ? this.documento.getElementById(idDoCiclo) : null) ??
      this.elementoDoCampo(campo) ??
      this.resumoDoCiclo(campo)
    );
  }

  private elementoDoCampo(campo: string): HTMLElement | null {
    const dados = this.publicacao.dadosDoCampo(campo);
    return (
      (dados ? this.documento.getElementById(dados.id) : null) ??
      (dados?.idAlternativo ? this.documento.getElementById(dados.idAlternativo) : null)
    );
  }

  private resumoDoCiclo(campo: string): HTMLElement | null {
    return eCampoDeCiclo(campo) ? this.documento.getElementById('resumo-da-falha') : null;
  }

  private destinoDoFoco(elemento: HTMLElement | null): HTMLElement | null {
    if (!(elemento instanceof HTMLInputElement) || elemento.type !== 'file') return elemento;
    const envio = elemento.closest('ui-file-upload');
    return (
      envio?.querySelector<HTMLElement>('button:not(:disabled)') ??
      envio?.querySelector<HTMLElement>('[tabindex]') ??
      null
    );
  }
}

function dadosDaRecusa(
  erro: import('@uniplus/shared-core/http').ProblemValidationError,
  problema: FalhaDaPublicacao,
) {
  return { mensagem: erro.message, codigo: erro.code, pagina: paginaDoErro(problema, erro.code) };
}
