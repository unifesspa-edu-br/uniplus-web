import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  linkedSignal,
  viewChild,
} from '@angular/core';
import type { DecisaoContestadaDto } from '@uniplus/shared-data/selecao';
import { RouterLink } from '@angular/router';
import { FormularioDoCandidatoComponent } from '@uniplus/shared-inscricao/formulario';
import { AlertComponent, IndisponivelPeloMotivoDirective } from '@uniplus/shared-ui/components';
import { conteudoIgualSemOrdemDeChaves } from '@uniplus/shared-utils';
import { DecisoesDoRecursoComponent } from './decisoes-do-recurso.component';
import { EnvioDoRecurso } from './envio-do-recurso';
import { LeituraDoRecurso } from './leitura-do-recurso';
import { textoDoEnvioRecebido } from './textos-do-envio-do-recurso';
import { caminhoDaVersao } from './caminhos-do-recurso';

@Component({
  selector: 'ptl-formulario-do-recurso',
  imports: [
    AlertComponent,
    DecisoesDoRecursoComponent,
    FormularioDoCandidatoComponent,
    IndisponivelPeloMotivoDirective,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './formulario-do-recurso.component.html',
  styleUrl: './formulario-do-recurso.component.css',
})
export class FormularioDoRecursoComponent {
  private readonly injector = inject(Injector);
  protected readonly leitura = inject(LeituraDoRecurso);
  protected readonly envio = inject(EnvioDoRecurso);
  private readonly formulario = viewChild(FormularioDoCandidatoComponent);
  private readonly resumo = viewChild<ElementRef<HTMLElement>>('resumo');
  protected readonly marcadas = linkedSignal<readonly DecisaoContestadaDto[]>(
    () => this.leitura.partida()?.decisoesMarcadas ?? [],
  );
  readonly temConteudoNaoEnviado = computed(() => {
    const partida = this.leitura.partida();
    const formulario = this.formulario();
    if (!partida || !formulario || this.envio.recibo()) return false;
    const atual = formulario.simulacao();
    return !conteudoIgualSemOrdemDeChaves(
      [atual.respostas ?? {}, atual.grupos ?? {}, formulario.termosAceitos(), this.marcadas()],
      [
        partida.inicial.respostas ?? {},
        partida.inicial.grupos ?? {},
        partida.termosAceitos,
        partida.decisoesMarcadas,
      ],
    );
  });
  protected readonly textoDoEnvioRecebido = textoDoEnvioRecebido;
  protected readonly caminhoDoComprovante = computed(() => {
    const identificacao = this.leitura.identificacao();
    const recibo = this.envio.recibo();
    return identificacao && recibo ? caminhoDaVersao(identificacao, recibo.versao) : null;
  });
  protected readonly bloqueado = computed(
    () => this.envio.enviando() || this.envio.edicaoBloqueada(),
  );

  constructor() {
    effect(() => {
      if (!this.envio.recusas()) return;
      afterNextRender(() => this.resumo()?.nativeElement.focus(), { injector: this.injector });
    });
  }

  protected marcar(decisoes: readonly DecisaoContestadaDto[]): void {
    this.marcadas.set(decisoes);
  }

  protected enviar(): void {
    const formulario = this.formulario();
    if (!formulario || this.bloqueado() || this.envio.conflito()) return;
    if (formulario.conferencia.concluirTodas() > 0)
      return formulario.conferencia.irAPrimeiraPendencia();
    void this.envio.enviar({
      simulacao: formulario.simulacao(),
      termosAceitos: formulario.termosAceitos(),
      decisoesMarcadas: this.marcadas(),
    });
  }
}
