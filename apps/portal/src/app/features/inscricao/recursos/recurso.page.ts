import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  type OnInit,
  computed,
  effect,
  inject,
  input,
  untracked,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { IdentificacaoDoRecurso } from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  DadoDirective,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  ListaDeDadosComponent,
  PageHeaderComponent,
  RegiaoDeAvisoComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { ConfirmacaoDeSaidaComponent } from '../formulario/confirmacao-de-saida.component';
import { caminhoDaVersao, caminhoDosRecursos } from './caminhos-do-recurso';
import { EnvioDoRecurso } from './envio-do-recurso';
import { FormularioDoRecursoComponent } from './formulario-do-recurso.component';
import { separarFalhas } from './leitura-da-pagina';
import { LeituraDoRecurso } from './leitura-do-recurso';
import { RecursoEnviadoComponent } from './recurso-enviado.component';
import type { RecursoRecebido } from './recurso-recebido';
import { type ModoDoRecurso, dataDoEnvioPorExtenso } from './situacao-do-recurso';

const TITULOS: Readonly<Record<ModoDoRecurso, string>> = {
  apresentar: 'Apresentar recurso',
  alterar: 'Alterar recurso',
  soLeitura: 'Recurso',
};

/**
 * O recurso da pessoa contra um resultado: o formulário, quando ela pode apresentar ou alterar, ou só a
 * consulta do que foi enviado. Com o envio recebido, abre o comprovante.
 */
@Component({
  selector: 'ptl-recurso-page',
  imports: [
    AlertComponent,
    ConfirmacaoDeSaidaComponent,
    DadoDirective,
    FalhaDeLeituraComponent,
    FormularioDoRecursoComponent,
    IndicadorDaLeituraDirective,
    ListaDeDadosComponent,
    PageHeaderComponent,
    RecursoEnviadoComponent,
    RegiaoDeAvisoComponent,
    RouterLink,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [LeituraDoRecurso, EnvioDoRecurso],
  templateUrl: './recurso.page.html',
  styleUrl: './recursos.css',
})
export class RecursoPage implements OnInit {
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly leitura = inject(LeituraDoRecurso);
  protected readonly envio = inject(EnvioDoRecurso);
  private readonly formulario = viewChild(FormularioDoRecursoComponent);
  private readonly confirmacaoDeSaida = viewChild(ConfirmacaoDeSaidaComponent);

  readonly processoId = input.required<string>();
  readonly prazoId = input.required<string>();

  private readonly identificacao = computed<IdentificacaoDoRecurso>(() => ({
    processoSeletivoId: this.processoId(),
    prazoDeRecursoId: this.prazoId(),
  }));
  protected readonly titulo = computed(() => TITULOS[this.leitura.modo()]);
  protected readonly caminhoDosRecursos = computed(() => caminhoDosRecursos(this.processoId()));
  private readonly falhas = separarFalhas(this.leitura.falha);
  protected readonly recusa = this.falhas.recusa;
  protected readonly acompanhamento = acompanharLeitura({
    falha: this.falhas.passageira,
    recusada: computed(() => this.recusa() !== null),
    pendente: computed(() => this.leitura.estado() === 'carregando'),
    recarregar: () => this.leitura.tentarDeNovo(),
    destino: () => this.host.nativeElement.querySelector('h1'),
  });
  /** A última versão enviada, com o endereço do comprovante dela. */
  protected readonly versaoGravada = computed(() => {
    const versao = this.leitura.versaoGravada();
    return (
      versao && {
        numero: versao.numero,
        enviadaEm: dataDoEnvioPorExtenso(versao.enviadaEm),
        caminho: caminhoDaVersao(this.identificacao(), versao.numero),
      }
    );
  });
  protected readonly rotuloDaVersao = computed(() =>
    this.envio.versaoPorConferir() ? 'Última versão conferida' : 'Última versão enviada',
  );
  protected readonly temConteudoNaoEnviado = computed(
    () => this.formulario()?.temConteudoNaoEnviado() ?? false,
  );

  constructor() {
    effect(() => {
      const recursoRecebido = this.envio.recebido();
      if (recursoRecebido === null) return;
      const { versao } = recursoRecebido.recibo;
      const info: RecursoRecebido = { recursoRecebido };
      untracked(
        () =>
          void this.router.navigate([...caminhoDaVersao(this.identificacao(), versao)], { info }),
      );
    });
  }

  ngOnInit(): void {
    this.leitura.carregar(this.identificacao());
  }

  /** A rota pergunta antes de sair; sem nada a perder, sai direto. */
  confirmarSaida(): boolean | Promise<boolean> {
    if (!this.temConteudoNaoEnviado()) return true;
    return this.confirmacaoDeSaida()?.confirmar() ?? true;
  }
}
