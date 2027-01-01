import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PaginaPorCursor } from '../../shared/pagina-por-cursor/pagina-por-cursor';
import { PERMISSOES_DAS_TELAS } from '../../acesso/permissoes-das-telas';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  abrirAcessoEmNovaAba,
  tituloDaFalha,
  ProblemI18nService,
  type CursorPagina,
  type ApiResult,
  type ProblemDetails,
  type ProgressoDoEnvio,
} from '@uniplus/shared-core/http';
import {
  ModelosDocumentoApi,
  SituacaoDoModeloDeDocumentoCodigo,
  type ArquivoDoModeloDto,
  type DadosDoModeloDeDocumento,
  type ModeloDeDocumentoDto,
  type ModelosDocumentoQuery,
} from '@uniplus/shared-data/configuracao';
import {
  EnvioDeArquivoDoModeloService,
  formatoDoArquivo,
  type DesfechoDoEnvioDoModelo,
} from './envio-de-arquivo-do-modelo.service';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { deveRotacionarIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { podeAtivar, podeRetirarArquivo } from './regras-do-modelo-de-documento';
import { EnvioPendente } from '../../shared/escrita/envio-pendente';
import { telaAberta } from '../../shared/escrita';

export interface FalhaDeArquivo {
  readonly formato: string | null;
  readonly mensagem: string;
}

export type DesfechoDoArquivo =
  | { readonly ok: true; readonly arquivo: ArquivoDoModeloDto }
  | { readonly ok: false; readonly mensagem: string };

@Injectable()
export class ModelosDocumentoStore {
  readonly envioDoCadastro = new EnvioPendente<DadosDoModeloDeDocumento>();
  readonly envioDaAtualizacao = new EnvioPendente<DadosDoModeloDeDocumento>();
  /** Uma instância por ação e modelo; o desfecho de uma encerra a pendência da contrária, salvo recusa definitiva. */
  private readonly ativacoes = new Map<string, EnvioPendente<ModeloDeDocumentoDto>>();
  private readonly inativacoes = new Map<string, EnvioPendente<string>>();
  private readonly api = inject(ModelosDocumentoApi);
  private readonly permissoes = inject(PermissoesService);
  private readonly problemas = inject(ProblemI18nService);
  private readonly notificacoes = inject(NotificationService);
  private readonly envio = inject(EnvioDeArquivoDoModeloService);
  readonly idDoModeloCriado = signal<string | null>(null);
  private readonly filtrosInternos = signal<ModelosDocumentoQuery>({});
  private paginaAtual: CursorPagina | undefined;
  private readonly pagina = new PaginaPorCursor<ModeloDeDocumentoDto>(
    (pagina) => this.api.listar({ ...this.filtrosInternos(), ...pagina }),
    inject(DestroyRef),
  );
  readonly filtros = this.filtrosInternos.asReadonly();
  readonly modelos = this.pagina.itens;
  readonly anteriorCursor = this.pagina.anterior;
  readonly problemaDaLista = this.pagina.problema;
  readonly proximoCursor = this.pagina.proximo;
  readonly modeloAberto = signal<ModeloDeDocumentoDto | null>(null);
  readonly carregando = this.pagina.carregando;
  readonly acessoNegado = signal(false);
  private readonly erroInterno = signal<ProblemDetails | null>(null);
  readonly erro = this.erroInterno.asReadonly();
  private readonly tituloInterno = signal<string | null>(null);
  readonly tituloDoErro = this.tituloInterno.asReadonly();
  readonly falhaLocal = signal<string | null>(null);
  readonly falhasDeArquivos = signal<readonly FalhaDeArquivo[]>([]);
  private readonly aberta = telaAberta();

  constructor() {
    this.envioDoCadastro.abrir('novo');
  }

  async autorizado(): Promise<boolean> {
    await this.permissoes.garantir();
    const permitido = this.temPermissao();
    this.acessoNegado.set(!permitido);
    return permitido;
  }

  limparErro(): void {
    this.erroInterno.set(null);
    this.tituloInterno.set(null);
  }

  private registrarErro(problema: ProblemDetails): void {
    this.erroInterno.set(problema);
    if (this.aberta())
      this.tituloInterno.set(tituloDaFalha(problema, this.problemas, this.notificacoes));
  }

  private temPermissao(): boolean {
    return this.permissoes.temAlguma(...PERMISSOES_DAS_TELAS['modelos-documento']);
  }

  async carregar(): Promise<void> {
    if (!(await this.autorizado()) || !this.aberta()) return;
    this.pagina.carregar(this.paginaAtual);
  }

  filtrar(campo: 'tipoDeDocumentoId' | 'situacao', valor: string): void {
    this.paginaAtual = undefined;
    this.filtrosInternos.update((filtros) => ({ ...filtros, [campo]: valor || undefined }));
    void this.carregar();
  }

  limparFiltros(): void {
    this.paginaAtual = undefined;
    this.filtrosInternos.set({});
    void this.carregar();
  }

  async proximaPagina(): Promise<void> {
    if (!(await this.autorizado())) return;
    const cursor = this.pagina.proximo();
    if (!cursor || this.carregando()) return;
    this.paginaAtual = { cursor, direction: 'next' };
    this.pagina.proxima();
  }
  async paginaAnterior(): Promise<void> {
    if (!(await this.autorizado())) return;
    const cursor = this.pagina.anterior();
    if (!cursor || this.carregando()) return;
    this.paginaAtual = { cursor, direction: 'prev' };
    this.pagina.voltar();
  }

  async abrir(id: string): Promise<boolean> {
    if (!(await this.autorizado()) || !this.aberta()) return false;
    const resposta = await firstValueFrom(this.api.obter(id));
    if (!this.aberta()) return false;
    if (resposta.ok) this.modeloAberto.set(resposta.data);
    else this.registrarErro(resposta.problem);
    return resposta.ok;
  }

  async reconsultar(id: string): Promise<void> {
    if (!this.temPermissao()) return;
    const modelo = this.modeloAberto();
    if (!modelo || modelo.id !== id) return;
    const resposta = await firstValueFrom(this.api.obter(id));
    if (resposta.ok && this.temPermissao() && this.modeloAberto() === modelo)
      this.modeloAberto.set(resposta.data);
  }

  async criar(
    dados: DadosDoModeloDeDocumento,
    arquivos: readonly File[],
    progresso: ProgressoDoEnvio,
  ): Promise<boolean> {
    if (!(await this.autorizado())) return false;
    const valores = this.envioDoCadastro.valoresDoReenvio() ?? dados;
    const resultado = await firstValueFrom(
      this.api.criar(valores, this.envioDoCadastro.contexto(valores)),
    );
    this.envioDoCadastro.concluir(resultado);
    return this.finalizarCadastro(resultado, arquivos, progresso);
  }

  private async finalizarCadastro(
    resposta: ApiResult<string | null>,
    arquivos: readonly File[],
    progresso: ProgressoDoEnvio,
  ): Promise<boolean> {
    if (!resposta.ok) return this.recusarCadastro(resposta.problem);
    const id = resposta.data || idDoCabecalho(resposta.headers.get('Location'));
    if (!id) return this.semIdentificadorDoModelo();
    this.idDoModeloCriado.set(id);
    await this.enviarArquivosCriados(id, arquivos, progresso);
    return true;
  }

  private recusarCadastro(problema: ProblemDetails): false {
    this.registrarErro(problema);
    return false;
  }

  private semIdentificadorDoModelo(): boolean {
    this.falhaLocal.set(
      'Não foi possível identificar o modelo criado. Abra-o na lista para enviar os arquivos.',
    );
    return false;
  }

  private async enviarArquivosCriados(
    id: string,
    arquivos: readonly File[],
    progresso: ProgressoDoEnvio,
  ): Promise<void> {
    if (this.aberta()) await this.abrir(id);
    this.falhasDeArquivos.set([]);
    for (const arquivo of arquivos) {
      await this.acrescentarArquivo(id, arquivo, (fase, percentual) =>
        progresso(fase, percentual, arquivo),
      );
    }
    if (this.aberta()) await this.carregar();
  }

  async acrescentarArquivo(
    id: string,
    arquivo: File,
    progresso: ProgressoDoEnvio,
  ): Promise<DesfechoDoArquivo | null> {
    if (!(await this.autorizado())) return null;
    const desfecho = await this.envio.enviar(id, arquivo, progresso);
    return this.aplicarDesfechoDoArquivo(id, arquivo, desfecho);
  }

  private async aplicarDesfechoDoArquivo(
    id: string,
    arquivo: File,
    desfecho: DesfechoDoEnvioDoModelo,
  ): Promise<DesfechoDoArquivo | null> {
    const formato = formatoDoArquivo(arquivo);
    this.falhasDeArquivos.update((falhas) => falhas.filter((falha) => falha.formato !== formato));
    if (!desfecho.ok) return this.aplicarFalhaDoArquivo(formato, desfecho);
    if (this.aberta()) await this.abrir(id);
    return desfecho;
  }

  private aplicarFalhaDoArquivo(
    formato: string | null,
    desfecho: Extract<DesfechoDoEnvioDoModelo, { readonly ok: false }>,
  ): DesfechoDoArquivo | null {
    if (!this.aberta()) return null;
    const mensagem = this.envio.textoDaFalha(desfecho);
    this.falhasDeArquivos.update((falhas) => [...falhas, { formato, mensagem }]);
    return { ok: false, mensagem };
  }

  async atualizar(id: string, dados: DadosDoModeloDeDocumento): Promise<boolean> {
    if (!(await this.autorizado())) return false;
    this.envioDaAtualizacao.abrir(id);
    const valores = this.envioDaAtualizacao.valoresDoReenvio() ?? dados;
    const resultado = await firstValueFrom(
      this.api.atualizar(id, valores, this.envioDaAtualizacao.contexto(valores)),
    );
    this.envioDaAtualizacao.concluir(resultado);
    return this.finalizarEscrita(id, resultado);
  }

  async modeloQueSeraInativado(
    modelo: ModeloDeDocumentoDto,
  ): Promise<ModeloDeDocumentoDto | null | undefined> {
    if (!(await this.autorizado()) || !podeAtivar(modelo)) return undefined;
    return this.procurarAtivoNaPagina(modelo);
  }

  private async procurarAtivoNaPagina(
    modelo: ModeloDeDocumentoDto,
  ): Promise<ModeloDeDocumentoDto | null | undefined> {
    const resultado = await firstValueFrom(this.api.listar(filtrosDosAtivos(modelo)));
    if (!resultado.ok) {
      this.registrarErro(resultado.problem);
      return undefined;
    }
    return resultado.data.find((item) => item.id !== modelo.id) ?? null;
  }

  async ativar(modelo: ModeloDeDocumentoDto): Promise<boolean> {
    if (!(await this.autorizado())) return false;
    if (!podeAtivar(modelo)) return false;
    const envio = this.ativacaoDe(modelo.id);
    envio.abrir(modelo.id);
    const resultado = await firstValueFrom(this.api.ativar(modelo.id, envio.contexto(modelo)));
    envio.concluir(resultado);
    if (resultado.ok || !deveRotacionarIdempotencyKey(resultado.problem))
      this.inativacoes.delete(modelo.id);
    return this.finalizarEscrita(modelo.id, resultado);
  }

  async inativar(id: string): Promise<boolean> {
    if (!(await this.autorizado())) return false;
    const envio = this.inativacaoDe(id);
    envio.abrir(id);
    const resultado = await firstValueFrom(this.api.inativar(id, envio.contexto(id)));
    envio.concluir(resultado);
    if (resultado.ok || !deveRotacionarIdempotencyKey(resultado.problem)) this.ativacoes.delete(id);
    return this.finalizarEscrita(id, resultado);
  }

  private ativacaoDe(id: string): EnvioPendente<ModeloDeDocumentoDto> {
    const envio = this.ativacoes.get(id) ?? new EnvioPendente<ModeloDeDocumentoDto>();
    this.ativacoes.set(id, envio);
    return envio;
  }

  private inativacaoDe(id: string): EnvioPendente<string> {
    const envio = this.inativacoes.get(id) ?? new EnvioPendente<string>();
    this.inativacoes.set(id, envio);
    return envio;
  }

  async retirarArquivo(modelo: ModeloDeDocumentoDto, arquivoId: string): Promise<boolean> {
    if (!(await this.autorizado()) || !podeRetirarArquivo(modelo)) return false;
    const resposta = await firstValueFrom(this.api.retirarArquivo(modelo.id, arquivoId));
    return this.finalizarEscrita(modelo.id, resposta);
  }

  async abrirAcesso(id: string, arquivoId: string) {
    if (!this.temPermissao()) {
      this.acessoNegado.set(true);
      return { situacao: 'abandonada' } as const;
    }
    const resultado = await abrirAcessoEmNovaAba(
      () => firstValueFrom(this.api.acessoAoArquivo(id, arquivoId)),
      () => this.modeloAberto()?.id === id && this.temPermissao(),
    );
    if (resultado.situacao === 'recusada') this.registrarErro(resultado.problem);
    return resultado;
  }

  private async finalizarEscrita(id: string, resultado: ApiResult<void>): Promise<boolean> {
    if (!resultado.ok) {
      this.registrarErro(resultado.problem);
      return false;
    }
    await this.abrir(id);
    return true;
  }
}

function idDoCabecalho(location: string | null): string | null {
  const trecho = location?.split('/').filter(Boolean).pop();
  return trecho ? decodeURIComponent(trecho) : null;
}

function filtrosDosAtivos(modelo: ModeloDeDocumentoDto): ModelosDocumentoQuery {
  return {
    tipoDeDocumentoId: modelo.tipoDeDocumento.id,
    situacao: SituacaoDoModeloDeDocumentoCodigo.ATIVO,
  };
}
