import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
  type WritableSignal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import {
  isApiOk,
  type ApiOk,
  type ApiResult,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import {
  NotasDoEnemApi,
  type RetornoDoInep,
  type ImportacaoDeNotasDto,
  type EscopoDaEdicaoDoEnem,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  FileUploadComponent,
  type RecusaDoCampo,
} from '@uniplus/shared-ui/components';

import { AlertaDeRecusaComponent } from './alerta-de-recusa.component';
import { EscolhaDaParteComponent } from './escolha-da-parte.component';
import { InscricoesAindaSemLinhaComponent } from './inscricoes-ainda-sem-linha.component';
import { HistoricoDeImportacoesComponent } from './historico-de-importacoes.component';
import { OrientacoesDoEnemComponent } from './orientacoes-do-enem.component';
import { SeletorDeEdicaoComponent } from './seletor-de-edicao.component';
import { acompanharLeiautes, leiauteDaChave } from './leiautes';
import { NotasDoEnemDoProcesso, mesmoEscopo } from './notas-do-enem-do-processo.service';
import {
  conferirPedido,
  parteEscolhida,
  type EscolhasDoPedido,
  type FaltaNoPedido,
} from './pedido-da-importacao';
import {
  explicarRecusa,
  falhaIncerta,
  pedeRelerEnvios,
  type RecusaExplicada,
} from './recusas-do-enem';
import { CAMPOS_DA_PARTE, recusasPorCampo } from './recusas-por-campo';
import { fraseDosCpfsAtualizados } from './resultado-do-lote';
import { SeletorDeLeiauteComponent } from './seletor-de-leiaute.component';
import { bloqueioComMotivo } from '../wizard/shared/bloqueio-com-motivo';
import { MotivoDaIndisponibilidadeComponent } from '../wizard/shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';
import {
  MOTIVO_DA_IMPORTACAO_SEM_EDICAO,
  MOTIVO_DA_IMPORTACAO_SEM_ENVIO_GERADO,
  MOTIVO_DA_IMPORTACAO_COM_ENVIOS_CARREGANDO,
  MOTIVO_DA_IMPORTACAO_COM_FALHA_NOS_ENVIOS,
} from './motivo-da-importacao-das-notas';

const MENSAGEM_DA_FALTA: Readonly<Record<FaltaNoPedido, string>> = {
  parte: 'Escolha a parte do envio a que o arquivo responde.',
  leiaute: 'Escolha o leiaute do arquivo de retorno.',
  arquivo: 'Escolha o arquivo de retorno do INEP.',
};

/**
 * Importa o arquivo de retorno do INEP, que responde a uma parte do último envio da edição. O
 * navegador não lê o conteúdo: o `File` segue direto no formulário, e a tela não o pré-visualiza,
 * porque traz dados pessoais.
 */
@Component({
  selector: 'sel-importacao-de-notas',
  standalone: true,
  imports: [
    AlertComponent,
    AlertaDeRecusaComponent,
    EscolhaDaParteComponent,
    FileUploadComponent,
    HistoricoDeImportacoesComponent,
    InscricoesAindaSemLinhaComponent,
    MotivoDaIndisponibilidadeComponent,
    OrientacoesDoEnemComponent,
    SeletorDeEdicaoComponent,
    SeletorDeLeiauteComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './importacao-de-notas.component.html',
  styleUrls: ['./compartilhado.css', './acao-do-card.css'],
})
export class ImportacaoDeNotasComponent {
  private readonly api = inject(NotasDoEnemApi);
  private readonly injector = inject(Injector);
  protected readonly notas = inject(NotasDoEnemDoProcesso);
  protected readonly leituraDosLeiautes = acompanharLeiautes({
    catalogo: this.notas.leiautesDeRetorno,
    idDoCampo: 'notas-leiaute-retorno',
    recarregar: () => this.recarregarCatalogo(),
  });

  protected readonly parte = new FormControl('', { nonNullable: true });
  protected readonly leiaute = new FormControl('', { nonNullable: true });
  protected readonly arquivo = signal<File | null>(null);
  protected readonly erroDaParte = signal<string | null>(null);
  protected readonly erroDoLeiaute = signal<string | null>(null);
  protected readonly erroDoArquivo = signal<string | null>(null);
  protected readonly recusasDaParte = signal<readonly RecusaDoCampo[]>([]);
  protected readonly importando = signal(false);
  protected readonly recusa = signal<RecusaExplicada | null>(null);
  protected readonly resultado = signal<ImportacaoDeNotasDto | null>(null);
  protected readonly podeImportar = computed(() => {
    const capacidades = this.notas.capacidades();
    return capacidades.importarRetornoDoInep && capacidades.consultarEnviosDoInep;
  });
  protected readonly semAcessoAosEnvios = computed(() => {
    const capacidades = this.notas.capacidades();
    return capacidades.importarRetornoDoInep && !capacidades.consultarEnviosDoInep;
  });

  private readonly bloqueio = bloqueioComMotivo([
    {
      ativa: () => this.notas.escolhidoDeRetorno() === null,
      valor: MOTIVO_DA_IMPORTACAO_SEM_EDICAO.id,
    },
    {
      ativa: () => this.notas.enviosDoRetorno().estado === 'lendo',
      valor: MOTIVO_DA_IMPORTACAO_COM_ENVIOS_CARREGANDO.id,
    },
    {
      ativa: () => this.notas.enviosDoRetorno().estado === 'falha',
      valor: MOTIVO_DA_IMPORTACAO_COM_FALHA_NOS_ENVIOS.id,
    },
    { ativa: this.notas.nenhumEnvioGerado, valor: MOTIVO_DA_IMPORTACAO_SEM_ENVIO_GERADO.id },
  ]);
  protected readonly importarIndisponivel = this.bloqueio.bloqueado;
  protected readonly motivoDaImportacao = this.bloqueio.motivo;
  protected readonly textosDosMotivos: Readonly<Record<string, string>> = {
    [MOTIVO_DA_IMPORTACAO_SEM_EDICAO.id]: MOTIVO_DA_IMPORTACAO_SEM_EDICAO.texto,
    [MOTIVO_DA_IMPORTACAO_COM_ENVIOS_CARREGANDO.id]:
      MOTIVO_DA_IMPORTACAO_COM_ENVIOS_CARREGANDO.texto,
    [MOTIVO_DA_IMPORTACAO_COM_FALHA_NOS_ENVIOS.id]: MOTIVO_DA_IMPORTACAO_COM_FALHA_NOS_ENVIOS.texto,
    [MOTIVO_DA_IMPORTACAO_SEM_ENVIO_GERADO.id]: MOTIVO_DA_IMPORTACAO_SEM_ENVIO_GERADO.texto,
  };

  private readonly inscricoesSemLinha = viewChild(InscricoesAindaSemLinhaComponent);
  private readonly escolhaDaParte = viewChild(EscolhaDaParteComponent);
  private readonly seletor = viewChild(SeletorDeLeiauteComponent);
  private readonly zonaDeArquivo = viewChild<ElementRef<HTMLElement>>('zonaDeArquivo');
  private readonly alerta = viewChild(AlertaDeRecusaComponent);
  private readonly tituloDoResultado = viewChild<ElementRef<HTMLElement>>('tituloDoResultado');

  private readonly erroDa: Readonly<Record<FaltaNoPedido, WritableSignal<string | null>>> = {
    parte: this.erroDaParte,
    leiaute: this.erroDoLeiaute,
    arquivo: this.erroDoArquivo,
  };
  private readonly focoDa: Readonly<Record<FaltaNoPedido, () => void>> = {
    parte: () => this.escolhaDaParte()?.focar(),
    leiaute: () => this.seletor()?.focar(),
    arquivo: () =>
      this.zonaDeArquivo()?.nativeElement.querySelector<HTMLElement>('button')?.focus(),
  };

  constructor() {
    // O que a tela mostra é do processo e da edição em que a importação foi pedida: trocar um dos
    // dois descarta a recusa e o resultado, que não dizem nada sobre o novo escopo.
    effect(() => {
      this.notas.processoId();
      this.notas.edicaoDeRetorno();
      untracked(() => this.limparResultado());
    });
    this.leiaute.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.erroDoLeiaute.set(null));
    this.parte.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.limparAvisosDaParte());
  }

  protected escolherEdicao(edicao: string): void {
    void this.notas.escolherEdicaoDeRetorno(edicao);
  }

  protected readonly fraseDosCpfsAtualizados = fraseDosCpfsAtualizados;

  protected escolherArquivo(arquivo: File | null): void {
    this.arquivo.set(arquivo);
    if (arquivo !== null) this.erroDoArquivo.set(null);
  }

  protected async importar(): Promise<void> {
    if (!this.podeImportar() || this.importando() || this.importarIndisponivel()) return;
    this.limparResultado();

    const escolhido = this.notas.escolhidoDeRetorno();
    if (escolhido === null) return;
    const pedido = this.pedidoCompleto();
    if (pedido === null) return;
    await this.executarImportacao(escolhido, pedido);
  }

  private limparResultado(): void {
    this.recusa.set(null);
    this.resultado.set(null);
    this.recusasDaParte.set([]);
  }

  private limparAvisosDaParte(): void {
    this.erroDaParte.set(null);
    this.recusasDaParte.set([]);
  }

  private async executarImportacao(
    escolhido: EscopoDaEdicaoDoEnem,
    pedido: RetornoDoInep,
  ): Promise<void> {
    this.importando.set(true);
    try {
      await this.importarLote(escolhido, pedido);
    } finally {
      this.importando.set(false);
    }
  }

  /** O pedido que a escolha forma; faltando algo, avisa tudo o que falta e leva o foco ao primeiro. */
  private pedidoCompleto(): RetornoDoInep | null {
    const conferencia = conferirPedido(this.escolhasDoPedido());
    if ('faltou' in conferencia) {
      this.recusarPedidoIncompleto(conferencia.faltou);
      return null;
    }
    for (const erro of Object.values(this.erroDa)) erro.set(null);
    return conferencia.pedido;
  }

  private escolhasDoPedido(): EscolhasDoPedido {
    const catalogo = this.notas.leiautesDeRetorno();
    return {
      envio: this.notas.envioAtualDoRetorno(),
      numeroDaParteEscolhida: this.parte.value,
      leiaute:
        catalogo.estado === 'lido' ? leiauteDaChave(catalogo.dados, this.leiaute.value) : null,
      arquivo: this.arquivo(),
    };
  }

  private async importarLote(
    escolhido: EscopoDaEdicaoDoEnem,
    retorno: RetornoDoInep,
  ): Promise<void> {
    const resposta = await firstValueFrom(
      this.api.importarNotas(escolhido.processoId, escolhido.etapaId, escolhido.edicao, retorno),
    );
    this.tratarRespostaDaImportacao(resposta, escolhido, retorno.parte);
  }

  private tratarRespostaDaImportacao(
    resposta: ApiResult<ImportacaoDeNotasDto>,
    escolhido: EscopoDaEdicaoDoEnem,
    parteEnviada: RetornoDoInep['parte'],
  ): void {
    // O arquivo sai da tela quando a importação dá certo; na recusa ele fica, para o operador
    // trocar só o leiaute e reenviar.
    if (isApiOk(resposta)) this.arquivo.set(null);
    if (this.aindaEmTela(escolhido, parteEnviada)) this.mostrarResposta(resposta);
    else this.atualizarHistoricosSeFoiGravado(resposta, escolhido);
  }

  private mostrarResposta(resposta: ApiResult<ImportacaoDeNotasDto>): void {
    if (isApiOk(resposta)) this.tratarSucessoDaImportacao(resposta);
    else this.tratarFalhaDaImportacao(resposta.problem);
  }

  /** A tela mudou de parte, mas o retorno foi gravado: os históricos da edição em tela o mostram. */
  private atualizarHistoricosSeFoiGravado(
    resposta: ApiResult<ImportacaoDeNotasDto>,
    escolhido: EscopoDaEdicaoDoEnem,
  ): void {
    if (isApiOk(resposta) && mesmoEscopo(this.notas.escolhidoDeRetorno(), escolhido)) {
      void this.notas.aposImportarRetorno();
    }
  }

  /** A resposta só vale se a edição, o envio e a parte escolhida em tela são os do pedido. */
  private aindaEmTela(
    escolhido: EscopoDaEdicaoDoEnem,
    parteEnviada: RetornoDoInep['parte'],
  ): boolean {
    const envio = this.notas.envioAtualDoRetorno();
    return (
      mesmoEscopo(this.notas.escolhidoDeRetorno(), escolhido) &&
      envio?.id === parteEnviada.envioId &&
      parteEscolhida(envio, this.parte.value)?.numero === parteEnviada.numeroDaParte
    );
  }

  private tratarSucessoDaImportacao(resposta: ApiOk<ImportacaoDeNotasDto>): void {
    this.inscricoesSemLinha()?.lista.recomecar();
    this.mostrarResultado(resposta.data);
  }

  private tratarFalhaDaImportacao(problema: ProblemDetails): void {
    if (pedeRelerEnvios(problema)) this.descartarEscolhaDaParte();
    this.recusasDaParte.set(recusasPorCampo(problema, CAMPOS_DA_PARTE));
    this.mostrarRecusa(
      explicarRecusa(problema, 'importacao', { variosLeiautes: this.variosLeiautes() }),
    );
    // Na falha incerta o lote pode ter sido gravado: o histórico é o que o operador confere.
    if (falhaIncerta(problema)) {
      this.inscricoesSemLinha()?.lista.recomecar();
      void this.notas.aposImportarRetorno();
    }
  }

  /** O envio ou a parte em tela já não valem: a escolha cai e os envios são lidos de novo. */
  private descartarEscolhaDaParte(): void {
    this.parte.setValue('', { emitEvent: false });
    void this.notas.recarregarEnviosDoRetorno();
  }

  private mostrarResultado(importacao: ImportacaoDeNotasDto): void {
    this.resultado.set(importacao);
    void this.notas.aposImportarRetorno();
    afterNextRender(() => this.tituloDoResultado()?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  private variosLeiautes(): boolean {
    const catalogo = this.notas.leiautesDeRetorno();
    return catalogo.estado !== 'lido' || catalogo.dados.length > 1;
  }

  protected recarregarCatalogo(): void {
    this.leiaute.setValue('');
    void this.notas.recarregarLeiautes('RETORNO');
  }

  private recusarPedidoIncompleto(faltas: readonly FaltaNoPedido[]): void {
    for (const falta of faltas) this.erroDa[falta].set(MENSAGEM_DA_FALTA[falta]);
    this.focoDa[faltas[0]]();
  }

  private mostrarRecusa(recusa: RecusaExplicada): void {
    this.recusa.set(recusa);
    if (recusa.recarregarCatalogo) this.recarregarCatalogo();
    afterNextRender(() => this.alerta()?.focar(), { injector: this.injector });
  }
}
