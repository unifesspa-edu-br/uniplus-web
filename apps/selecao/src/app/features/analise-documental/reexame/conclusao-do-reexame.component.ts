import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { SituacaoDoReexameCodigo, type ReexameAbertoDto } from '@uniplus/shared-data/selecao';
import {
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';

import type { DocumentoADecidir } from '../../comum-das-bancas/documento-a-decidir';
import {
  juntarErrosDosDocumentos,
  type ErrosDosDocumentos,
} from '../../comum-das-bancas/erros-dos-documentos';
import { focarOPrimeiroErro } from '../../comum-das-bancas/foco-no-primeiro-erro';
import { documentosADecidir } from '../../comum-das-bancas/situacao-dos-documentos';
import { ContextoDoDocumentoComponent } from './contexto-do-documento.component';
import type { DocumentoDoReexame } from './documento-do-reexame';
import { DocumentosPorSituacaoComponent } from '../../comum-das-bancas/documentos-por-situacao.component';
import { conclusaoDaConsultaDoReexame } from './conclusao-da-consulta-do-reexame';
import { EstadoDoReexame } from './estado-do-reexame';
import { EnvioDoReexame, type ReexameAEnviar } from './envio-do-reexame';
import { impedimentosDoReexame } from './impedimentos-do-reexame';
import type { ResultadoDoEnvio } from '../../comum-das-bancas/envio-conferido';
import { LeituraDoReexame, type ReexameAAbrir } from './leitura-do-reexame';
import { recusaDoReexame } from './recusas-do-reexame';

let semente = 0;
const CONFIRA_O_REGISTRADO = 'Confira o que foi registrado.';

/** A decisão sobre os documentos pendentes, enviada de uma vez. */
@Component({
  selector: 'sel-conclusao-do-reexame',
  standalone: true,
  imports: [
    IndisponivelPeloMotivoDirective,
    SpinnerComponent,
    RecusaNoDialogoComponent,
    DocumentosPorSituacaoComponent,
    ContextoDoDocumentoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './conclusao-do-reexame.component.html',
})
export class ConclusaoDoReexameComponent {
  readonly reexame = input.required<ReexameAbertoDto>();
  readonly emTela = input.required<ReexameAAbrir>();
  readonly carregando = input.required<boolean>();
  private readonly leitura = inject(LeituraDoReexame);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly estado = inject(EstadoDoReexame);
  private readonly envioDoReexame = inject(EnvioDoReexame);
  protected readonly envio = this.envioDoReexame.envio;
  private readonly conferido = signal(false);
  protected readonly id = `sel-reexame-${++semente}`;
  private readonly recusa = computed(() => {
    const recusa = this.envio.recusa();
    // A distribuição vale para a tela no momento da resposta; editar depois não muda o resumo.
    return untracked(() =>
      recusaDoReexame(recusa, this.envio.enviado()?.pedido.itens ?? null, this.estado.decisoes, [
        ...this.estado.pendentes(),
        ...this.estado.emLeitura(),
      ]),
    );
  });
  protected readonly resumo = computed(() => ({ campos: {}, ...this.recusa() }));
  protected readonly erros = computed<ErrosDosDocumentos>(() =>
    juntarErrosDosDocumentos(
      this.conferido() ? this.estado.decisoes.erros() : {},
      this.recusa().erros,
    ),
  );
  protected readonly aDecidir = computed(() =>
    documentosADecidir(this.estado.pendentes(), this.estado.decisoes.valores()),
  );
  protected readonly impedimentos = computed(() =>
    impedimentosDoReexame(this.reexame(), this.estado.pendentes()),
  );
  /** Enquanto o envio não se resolve, o digitado não muda: a repetição manda o mesmo pedido. */
  protected readonly travado = computed(() => this.envio.emAndamento());
  protected readonly idDoMotivo = computed(() => {
    if (this.envio.situacao() === 'enviando') return `${this.id}-enviando`;
    if (this.travado()) return `${this.id}-sem-resultado`;
    if (this.carregando()) return `${this.id}-carregando`;
    return this.impedimentos().length ? `${this.id}-impedimentos` : null;
  });
  protected readonly complementoDaRecusa = computed(() =>
    this.outraPessoaConcluiu() ? CONFIRA_O_REGISTRADO : '',
  );

  constructor() {
    effect(() => {
      const travado = this.travado();
      // Campo criado depois nasce habilitado.
      this.estado.pendentes();
      untracked(() => this.travar(travado));
    });
    this.acompanharRegistro();
  }

  protected async concluir(): Promise<void> {
    if (this.idDoMotivo() !== null) return;
    const comando = this.preenchido();
    if (!comando) {
      focarOPrimeiroErro(this.id, this.injector);
      return;
    }
    const resultado = await this.enviar(comando);
    if (resultado === 'aceito' || resultado === 'registrado') this.conferido.set(false);
    if (resultado === 'recusado' && !this.destroyRef.destroyed)
      focarOPrimeiroErro(this.id, this.injector);
  }

  protected contextoDe(documento: DocumentoADecidir): DocumentoDoReexame {
    const pendente = this.estado.pendentes().find(({ itemId }) => itemId === documento.itemId);
    if (!pendente) throw new Error(`Documento ${documento.itemId} não está pendente.`);
    return pendente;
  }

  private enviar(comando: ReexameAEnviar): Promise<ResultadoDoEnvio | null> {
    this.estado.guardarEnvio();
    const reconhecer = (reexame: ReexameAbertoDto) =>
      conclusaoDaConsultaDoReexame(comando.pedido, reexame);
    return this.envio.enviar(comando, () => this.leitura.consultarSituacao(comando, reconhecer));
  }

  private acompanharRegistro(): void {
    effect(() => {
      if (this.envio.situacao() === 'registrado') untracked(() => this.conferido.set(false));
    });
  }

  private preenchido(): ReexameAEnviar | null {
    this.conferido.set(true);
    const comErros = Object.keys(this.estado.decisoes.erros()).length > 0;
    return comErros ? null : { ...this.emTela(), pedido: this.estado.pedido() };
  }

  private outraPessoaConcluiu(): boolean {
    if (!this.envio.recusa()) return false;
    const codigo = this.envio.recusa()?.problema?.code ?? '';
    if (codigo.endsWith('reexame_ja_concluido')) return true;
    return this.leitura.reexame()?.situacao.codigo === SituacaoDoReexameCodigo.CONCLUIDO;
  }

  private travar(travado: boolean): void {
    const campos = this.estado.decisoes.campos;
    if (travado) campos.disable();
    else campos.enable();
  }
}
