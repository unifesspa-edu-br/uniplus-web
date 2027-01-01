import { DOCUMENT } from '@angular/common';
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
  signal,
  viewChild,
} from '@angular/core';
import type { DecisaoContestadaDto } from '@uniplus/shared-data/selecao';
import { RouterLink } from '@angular/router';
import {
  FormularioDoCandidatoComponent,
  type ArquivoEnviado,
} from '@uniplus/shared-inscricao/formulario';
import { AlertComponent, IndisponivelPeloMotivoDirective } from '@uniplus/shared-ui/components';
import { conteudoIgualSemOrdemDeChaves } from '@uniplus/shared-utils';
import { DecisoesDoRecursoComponent } from './decisoes-do-recurso.component';
import { EnvioDoRecurso } from './envio-do-recurso';
import { LeituraDoRecurso } from './leitura-do-recurso';
import { textoDoEnvioRecebido } from './textos-do-envio-do-recurso';
import { caminhoDaVersao } from './caminhos-do-recurso';
import { DocumentosDoRecursoComponent } from './documentos-do-recurso.component';
import { EnvioDeDocumentosDoRecurso } from './envio-de-documentos-do-recurso';
import { decisoesDoEnvio } from './decisoes-do-recurso';
import { instanteEmBelem } from '../instante-em-belem';
import { VerificacaoDosAnexos, retiradosEmOutraAba } from './verificacao-dos-anexos';
import { focarUmaVezPorEntrega } from '../formulario/focar-uma-vez-por-entrega';

@Component({
  selector: 'ptl-formulario-do-recurso',
  imports: [
    AlertComponent,
    DecisoesDoRecursoComponent,
    DocumentosDoRecursoComponent,
    FormularioDoCandidatoComponent,
    IndisponivelPeloMotivoDirective,
    RouterLink,
  ],
  providers: [EnvioDeDocumentosDoRecurso, VerificacaoDosAnexos],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './formulario-do-recurso.component.html',
  styleUrl: './formulario-do-recurso.component.css',
})
export class FormularioDoRecursoComponent {
  private readonly injector = inject(Injector);
  private readonly documento = inject(DOCUMENT);
  protected readonly leitura = inject(LeituraDoRecurso);
  protected readonly envio = inject(EnvioDoRecurso);
  private readonly envioDeDocumentos = inject(EnvioDeDocumentosDoRecurso);
  protected readonly verificacao = inject(VerificacaoDosAnexos);
  private readonly documentosNaTela = viewChild(DocumentosDoRecursoComponent);
  protected readonly anexos = computed(() => {
    const identificacao = this.leitura.identificacao();
    return identificacao ? this.envioDeDocumentos.paraORecurso(identificacao) : null;
  });
  private readonly formulario = viewChild(FormularioDoCandidatoComponent);
  private readonly resumo = viewChild<ElementRef<HTMLElement>>('resumo');
  private readonly resultado = viewChild<ElementRef<HTMLElement>>('resultado');
  private readonly avisoDaVersao = viewChild<ElementRef<HTMLElement>>('avisoDaVersao');
  protected readonly marcadas = linkedSignal<readonly DecisaoContestadaDto[]>(
    () => this.leitura.partida()?.decisoesMarcadas ?? [],
  );
  protected readonly decisoesDoEnvio = computed(() =>
    decisoesDoEnvio(
      this.leitura.contestadasNoGravado(),
      this.leitura.decisoesMarcaveis(),
      this.marcadas(),
    ),
  );
  readonly temAnexosNaoEnviados = computed(
    () => !this.envio.recibo() && (this.anexos()?.arquivosAlteradosNestaAba().size ?? 0) > 0,
  );
  readonly anexoEmAndamento = computed(() => this.anexos()?.ocupado() ?? false);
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
  protected readonly instanteEmBelem = instanteEmBelem;
  protected readonly caminhoDaVersao = caminhoDaVersao;
  protected readonly ultimaVersaoCarregada = signal(false);
  protected readonly documentosAlterados = signal(false);
  protected readonly arquivosEmVerificacaoNoEnvio = signal<readonly string[]>([]);
  private readonly arquivosEmVerificacao = computed(() => {
    const nomes = this.anexos()?.nomesEscolhidos();
    return (this.documentosNaTela()?.arquivosVisiveis() ?? [])
      .filter((arquivo) => arquivo.situacao === 'EM_VERIFICACAO')
      .map((arquivo) => nomes?.get(arquivo.arquivoId) ?? arquivo.rotulo);
  });
  protected readonly caminhoDoComprovante = computed(() => {
    const identificacao = this.leitura.identificacao();
    const recibo = this.envio.recibo();
    return identificacao && recibo ? caminhoDaVersao(identificacao, recibo.versao) : null;
  });
  protected readonly bloqueado = computed(
    () => this.envio.enviando() || this.envio.edicaoBloqueada() || this.envio.relendo(),
  );
  private readonly consultaDisponivel = computed(
    () =>
      this.leitura.modo() !== 'soLeitura' &&
      !this.envio.recibo() &&
      !this.envio.relendo() &&
      !this.envio.enviando() &&
      !this.anexos()?.ocupado(),
  );

