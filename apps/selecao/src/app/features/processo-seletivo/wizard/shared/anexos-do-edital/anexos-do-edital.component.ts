import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
  input,
  signal,
  untracked,
} from '@angular/core';
import { ProblemI18nService, abrirAcessoEmNovaAba } from '@uniplus/shared-core/http';
import {
  acompanharLeitura,
  AlertComponent,
  AnuncioDaConclusao,
  FalhaDeLeituraComponent,
  FileUploadComponent,
  IndicadorDaLeituraDirective,
  type ArquivoEmEnvio,
} from '@uniplus/shared-ui/components';
import { FinalidadeDoDocumentoCodigo } from '@uniplus/shared-data/selecao';
import { idsDeDescricao } from '@uniplus/shared-utils';

import type { AnexoDoEdital } from '../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { EnvioDeArquivo, soFaltaConfirmar, type AlvoDoEnvio } from '../envio-de-arquivo';
import { migrarFocoAposRenderizar } from '../foco-apos-renderizar';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { MotivoDaIndisponibilidadeComponent } from '../motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';
import { TEXTO_DA_ACAO_EM_ANDAMENTO } from '../motivo-da-indisponibilidade/texto-da-acao-em-andamento';
import { TrocaDeOrdemDosAnexos } from './troca-de-ordem-dos-anexos.service';
import {
  IDS_DO_MOTIVO_DOS_ANEXOS,
  motivoDoBloqueioDosAnexos,
} from './motivo-do-bloqueio-dos-anexos';
import { ListaDeAnexosDoRascunho } from './lista-de-anexos-do-rascunho.service';
import { AlteracoesDaListaDeAnexos } from './alteracoes-da-lista-de-anexos.service';
import {
  EXTENSOES_DO_ANEXO,
  LIMITE_DE_ANEXOS,
  TAMANHO_MAXIMO_DO_ANEXO_MB,
  estadoDoNomeDoAnexo,
  nomeNoDownload,
  campoDoAnexo,
  tipoDeMidiaDoAnexo,
  envioEmAndamento,
  faseDoItem,
} from './anexos-do-edital';
import { AnexosDoEdital } from './envio-do-anexo.service';
import { OrdemDoAnexoComponent } from './ordem-do-anexo.component';
import { detalheDoItem, formatoESituacao, mensagemDoItem } from './apresentacao-do-anexo';
import { anexosGuardados } from './reconciliar-anexos';
import type { RecusaOrdenada } from '../recusas/ordem-das-recusas';
import { RecusasDoCampoComponent } from '../recusas/recusas-do-campo.component';
import {
  LeituraDosAnexosPublicados,
  comoAnexoPublicado,
  type AnexoEmConsulta,
} from './leitura-dos-anexos-publicados';

@Component({
  selector: 'sel-anexos-do-edital',
  standalone: true,
  imports: [
    AlertComponent,
    FileUploadComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    RecusasDoCampoComponent,
    OrdemDoAnexoComponent,
    MotivoDaIndisponibilidadeComponent,
  ],
  templateUrl: './anexos-do-edital.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AnexosDoEdital],
})
export class AnexosDoEditalComponent {
  readonly store = inject(ProcessoSeletivoStore);
  readonly lista = inject(ListaDeAnexosDoRascunho);
  readonly troca = inject(TrocaDeOrdemDosAnexos, { optional: true });
  readonly alteracoes = inject(AlteracoesDaListaDeAnexos);
  private readonly injector = inject(Injector);
  private readonly anuncio = inject(AnuncioDaConclusao);
  private readonly servico = inject(AnexosDoEdital);
  private readonly problemI18n = inject(ProblemI18nService);

