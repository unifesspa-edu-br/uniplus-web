import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { ProblemI18nService, abrirAcessoEmNovaAba } from '@uniplus/shared-core/http';
import {
  DocumentosEAtosDoProcessoApi,
  SituacaoDoProcessoSeletivoCodigo,
  type AtoDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import {
  acompanharLeitura,
  AlertComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  PageHeaderComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { firstValueFrom } from 'rxjs';

import { estaLendo, mensagemDaFalha } from '../leitura';
import { MotivoDaIndisponibilidadeComponent } from '../wizard/shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';
import { AtosDoProcessoComponent } from './atos-do-processo.component';
import {
  bloqueioDePublicarDocumento,
  IDENTIFICADORES_DO_MOTIVO_DE_PUBLICAR,
} from './bloqueio-de-publicar-documento';
import type { ModoDaPublicacao } from './modo-da-publicacao';
import { ESPERA_DA_ABERTURA, ESPERA_DOS_TIPOS } from './motivos-de-espera';
import { PrevistosNoEditalComponent } from './previstos-no-edital.component';
import { PublicacoesDoProcesso } from './publicacoes-do-processo.service';
import { PublicarDocumentoComponent } from './publicar-documento.component';

/**
 * Publicações do processo seletivo: o que o edital prevê publicar e o que ele já publicou, e a
 * publicação de documento avulso, de item do edital e a correção de um documento já publicado.
 *
 * Só orquestra. O que vale para cada publicação (tipo, vigência, cadeia de correção, documentos) é
 * decidido pelo servidor; a página lê o que ele devolve e mostra as recusas dele.
 */
@Component({
  selector: 'sel-publicacoes-do-processo',
  standalone: true,
  imports: [
    RouterLink,
    MotivoDaIndisponibilidadeComponent,
    AlertComponent,
    AtosDoProcessoComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    PageHeaderComponent,
    PrevistosNoEditalComponent,
    PublicarDocumentoComponent,
    SpinnerComponent,
  ],
  providers: [PublicacoesDoProcesso],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './publicacoes-do-processo.page.html',
  styleUrl: './publicacoes-do-processo.page.css',
})
export class PublicacoesDoProcessoPage {
  private readonly rota = inject(ActivatedRoute);
  private readonly api = inject(DocumentosEAtosDoProcessoApi);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly permissoes = inject(PermissoesService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly publicacoes = inject(PublicacoesDoProcesso);

  private readonly tituloDaPagina = () => this.host.nativeElement.querySelector('h1');

  protected readonly leituraDoProcesso = acompanharLeitura({
    falha: computed(() => mensagemDaFalha(this.publicacoes.processo())),
    pendente: computed(() => estaLendo(this.publicacoes.processo())),
    recarregar: () => void this.publicacoes.recarregarProcesso(),
    destino: this.tituloDaPagina,
  });
  protected readonly leituraDosTipos = acompanharLeitura({
    falha: computed(() => {
      const falha = mensagemDaFalha(this.publicacoes.tipos());
      return falha === null ? null : `${falha} Sem eles não é possível publicar um documento.`;
    }),
    pendente: computed(() => estaLendo(this.publicacoes.tipos())),
    recarregar: () => void this.publicacoes.recarregarTipos(),
    destino: this.tituloDaPagina,
  });
  protected readonly leituraDosPrevistos = acompanharLeitura({
    falha: computed(() => mensagemDaFalha(this.publicacoes.previstos())),
    pendente: computed(() => estaLendo(this.publicacoes.previstos())),
    recarregar: () => void this.publicacoes.recarregarPrevistos(),
    destino: () => this.host.nativeElement.querySelector<HTMLElement>('#pub-page-previstos-titulo'),
  });
  protected readonly leituraDosAtos = acompanharLeitura({
    falha: computed(() => mensagemDaFalha(this.publicacoes.atos())),
    pendente: this.publicacoes.lendoAtos,
    recarregar: () => void this.publicacoes.recarregarAtos(),
    destino: () => this.host.nativeElement.querySelector<HTMLElement>('#pub-page-atos-titulo'),
  });

  private readonly cabecalho = viewChild.required(PageHeaderComponent);

  protected readonly modo = signal<ModoDaPublicacao | null>(null);
  protected readonly formularioAberto = signal(false);
  /** O documento cujo acesso está sendo pedido, para o botão anunciar a espera. */
  protected readonly abrindo = signal<string | null>(null);
  protected readonly erroDeAbertura = signal<string | null>(null);

  protected readonly nomeDoProcesso = computed(() => {
    const processo = this.publicacoes.processo();
    return processo.estado === 'lido' ? processo.dados.nome : null;
  });

  /** O processo ainda não foi publicado: não há página pública para receber documentos. */
  protected readonly emRascunho = computed(() => {
    const processo = this.publicacoes.processo();
    return (
      processo.estado === 'lido' &&
      processo.dados.situacao.codigo === SituacaoDoProcessoSeletivoCodigo.RASCUNHO
    );
  });

  /** Publicar documento é de quem tem a permissão de publicar; as demais permissões não bastam. */
  protected readonly temPermissaoDePublicar = computed(() =>
    this.permissoes.tem(PERMISSAO.selecao.processosPublicar),
  );

  protected readonly esperaDaAbertura = ESPERA_DA_ABERTURA;
  protected readonly identificadoresDosMotivos = IDENTIFICADORES_DO_MOTIVO_DE_PUBLICAR;
  protected readonly esperaDosTipos = ESPERA_DOS_TIPOS;
  protected readonly bloqueioDePublicar = bloqueioDePublicarDocumento(
    this.publicacoes,
    this.emRascunho,
  );

  constructor() {
    this.rota.paramMap.pipe(takeUntilDestroyed()).subscribe((parametros) => {
      const id = parametros.get('id');
      if (id === null) return;
      this.formularioAberto.set(false);
      this.erroDeAbertura.set(null);
      void this.publicacoes.abrir(id);
    });
  }

  protected publicarDocumento(): void {
    if (this.bloqueioDePublicar.bloqueado()) return;
    this.modo.set({ tipo: 'avulso' });
    this.formularioAberto.set(true);
  }

  /** O formulário que um item do edital pede: publicar a primeira vez ou corrigir. */
  protected abrirFormulario(modo: ModoDaPublicacao): void {
    this.modo.set(modo);
    this.formularioAberto.set(true);
  }

  protected corrigir(ato: AtoDoProcessoDto): void {
    this.modo.set({ tipo: 'correcao', ato });
    this.formularioAberto.set(true);
  }

  /**
   * O documento foi aceito: relê a lista e os itens do edital, que mudam de situação, e leva o foco
   * ao título, que o formulário fechado deixou.
   */
  protected async aoPublicar(): Promise<void> {
    await Promise.all([this.publicacoes.recarregarAtos(), this.publicacoes.recarregarPrevistos()]);
    this.cabecalho().focar();
  }

  /** Abre o documento numa aba nova, pedindo o acesso à API no clique. */
  protected async abrir(documentoAPublicarId: string): Promise<void> {
    const processoId = this.publicacoes.processoId();
    if (processoId === null || this.abrindo() !== null) return;

    this.abrindo.set(documentoAPublicarId);
    this.erroDeAbertura.set(null);
    try {
      const desfecho = await this.abrirDocumentoDoProcesso(processoId, documentoAPublicarId);
      this.informarFalhaDeAbertura(desfecho);
    } finally {
      this.abrindo.set(null);
    }
  }

  private abrirDocumentoDoProcesso(processoId: string, documentoAPublicarId: string) {
    return abrirAcessoEmNovaAba(
      () =>
        firstValueFrom(this.api.obterAcessoDocumentoAPublicar(processoId, documentoAPublicarId)),
      () => processoId === this.publicacoes.processoId(),
    );
  }

  private informarFalhaDeAbertura(
    desfecho: Awaited<ReturnType<typeof abrirAcessoEmNovaAba>>,
  ): void {
    if (desfecho.situacao === 'bloqueada') {
      this.erroDeAbertura.set(
        'O navegador bloqueou a abertura do documento. Permita pop-ups para este endereço e tente de novo.',
      );
    } else if (desfecho.situacao === 'recusada') {
      this.erroDeAbertura.set(this.problemI18n.resolve(desfecho.problem).title);
    }
  }
}