  constructor() {
    focarUmaVezPorEntrega(() => this.envio.recibo() && [this.envio.recibo()], this.resultado);
    this.verificacao.acompanhar({
      identificacao: () => this.leitura.identificacao(),
      arquivos: () => this.documentosNaTela()?.arquivosVisiveis() ?? [],
      disponivel: this.consultaDisponivel,
      formulario: () => this.leitura.documentos(),
      aoRetirar: (ids) => this.anexos()?.retirarArquivos(ids) ?? new Set<string>(),
    });
    effect(() => {
      if (!this.envio.recusas()) return;
      afterNextRender(() => this.resumo()?.nativeElement.focus(), { injector: this.injector });
    });
  }

  protected marcar(decisoes: readonly DecisaoContestadaDto[]): void {
    this.marcadas.set(decisoes);
  }

  protected async carregarUltimaVersao(): Promise<void> {
    const anexos = this.anexos();
    if (anexos?.ocupado()) return;
    this.documentosAlterados.set(false);
    this.verificacao.limparAviso();
    const anteriores = this.idsDosDocumentos();
    const visiveis = this.documentosNaTela()?.arquivosVisiveis() ?? [];
    this.verificacao.iniciarReleitura();
    if (!(await this.envio.carregarUltimaVersao())) return;
    if (this.leitura.modo() !== 'soLeitura') this.adotarLeitura(anteriores, visiveis);
    this.ultimaVersaoCarregada.set(true);
    this.focarAvisoDaVersao();
  }

  private adotarLeitura(anteriores: string, visiveis: readonly ArquivoEnviado[]): void {
    const dados = this.leitura.documentos();
    const anexos = this.anexos();
    if (dados && anexos) {
      const retirados = retiradosEmOutraAba(visiveis, dados);
      if (retirados.length) anexos.retirarArquivos(retirados.map((a) => a.arquivoId));
    }
    anexos?.adotarDocumentosDoServidor();
    this.documentosAlterados.set(anteriores !== this.idsDosDocumentos());
  }

  private focarAvisoDaVersao(): void {
    afterNextRender(
      () => {
        if (this.documento.activeElement === this.documento.body)
          this.avisoDaVersao()?.nativeElement.focus();
      },
      { injector: this.injector },
    );
  }

  private idsDosDocumentos(): string {
    const dados = this.leitura.documentos();
    const anexos = this.anexos();
    const documentos = [
      ...(dados?.documentos ?? []),
      ...(dados?.documentosNaoAceitos.flatMap((d) => d.arquivos) ?? []),
    ];
    const ids = documentos
      .filter((d) => !d.retirado && anexos?.alteracoes().get(d.arquivoId)?.tipo !== 'RETIRADO')
      .map((d) => d.arquivoId);
    return JSON.stringify(
      [...new Set([...ids, ...(anexos?.arquivos().map((a) => a.arquivoId) ?? [])])].sort(),
    );
  }

  protected enviar(): void {
    const formulario = this.formulario();
    if (!formulario || this.bloqueado() || this.envio.conflito() || this.anexos()?.ocupado())
      return;
    if (formulario.conferencia.concluirTodas() > 0)
      return formulario.conferencia.irAPrimeiraPendencia();
    this.arquivosEmVerificacaoNoEnvio.set(this.arquivosEmVerificacao());
    void this.envio.enviar({
      simulacao: formulario.simulacao(),
      termosAceitos: formulario.termosAceitos(),
      decisoesMarcadas: this.marcadas(),
    });
  }
}