  /** O processo já foi publicado: a consulta lê os anexos do ato da versão vigente. */
  readonly publicado = input(false);
  /** O ato da versão vigente, quando já foi lido. */
  readonly atoId = input<string | null>(null);
  /** As recusas da última publicação; as de `anexos[n].nome` aparecem sob o nome do anexo. */
  readonly recusas = input<readonly RecusaOrdenada[]>([]);
  readonly idsDosAnexosNaRecusa = input<readonly string[]>([]);
  readonly leituraDoRascunho = acompanharLeitura({
    falha: computed(() => (this.lista.estado() === 'falha' ? this.lista.erro() : null)),
    pendente: computed(() => this.lista.estado() === 'lendo'),
    recarregar: () => {
      void this.lista.ler();
    },
    destino: () => document.getElementById('anexos-edital-titulo'),
  });

  readonly extensoes = EXTENSOES_DO_ANEXO;
  readonly limite = LIMITE_DE_ANEXOS;
  readonly tamanhoMaximoMb = TAMANHO_MAXIMO_DO_ANEXO_MB;

  readonly recusa = signal<string | null>(null);
  readonly abrindo = signal<string | null>(null);
  readonly erroDeAbertura = signal<string | null>(null);
  private readonly leitura = new LeituraDosAnexosPublicados(
    this.store,
    this.servico,
    this.publicado,
    this.atoId,
  );
  readonly publicados = this.leitura.publicados;
  readonly leituraDosPublicados = this.leitura.acompanhamento;

  private readonly memoria = new Map<string, EnvioDeArquivo>();

  readonly anexos = computed(() => this.store.draft().publicacao.anexos);
  readonly recusasDaLista = computed(() =>
    this.recusas().filter((recusa) => {
      if (!recusa.campo.startsWith('anexos')) return false;
      const campo = campoDoAnexo(recusa.campo);
      const id = campo ? this.idsDosAnexosNaRecusa()[campo.posicao] : undefined;
      return !id || !this.anexos().some((anexo) => anexo.documentoAPublicarId === id);
    }),
  );
  readonly guardados = computed(() => anexosGuardados(this.anexos()));

  readonly semProcesso = computed(() => this.store.processoSeletivoId() === null);
  private readonly bloqueio = motivoDoBloqueioDosAnexos(
    this.store,
    this.lista,
    inject(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO),
  );
  readonly bloqueado = this.bloqueio.bloqueado;
  readonly motivoDoBloqueio = this.bloqueio.motivo;
  readonly idsDoMotivo = IDS_DO_MOTIVO_DOS_ANEXOS;
  readonly textoDaAcaoEmAndamento = TEXTO_DA_ACAO_EM_ANDAMENTO;
  readonly descricaoDoEnvio = computed(() =>
    idsDeDescricao('anexos-edital-titulo', 'anexos-edital-dica', this.motivoDoBloqueio()),
  );

  readonly itens = computed<readonly ArquivoEmEnvio[]>(() =>
    this.anexos().map((anexo) => ({
      id: anexo.id,
      nome: anexo.nomeArquivo,
      fase: faseDoItem(anexo),
      detalhe: detalheDoItem(anexo),
      progresso: anexo.progress,
      mensagem: mensagemDoItem(anexo),
      podeTentarDeNovo: this.podeRetomar(anexo),
      podeRetirar: !envioEmAndamento(anexo) && !anexo.retirando && !this.bloqueado(),
    })),
  );

  readonly listaDeConsulta = computed<readonly AnexoEmConsulta[]>(() => {
    if (this.publicado()) {
      const lidos = this.publicados();
      return lidos?.estado === 'lido' ? lidos.anexos.map(comoAnexoPublicado) : [];
    }
    return this.anexos().map((anexo) => ({
      chave: anexo.id,
      documentoAPublicarId: anexo.documentoAPublicarId ?? null,
      nome: anexo.nome,
      arquivo: anexo.nomeArquivo,
      formato: [formatoESituacao(anexo), anexo.mensagem].filter(Boolean).join(' · '),
    }));
  });

  constructor() {
    effect(() => this.esquecerEnviosDoProcessoAnterior());
    effect(() => {
      const retirada = this.alteracoes.retiradaConcluida();
      if (retirada)
        untracked(() => {
          this.memoria.delete(retirada.id);
          this.anuncio.anunciar(this.alteracoes.anuncio());
        });
    });
  }

