import {
  DestroyRef,
  Injectable,
  computed,
  effect,
  inject,
  signal,
  type Signal,
} from '@angular/core';
import { isApiOk, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  DocumentoDoResultadoApi,
  ExigenciaDoCalculoCodigo,
  FormatoDeDocumentoCodigo,
  type DocumentoDoResultadoDto,
  type ImpedimentosDaPublicacaoDto,
  type ItemDoResultado,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import { LeiturasEmOrdem } from '../../leitura';
import type { ModoDaPublicacao } from '../modo-da-publicacao';
import { geraDocumento } from './situacao-do-resultado.service';

type EstadoDaLeitura = 'lendo' | 'falhou' | 'sem documento do sistema' | 'com documento';

function primeiraPublicacaoDeClassificacao(
  modo: ModoDaPublicacao | null,
): modo is Extract<ModoDaPublicacao, { tipo: 'previsto' }> {
  return modo?.tipo === 'previsto' && !modo.corrigido && modo.item.decideClassificacao;
}

function motivoDaAusencia(dados: ImpedimentosDaPublicacaoDto): string {
  return dados.exigencia.codigo === ExigenciaDoCalculoCodigo.CONFIGURACAO_INCOMPLETA
    ? 'A configuração do cálculo está incompleta.'
    : 'O documento do resultado ainda não foi gerado.';
}

function recusaExigeReleitura(problema: ProblemDetails): boolean {
  const prefixo = 'uniplus.selecao.documento_do_resultado.';
  const codigos = [
    'documento_desatualizado',
    'arquivo_assinado_substituido',
    'arquivo_apagado',
    'arquivo_informado_invalido',
    'documento_nao_gerado',
    'lista_nao_se_aplica',
    'resultado_ja_publicado',
    'sem_arquivo_assinado',
  ];
  const recebidos = [problema.code, ...(problema.errors ?? []).map((erro) => erro.code)];
  return recebidos.some((codigo) => codigos.some((sufixo) => codigo === prefixo + sufixo));
}

@Injectable()
export class LeituraParaPublicar {
  private readonly api = inject(DocumentoDoResultadoApi);
  private readonly leituras = new LeiturasEmOrdem();
  private readonly estadoAtual = signal<EstadoDaLeitura>('sem documento do sistema');
  private readonly mensagensAtuais = signal<readonly string[]>([]);
  private readonly documentoAtual = signal<DocumentoDoResultadoDto | null>(null);
  private readonly orientacaoAtual = signal(true);
  private readonly motivoDaExigencia = signal<string | null>(null);
  private itemAtual: ItemDoResultado | null = null;
  private readonly decisaoDoAssinante = signal<{
    processoId: string;
    produtoId: string;
    mostrar: boolean;
  } | null>(null);

  readonly estado = this.estadoAtual.asReadonly();
  readonly motivo = computed(() => {
    if (this.estadoAtual() === 'lendo') return 'Lendo a lista gerada.';
    if (this.estadoAtual() === 'falhou') return 'Não foi possível ler a lista gerada.';
    return this.motivoDaExigencia();
  });
  readonly impedimentos = this.mensagensAtuais.asReadonly();
  readonly documento = this.documentoAtual.asReadonly();
  readonly documentoId = computed(() => this.documentoAtual()?.id ?? null);
  readonly assinados = computed(() =>
    (this.documentoAtual()?.arquivos ?? [])
      .filter((arquivo) => arquivo.formato.codigo === FormatoDeDocumentoCodigo.PDF)
      .map((arquivo) => ({
        arquivoId: arquivo.id,
        assinadoId: arquivo.assinadoConfirmado?.id ?? null,
      })),
  );
  readonly documentoParaPublicar = computed(() => {
    const documento = this.documentoAtual();
    return this.estadoAtual() === 'com documento' && documento
      ? { id: documento.id, arquivos: this.assinados() }
      : null;
  });
  readonly mostrarOrientacao = this.orientacaoAtual.asReadonly();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.leituras.descartar());
  }

  acompanhar(
    aberto: Signal<boolean>,
    modoAtual: Signal<ModoDaPublicacao | null>,
    processoId: Signal<string>,
  ): void {
    effect((aoLimpar) => {
      const modo = modoAtual();
      if (!aberto() || !primeiraPublicacaoDeClassificacao(modo)) {
        this.fechar();
        return;
      }
      void this.abrir({ processoSeletivoId: processoId(), produtoId: modo.item.id });
      aoLimpar(() => this.fechar());
    });
  }

  readonly exigeLeitura = primeiraPublicacaoDeClassificacao;

  mostrarAssinante(processoId: string, modo: ModoDaPublicacao | null): boolean {
    if (!primeiraPublicacaoDeClassificacao(modo)) return true;
    const decisao = this.decisaoDoAssinante();
    return (
      decisao?.processoId === processoId && decisao.produtoId === modo.item.id && decisao.mostrar
    );
  }

  fechar(): void {
    this.leituras.descartar();
    this.itemAtual = null;
    this.decisaoDoAssinante.set(null);
    this.limpar();
    this.estadoAtual.set('sem documento do sistema');
  }

  async abrir(item: ItemDoResultado): Promise<void> {
    this.itemAtual = item;
    const aindaVale = this.leituras.iniciar();
    this.limpar();
    this.estadoAtual.set('lendo');
    const resposta = await firstValueFrom(this.api.consultarImpedimentos(item));
    if (!aindaVale()) return;
    if (!isApiOk(resposta)) return this.falhar(resposta.problem);
    await this.receberImpedimentos(item, resposta.data, aindaVale);
  }

  reler(): void {
    if (this.itemAtual) void this.abrir(this.itemAtual);
  }

  relerSeDesatualizado(problema: ProblemDetails): void {
    if (recusaExigeReleitura(problema)) this.reler();
  }

  private async receberImpedimentos(
    item: ItemDoResultado,
    dados: ImpedimentosDaPublicacaoDto,
    aindaVale: () => boolean,
  ): Promise<void> {
    this.mensagensAtuais.set((dados.impedimentosDaPrimeiraPublicacao ?? []).map((i) => i.mensagem));
    this.orientacaoAtual.set(geraDocumento(dados));
    if (!geraDocumento(dados) || !dados.documento) {
      this.receberAusenciaDeDocumento(item, dados);
      return;
    }
    await this.lerDocumento(item, dados.documento.id, aindaVale);
  }

  private receberAusenciaDeDocumento(
    item: ItemDoResultado,
    dados: ImpedimentosDaPublicacaoDto,
  ): void {
    if (dados.exigencia.codigo === ExigenciaDoCalculoCodigo.SEM_CALCULO_NO_SISTEMA) {
      this.confirmarDecisao(item, 'sem documento do sistema');
    } else {
      this.decisaoDoAssinante.set(null);
      this.motivoDaExigencia.set(motivoDaAusencia(dados));
      this.estadoAtual.set('sem documento do sistema');
    }
  }

  private async lerDocumento(
    item: ItemDoResultado,
    id: string,
    aindaVale: () => boolean,
  ): Promise<void> {
    const resposta = await firstValueFrom(this.api.consultar(item, id));
    if (!aindaVale()) return;
    if (!isApiOk(resposta)) return this.falhar(resposta.problem);
    this.documentoAtual.set(resposta.data);
    this.confirmarDecisao(item, 'com documento');
  }

  private confirmarDecisao(
    item: ItemDoResultado,
    estado: 'com documento' | 'sem documento do sistema',
  ): void {
    this.decisaoDoAssinante.set({
      processoId: item.processoSeletivoId,
      produtoId: item.produtoId,
      mostrar: estado === 'sem documento do sistema',
    });
    this.estadoAtual.set(estado);
  }

  private falhar(problema: ProblemDetails): void {
    if (problema.status === 401 || problema.status === 403) this.decisaoDoAssinante.set(null);
    this.limpar();
    this.estadoAtual.set('falhou');
  }

  private limpar(): void {
    this.motivoDaExigencia.set(null);
    this.mensagensAtuais.set([]);
    this.documentoAtual.set(null);
    this.orientacaoAtual.set(true);
  }
}
