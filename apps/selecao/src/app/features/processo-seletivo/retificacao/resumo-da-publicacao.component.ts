import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { ProblemDetails, RecusaDoProblema } from '@uniplus/shared-core/http';
import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import { checklistDaResposta } from '../wizard/passos/revisao/problemas-da-publicacao';
import { listarDatas, identificadorDaData, ponteiroDaParte } from './datas-da-retificacao';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';

@Component({
  selector: 'sel-resumo-da-publicacao',
  standalone: true,
  imports: [FalhaDaApiComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (faltas().length) {
      <section tabindex="-1" id="resumo-das-faltas" aria-labelledby="titulo-das-faltas">
        <h2 id="titulo-das-faltas">Confira os campos antes de publicar</h2>
        <ul>
          @for (falta of faltas(); track $index) {
            <li>
              <button type="button" class="btn btn--tertiary" (click)="focar(falta.campo)">
                {{ nome(falta.campo) }}: {{ falta.mensagem }}
              </button>
            </li>
          }
        </ul>
      </section>
    }
    @if (problema(); as falha) {
      <section tabindex="-1" id="resumo-da-falha" aria-labelledby="titulo-da-falha">
        <h2 id="titulo-da-falha">{{ titulo() }}</h2>
        <sel-falha-da-api [problema]="falha" [nomeDoCampo]="publicacao.nomeDoCampo">
          @if (cicloNaoDeclarado()) {
            <p>Esta tela ainda não declara ciclos novos.</p>
          }
          @if (checklist().length) {
            <ul>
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
  readonly faltas = input<readonly Pick<RecusaDoProblema, 'campo' | 'mensagem'>[]>([]);
  readonly problema = input<ProblemDetails | null>(null);
  readonly titulo = input('Não foi possível publicar a retificação');
  protected readonly publicacao = inject(PublicacaoDaRetificacao);
  private readonly documento = inject(DOCUMENT);
  protected readonly checklist = computed(() => {
    const problema = this.problema();
    return problema ? checklistDaResposta(problema).obrigatoriedadesReprovadas : [];
  });
  protected readonly cicloNaoDeclarado = computed(() => {
    const problema = this.problema();
    const codigo = 'uniplus.selecao.retificacao.ciclo_novo_nao_declarado';
    return (
      problema?.code === codigo || (problema?.errors ?? []).some((erro) => erro.code === codigo)
    );
  });
  protected nome(campo: string): string {
    return this.publicacao.nomeDoCampo(campo) ?? campo;
  }
  protected focar(campo: string): void {
    const documento = this.publicacao.edicao.documento();
    const parte =
      documento &&
      listarDatas(documento).find((item) => campo.startsWith(ponteiroDaParte(item) + '/'));
    const data = campo.endsWith('/inicio') ? 'inicio' : 'fim';
    const anexo = /^anexos\[(\d+)\]/.exec(campo);
    const id = parte ? identificadorDaData(parte, data) : this.idDoCampo(campo, anexo?.[1]);
    const elemento =
      this.documento.getElementById(id) ??
      this.documento.querySelector<HTMLElement>('[name="retificacao-anexos"]');
    elemento?.focus();
    elemento?.scrollIntoView?.({ block: 'nearest' });
  }
  private idDoCampo(campo: string, indice: string | undefined): string {
    if (campo === 'documentoEditalId') return 'retificacao-edital';
    if (indice !== undefined) return this.idDoAnexo(Number(indice), campo);
    return `retificacao-${campo.replace('ato.', '')}`;
  }
  private idDoAnexo(indice: number, campo: string): string {
    const herdados = this.publicacao.arquivos.herdados().length;
    if (indice < herdados) return `retificacao-herdado-${indice}`;
    const arquivo = this.publicacao.arquivos.novos.arquivos()[indice - herdados];
    return campo.endsWith('.nome') && arquivo ? `pub-anexo-nome-${arquivo.id}` : 'pub-anexos';
  }
}