  private esquecerEnviosDoProcessoAnterior(): void {
    this.store.geracao();
    untracked(() => {
      this.memoria.clear();
      this.recusa.set(null);
      this.erroDeAbertura.set(null);
    });
  }

  aoEscolherArquivos(arquivos: readonly File[]): void {
    const processoId = this.store.processoSeletivoId();
    if (processoId === null) {
      this.recusa.set(
        'O cadastro do processo precisa estar concluído antes de anexar. Volte à identificação e avance.',
      );
      return;
    }
    if (this.bloqueado()) return;
    this.recusa.set(null);
    const novos = arquivos.map((arquivo) => this.registrar(arquivo));
    this.adicionarAnexos(novos.map(({ anexo }) => anexo));
    const ids = novos.map(({ anexo }) => anexo.id);
    void this.enviarEmSequencia(processoId, ids, this.store.geracao());
  }

  private adicionarAnexos(novos: readonly AnexoDoEdital[]): void {
    this.store.patchObjectSection('publicacao', { anexos: [...this.anexos(), ...novos] });
  }

  private registrar(arquivo: File): { anexo: AnexoDoEdital } {
    const anexo: AnexoDoEdital = {
      id: crypto.randomUUID(),
      nomeArquivo: arquivo.name,
      nome: arquivo.name,
      progress: 0,
      fase: 'iniciando',
      envioEmAberto: true,
    };
    this.guardarEnvio(anexo.id, arquivo);
    return { anexo };
  }

  private guardarEnvio(id: string, arquivo: File): void {
    const geracao = this.store.geracao();
    this.memoria.set(
      id,
      new EnvioDeArquivo({
        envio: this.servico.abrirEnvio(),
        arquivo,
        finalidade: FinalidadeDoDocumentoCodigo.ANEXO_DO_EDITAL,
        tipoDeMidia: tipoDeMidiaDoAnexo(arquivo.name),
        recusaDoFormato: 'O formato do arquivo não é aceito para anexo.',
        explicar: (problema) => this.problemI18n.resolve(problema).title,
        vale: () => geracao === this.store.geracao(),
      }),
    );
  }

  private async enviarEmSequencia(
    processoId: string,
    ids: readonly string[],
    geracao: number,
  ): Promise<void> {
    for (const id of ids) {
      if (geracao !== this.store.geracao()) return;
      await this.lista.enfileirar(() => this.enviarEReler(processoId, id, geracao));
    }
  }

  /**
   * Retoma da fase que falhou, sem repetir o que já concluiu. A nova tentativa entra no fim da
   * mesma fila das escolhas: com outro anexo enviando, as duas requisições correriam juntas.
   */
  async retomar(id: string): Promise<void> {
    const processoId = this.store.processoSeletivoId();
    const anexo = this.anexos().find((item) => item.id === id);
    if (processoId === null || anexo === undefined || !this.podeRetomar(anexo)) return;
    const geracao = this.store.geracao();
    await this.lista.enfileirar(() => this.enviarEReler(processoId, id, geracao));
  }

  private async enviarEReler(processoId: string, id: string, geracao: number): Promise<void> {
    await this.executar(processoId, id);
    if (geracao === this.store.geracao()) await this.lista.relerNaFila();
  }

  /**
   * Repetir pede o processo e algo a repetir: o arquivo na memória, ou o PUT já feito (só falta
   * confirmar, o que dispensa os bytes). Um anexo em erro que veio do servidor, sem arquivo nem
   * envio concluído, não tem o que repetir.
   */
  private podeRetomar(anexo: AnexoDoEdital): boolean {
    return (
      anexo.fase === 'erro' &&
      !this.bloqueado() &&
      (this.memoria.has(anexo.id) || soFaltaConfirmar(anexo))
    );
  }

