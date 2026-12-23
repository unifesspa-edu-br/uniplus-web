import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { ErrorHandler } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import axe from 'axe-core';
import type { Observable } from 'rxjs';
import { type Mock, vi } from 'vitest';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import {
  type FormularioDaConvocacaoDto,
  type PedidoDeReenvioDto,
  type ReciboDoReenvioDto,
  SituacaoDoArquivoDoCandidatoCodigo as Arquivo,
  SituacaoDoItemDoPedidoCodigo as Codigo,
} from '@uniplus/shared-data/selecao';
import { FileUploadComponent } from '@uniplus/shared-ui/components';
import { ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';

import {
  CONFIRMADO,
  DESTINO,
  respostaDoArmazenamento,
} from '../../formulario/envio-de-documentos-da-inscricao.testing';
import { ENVIADO_EM, CenarioDaConvocacao, PEDIDO, formularioAberto } from '../convocacao.testing';
import {
  arquivoNaSituacao,
  documentoPedido,
  documentosDaFase,
  pdf,
} from '../documentos-da-convocacao.testing';
import { CONVOCACAO_DOS_PEDIDOS, URL_DOS_PEDIDOS, umItem } from './pedidos-de-reenvio.testing';
import { PedidosDeReenvioPage } from './pedidos-de-reenvio.page';

type Documento = Parameters<typeof documentosDaFase>[number];

/** O documento do formulário a que o item de teste se refere. */
export function documentoDoItem(ajustes: Partial<Documento> = {}): Documento {
  return documentoPedido(umItem().nome, { exigenciaId: 'exigencia-1', ...ajustes });
}

/** Um arquivo anexado depois do último envio e ainda não reenviado. */
export function arquivoNovo(situacao = Arquivo.VERIFICADO): Documento['arquivos'][number] {
  return { ...arquivoNaSituacao(situacao), daCorrecaoPendente: true };
}

export const COM_ARQUIVO = documentoDoItem({ arquivos: [arquivoNovo()] });

/** O formulário aberto na revisão dada, com os documentos dados; sem eles, só o do item de teste. */
export function abertoNaRevisao(
  revisao: number,
  ...documentos: Documento[]
): FormularioDaConvocacaoDto {
  const pedidos = documentos.length > 0 ? documentos : [documentoDoItem()];
  return formularioAberto({
    documentos: documentosDaFase(...pedidos),
    eTag: `"revisao-${revisao}"`,
  });
}

export function reciboDoReenvio(
  itens: readonly string[],
  numeroDoComprovante?: number,
): ReciboDoReenvioDto {
  const codigo = numeroDoComprovante ? Codigo.REENVIADO : Codigo.EM_VERIFICACAO;
  const situacao = { codigo, rotulo: 'Rótulo da API' };
  return {
    pedidoId: 'pedido-1',
    formularioCodigo: 'HABILITACAO',
    numeroInscricao: '2027000123',
    recebidoEm: ENVIADO_EM,
    ...(numeroDoComprovante ? { numeroDoComprovante } : {}),
    itens: itens.map((itemDoPedidoId) => ({ itemDoPedidoId, situacao })),
  };
}

export function textoDe(elemento: Element | null | undefined): string {
  return elemento?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

/** A página dos pedidos com o armazenamento simulado e o relógio controlado. */
export class PaginaDeReenvio {
  readonly cenario = new CenarioDaConvocacao();
  readonly erros = { handleError: vi.fn() };
  readonly armazenamento: { enviar: Mock<() => Observable<unknown>> } = {
    enviar: vi.fn(() => respostaDoArmazenamento()),
  };
  private readonly fixture: ComponentFixture<PedidosDeReenvioPage>;
  readonly tela: HTMLElement;

  constructor() {
    ligarRelogioControlado();
    TestBed.configureTestingModule({
      providers: [
        ...this.cenario.provedores(),
        provideRouter([]),
        { provide: ErrorHandler, useValue: this.erros },
        { provide: SignedUploadClient, useValue: this.armazenamento },
      ],
    });
    this.fixture = this.criar();
    this.tela = this.fixture.nativeElement as HTMLElement;
    document.body.append(this.tela);
  }

  static async abrir(
    pedidos: readonly PedidoDeReenvioDto[],
    aberto = abertoNaRevisao(1),
  ): Promise<PaginaDeReenvio> {
    const pagina = new PaginaDeReenvio();
    await pagina.assentar();
    await pagina.receberPedidos(...pedidos);
    await pagina.atender(pagina.leituraDoFormulario(), aberto);
    await pagina.atender(pagina.cenario.pedidoDaLista(), [...pagina.cenario.convocacoes]);
    return pagina;
  }

  encerrar(): void {
    this.fixture.destroy();
    this.tela.remove();
    this.cenario.conferirPedidos();
    vi.useRealTimers();
    vi.restoreAllMocks();
  }

  get pagina(): PedidosDeReenvioPage {
    return this.fixture.componentInstance;
  }

  /** Deixa a tela reagir ao que já chegou; com espera, avança também o relógio. */
  async assentar(milissegundos = 0): Promise<void> {
    this.fixture.detectChanges();
    await passarOTempo(milissegundos);
    this.fixture.detectChanges();
  }

  async atender(pedido: TestRequest, ...resposta: Parameters<TestRequest['flush']>): Promise<void> {
    pedido.flush(...resposta);
    await this.assentar();
  }

  async cairARede(pedido: TestRequest): Promise<void> {
    pedido.error(new ProgressEvent('error'));
    await this.assentar();
  }

  leituraDosPedidos(): TestRequest {
    return this.http.expectOne(URL_DOS_PEDIDOS);
  }

  receberPedidos(...pedidos: PedidoDeReenvioDto[]): Promise<void> {
    return this.atender(this.leituraDosPedidos(), pedidos);
  }

  leituraDoFormulario(codigo = PEDIDO.formularioCodigo): TestRequest {
    return this.http.expectOne({ method: 'GET', url: this.urlDoFormulario(codigo) });
  }

  /** Cada formulário lido pede também a lista de convocações. */
  responderListas(): void {
    this.http
      .match(URL_DOS_PEDIDOS.replace(`/${PEDIDO.convocacaoId}/pedidos-de-reenvio`, ''))
      .filter((pedido) => !pedido.cancelled)
      .forEach((pedido) => pedido.flush([...this.cenario.convocacoes]));
  }

  semPedido(url: string): void {
    this.http.expectNone(url);
  }

  semLeituraDoFormulario(): void {
    this.http.expectNone(this.urlDoFormulario(PEDIDO.formularioCodigo));
  }

  pedidoDeReenvio(pedidoId = 'pedido-1'): TestRequest {
    return this.http.expectOne({ method: 'POST', url: `${URL_DOS_PEDIDOS}/${pedidoId}/envio` });
  }

  semPedidoDeReenvio(pedidoId = 'pedido-1'): void {
    this.http.expectNone(`${URL_DOS_PEDIDOS}/${pedidoId}/envio`);
  }

  /** Responde às duas leituras que seguem cada arquivo e cada reenvio. */
  async relerTudo(
    pedidos: readonly PedidoDeReenvioDto[],
    aberto: FormularioDaConvocacaoDto,
  ): Promise<void> {
    await this.receberPedidos(...pedidos);
    await this.atender(this.leituraDoFormulario(), aberto);
  }

  async escolherArquivo(nome = umItem().nome): Promise<void> {
    const zona = this.fixture.debugElement
      .queryAll(By.directive(FileUploadComponent))
      .find((z) => z.componentInstance.fieldLabel() === `Enviar ${nome}`);
    if (!zona) throw new Error(`O documento «${nome}» não pode ser enviado agora`);
    zona.componentInstance.onDrop([pdf()]);
    await this.assentar();
  }

  inicioDoArquivo(): TestRequest {
    return this.http.expectOne(`${this.urlDosDocumentos}/envios`);
  }

  confirmacaoDoArquivo(): TestRequest {
    return this.http.expectOne(`${this.urlDosDocumentos}/envios/${DESTINO.arquivoId}/confirmacao`);
  }

  /** Leva o arquivo até a confirmação; faltam as duas leituras que a seguem. */
  async anexar(nome?: string): Promise<void> {
    await this.escolherArquivo(nome);
    await this.atender(this.inicioDoArquivo(), DESTINO);
    await this.atender(this.confirmacaoDoArquivo(), CONFIRMADO);
  }

  textos(seletor: string): string[] {
    return [...this.tela.querySelectorAll(seletor)].map(textoDe);
  }

  texto(seletor: string): string {
    return textoDe(this.tela.querySelector(seletor));
  }

  botao(nome: string, dentro: Element = this.tela): HTMLButtonElement | undefined {
    return [...dentro.querySelectorAll('button')].find((b) => textoDe(b) === nome);
  }

  bloco(indice = 0): HTMLElement {
    return this.tela.querySelectorAll<HTMLElement>('ptl-pedido-de-reenvio')[indice];
  }

  /** Os botões de reenviar que estão na tela, um por pedido que ainda se pode reenviar. */
  botoesDeReenviar(dentro: Element = this.tela): HTMLButtonElement[] {
    return [...dentro.querySelectorAll('button')].filter((botao) =>
      textoDe(botao).startsWith('Reenviar os itens deste pedido'),
    );
  }

  reenviar(indice = 0): HTMLButtonElement {
    const [botao] = this.botoesDeReenviar(this.bloco(indice));
    if (!botao) throw new Error('O pedido não tem o botão de reenviar');
    return botao;
  }

  /** Por que o botão de reenviar está indisponível; vazio quando ele está disponível. */
  motivo(indice = 0): string {
    const id = this.reenviar(indice).getAttribute('aria-describedby');
    return id ? textoDe(document.getElementById(id)) : '';
  }

  async clicar(botao: HTMLElement | undefined): Promise<void> {
    if (!botao) throw new Error('O botão não está na tela');
    botao.focus();
    botao.click();
    await this.assentar();
  }

  /** As regras de acessibilidade que a tela viola; a conferência só termina com o relógio real. */
  async violacoes(): Promise<string[]> {
    vi.useRealTimers();
    const { violations } = await axe.run(this.tela);
    ligarRelogioControlado();
    return violations.map((violacao) => violacao.id);
  }

  get anuncio(): string {
    return this.texto('ui-regiao-de-aviso');
  }

  private criar(): ComponentFixture<PedidosDeReenvioPage> {
    const fixture = TestBed.createComponent(PedidosDeReenvioPage);
    fixture.componentRef.setInput('processoId', CONVOCACAO_DOS_PEDIDOS.processoSeletivoId);
    fixture.componentRef.setInput('convocacaoId', CONVOCACAO_DOS_PEDIDOS.convocacaoId);
    return fixture;
  }

  private urlDoFormulario(codigo: string): string {
    return URL_DOS_PEDIDOS.replace('pedidos-de-reenvio', `formularios/${codigo}`);
  }

  private get urlDosDocumentos(): string {
    return `${this.urlDoFormulario(PEDIDO.formularioCodigo)}/documentos`;
  }

  private get http(): HttpTestingController {
    return TestBed.inject(HttpTestingController);
  }
}
