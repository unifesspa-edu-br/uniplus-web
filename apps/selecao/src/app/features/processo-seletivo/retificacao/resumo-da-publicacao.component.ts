import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import { checklistDaResposta } from '../wizard/passos/revisao/problemas-da-publicacao';
import { dadosDoCampo } from './campos-da-retificacao';
import type { FaltaDoCampo } from './falta-do-campo';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';

@Component({
  selector: 'sel-resumo-da-publicacao',
  standalone: true,
  imports: [FalhaDaApiComponent],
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
      <section tabindex="-1" id="resumo-da-falha" aria-labelledby="titulo-da-falha">
        <h2 class="form-section__title" id="titulo-da-falha">{{ titulo() }}</h2>
        <sel-falha-da-api [problema]="falha" [nomeDoCampo]="publicacao.nomeDoCampo">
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
                  {{ item.regraCodigo }}: {{ item.descricaoHumana }} — {{ item.baseLegal }}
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
  readonly faltas = input<readonly FaltaDoCampo[]>([]);
  readonly problema = input<ProblemDetails | null>(null);
  readonly titulo = input('Não foi possível publicar a retificação');
  protected readonly publicacao = inject(PublicacaoDaRetificacao);
  private readonly documento = inject(DOCUMENT);
  protected readonly checklist = computed(() => {
    const problema = this.problema();
    return problema ? checklistDaResposta(problema).obrigatoriedadesReprovadas : [];
  });
  protected readonly camposDosCiclos = computed(() => {
    const problema = this.problema();
    if (!problema) return [];
    const codigo = 'uniplus.selecao.retificacao.ciclo_novo_nao_declarado';
    const campos = (problema.errors ?? [])
      .filter((erro) => erro.code === codigo || /^ciclosNovos(?:\[\d+\])?$/.test(erro.field ?? ''))
      .map((erro) => erro.field || 'ciclosNovos');
    if (problema.code === codigo && !campos.includes('ciclosNovos')) campos.push('ciclosNovos');
    return campos;
  });
  protected nome(campo: string): string {
    return this.publicacao.nomeDoCampo(campo) ?? campo;
  }
  protected focar(campo: string): void {
    const campoEncontrado = this.encontrarCampo(campo);
    const elemento = this.destinoDoFoco(campoEncontrado);
    elemento?.focus();
    elemento?.scrollIntoView?.({ block: 'nearest' });
  }

  private encontrarCampo(campo: string): HTMLElement | null {
    const idDoCiclo = campo.startsWith('ciclosNovos[')
      ? this.publicacao.destinoDoCiclo(campo)
      : null;
    const dados = dadosDoCampo(campo, this.publicacao.edicao.documento(), this.publicacao.arquivos);
    return (
      (idDoCiclo ? this.documento.getElementById(idDoCiclo) : null) ??
      (dados ? this.documento.getElementById(dados.id) : null) ??
      (dados?.idAlternativo ? this.documento.getElementById(dados.idAlternativo) : null) ??
      (campo.startsWith('ciclosNovos') ? this.documento.getElementById('resumo-da-falha') : null)
    );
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