  private async executar(processoId: string, id: string): Promise<void> {
    const envio = this.memoria.get(id);
    if (envio === undefined) return;

    await envio.executar(processoId, this.alvoDe(id));
    if (envio.foiEntregueParaVerificacao) {
      this.memoria.delete(id);
      this.alterarAnexo(id, (anexo) => ({ ...anexo, envioEmAberto: false }));
    }
  }

  private alvoDe(id: string): AlvoDoEnvio {
    return {
      estado: () => this.anexoDe(id),
      atualizar: (alteracao) => this.alterarAnexo(id, (anexo) => ({ ...anexo, ...alteracao })),
    };
  }

  private anexoDe(id: string): AnexoDoEdital | undefined {
    return this.anexos().find((anexo) => anexo.id === id);
  }

  private alterarAnexo(id: string, alterar: (anexo: AnexoDoEdital) => AnexoDoEdital): void {
    this.store.patchObjectSection('publicacao', {
      anexos: this.anexos().map((anexo) => (anexo.id === id ? alterar(anexo) : anexo)),
    });
  }

  retirar(id: string): void {
    const anexo = this.anexoDe(id);
    if (this.bloqueado() || !anexo || envioEmAndamento(anexo)) return;
    this.recusa.set(null);
    void this.alteracoes.retirar(id);
  }

  async guardarNomes(): Promise<void> {
    if (this.bloqueado()) return;
    const geracao = this.store.geracao();
    await this.alteracoes.guardarNomes();
    if (geracao !== this.store.geracao()) return;
    if (!this.alteracoes.nomePendente()) {
      migrarFocoAposRenderizar(this.injector, 'guardar-nomes-anexos', 'anexos-edital-titulo');
    }
  }

  renomear(id: string, evento: Event): void {
    if (this.bloqueado()) return;
    const nome = (evento.target as HTMLInputElement).value;
    this.alterarAnexo(id, (anexo) => ({ ...anexo, nome }));
  }

  estadoDoNome(anexo: AnexoDoEdital) {
    const posicao = this.idsDosAnexosNaRecusa().indexOf(anexo.documentoAPublicarId ?? '');
    const publicacao =
      posicao < 0
        ? []
        : this.recusas().filter((r) => {
            const campo = campoDoAnexo(r.campo);
            return (
              campo?.posicao === posicao && (campo.resto === '' || campo.resto.startsWith('.'))
            );
          });
    const gravacao =
      this.alteracoes.recusasPorDocumento().get(anexo.documentoAPublicarId ?? '') ?? [];
    return estadoDoNomeDoAnexo(anexo, [...publicacao, ...gravacao], this.motivoDoBloqueio());
  }

  nomeBaixado(anexo: AnexoDoEdital): string {
    return nomeNoDownload(anexo.nome, anexo.nomeArquivo);
  }

  async abrir(documentoAPublicarId: string): Promise<void> {
    const processoId = this.store.processoSeletivoId();
    if (processoId === null || this.abrindo() !== null) return;

    const geracao = this.store.geracao();
    this.abrindo.set(documentoAPublicarId);
    this.erroDeAbertura.set(null);
    try {
      const desfecho = await this.obterAcessoAoAnexo(processoId, documentoAPublicarId, geracao);
      this.informarResultadoDaAbertura(desfecho);
    } finally {
      this.abrindo.set(null);
    }
  }

  private obterAcessoAoAnexo(processoId: string, documentoAPublicarId: string, geracao: number) {
    return abrirAcessoEmNovaAba(
      () => this.servico.obterAcesso(processoId, documentoAPublicarId),
      () => geracao === this.store.geracao(),
    );
  }

  private informarResultadoDaAbertura(
    desfecho: Awaited<ReturnType<typeof abrirAcessoEmNovaAba>>,
  ): void {
    if (desfecho.situacao === 'bloqueada') {
      this.erroDeAbertura.set(
        'O navegador bloqueou a abertura do anexo. Permita pop-ups para este endereço e tente de novo.',
      );
    } else if (desfecho.situacao === 'recusada') {
      this.erroDeAbertura.set(this.problemI18n.resolve(desfecho.problem).title);
    }
  }
}
