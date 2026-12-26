import type { HttpRequest } from '@angular/common/http';
import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { type Observable, Subject } from 'rxjs';
import { type Mock, vi } from 'vitest';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import {
  BlocoSistemaCodigo,
  type DocumentosDaInscricaoDto,
  type FormularioApresentadoDoProcessoDto,
  type FormularioDaConvocacaoDto,
  SituacaoDoArquivoDoCandidatoCodigo,
  SituacaoDoDocumentoCodigo,
  TipoPaginaFormularioCodigo,
} from '@uniplus/shared-data/selecao';
import { FileUploadComponent } from '@uniplus/shared-ui/components';
import { ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';

import { ESPERA_DA_CONSULTA_MS } from '../formulario/consulta-da-avaliacao';
import {
  CONFIRMADO,
  DESTINO,
  respostaDoArmazenamento,
} from '../formulario/envio-de-documentos-da-inscricao.testing';
import { comFormulario, comoEnum } from '../formulario/inscricao-do-candidato.testing';
import { CONVOCACAO, OUTRA_CONVOCACAO, PEDIDO } from './convocacao.testing';
import {
  COM_FAMILIA,
  PaginaDaConvocacao,
  abertoComFamilia,
  semEspacos,
} from './formulario-da-convocacao.page.testing';

type Documento = DocumentosDaInscricaoDto['fases'][number]['documentos'][number];
type Arquivo = Documento['arquivos'][number];

export const LAUDO = 'Laudo médico';
export const RENDA = 'Comprovante de renda';

/** A habilitação com a seção de documentos logo depois dos dados pessoais. */
export const COM_DOCUMENTOS: FormularioApresentadoDoProcessoDto = {
  ...comFormulario(COM_FAMILIA, { paginas: paginasComDocumentos() }),
  faseId: 'fase-da-habilitacao',
};

function paginasComDocumentos(): FormularioApresentadoDoProcessoDto['formulario']['paginas'] {
  const [dados, ...demais] = COM_FAMILIA.formulario.paginas;
  const documentos: typeof dados = {
    codigo: 'DOCUMENTOS',
    codigoNasRegras: null,
    ordem: 1,
    tipo: comoEnum(TipoPaginaFormularioCodigo.BLOCO),
    bloco: comoEnum(BlocoSistemaCodigo.COMPROVACAO_DOCUMENTAL),
    apresentacao: { titulo: 'Documentos', descricao: null, aviso: null },
  };
  return [dados, documentos, ...demais.map((p) => ({ ...p, ordem: p.ordem + 1 }))];
}

/** O ajuste do documento que a API já dá por atendido, que não impede o envio. */
export const ATENDIDO = {
  situacao: { codigo: SituacaoDoDocumentoCodigo.SATISFEITA, rotulo: 'Atendido' },
};

/** Um arquivo como a API o devolve, na situação dada. */
export function arquivoNaSituacao(
  codigo: SituacaoDoArquivoDoCandidatoCodigo,
  mensagem: string | null = null,
): Arquivo {
  return { ...CONFIRMADO, situacao: comoEnum(codigo), mensagem };
}

const PEDIDO_EM_PDF: Omit<Documento, 'exigenciaId' | 'nome'> = {
  tipoDocumentoCodigo: 'DOCUMENTO',
  obrigatorio: true,
  dispensadoPeloGrupo: false,
  formularioCodigo: 'HABILITACAO',
  acoes: { podeEnviarArquivo: true },
  etapaId: null,
  formatos: { qualquer: true, lista: null },
  modelo: null,
  situacao: { codigo: SituacaoDoDocumentoCodigo.PENDENTE, rotulo: 'Pendente' },
  grupoCodigo: null,
  ocorrenciaId: null,
  grupos: [],
  grupoDoFormularioParaRepeticao: null,
  formatosAceitos: [{ codigo: 'PDF' as never, rotulo: 'PDF' }],
  tamanhoMaximoBytes: 2 * 1024 * 1024,
  quantidadeMinima: 1,
  arquivos: [],
};

export function documentoPedido(nome: string, ajustes: Partial<Documento> = {}): Documento {
  return { ...PEDIDO_EM_PDF, exigenciaId: `exigencia-${nome}`, nome, ...ajustes };
}

export function documentosDaFase(...documentos: Documento[]): DocumentosDaInscricaoDto {
  const fase = { faseId: 'fase-da-habilitacao', codigo: 'HABILITACAO', ordem: 1, pendencias: [] };
  return { fases: [{ ...fase, documentos }] };
}

/** O formulário com a seção de documentos, na revisão dada; sem ajuste, pede só o laudo. */
export function abertoComDocumentos(
  revisao: number,
  ajustes: Partial<FormularioDaConvocacaoDto> = {},
): FormularioDaConvocacaoDto {
  return abertoComFamilia(revisao, {
    formulario: COM_DOCUMENTOS,
    documentos: documentosDaFase(documentoPedido(LAUDO)),
    ...ajustes,
  });
}

const FORMULARIO = `/inscricao/convocacoes/${PEDIDO.convocacaoId}/formularios/HABILITACAO`;

/** A página com a seção de documentos, o armazenamento simulado e o relógio controlado. */
export class PaginaComDocumentos extends PaginaDaConvocacao {
  static readonly armazenamento: { enviar: Mock<() => Observable<unknown>> } = { enviar: vi.fn() };

  static abrir(
    aberto = abertoComDocumentos(1),
    convocacoes = [CONVOCACAO, OUTRA_CONVOCACAO],
  ): Promise<PaginaComDocumentos> {
    ligarRelogioControlado();
    PaginaComDocumentos.armazenamento.enviar.mockReset().mockReturnValue(respostaDoArmazenamento());
    TestBed.configureTestingModule({
      providers: [{ provide: SignedUploadClient, useValue: PaginaComDocumentos.armazenamento }],
    });
    const pagina = new PaginaComDocumentos();
    pagina.cenario.convocacoes = convocacoes;
    return pagina.comecar(aberto);
  }

  private async comecar(aberto: FormularioDaConvocacaoDto): Promise<this> {
    this.abrir(aberto);
    await this.assentar();
    return this;
  }

  override encerrar(): void {
    super.encerrar();
    vi.useRealTimers();
  }

  /** Deixa a tela reagir ao que já chegou; com espera, avança também o relógio. */
  async assentar(milissegundos = 0): Promise<void> {
    this.fixture.detectChanges();
    await passarOTempo(milissegundos);
    this.fixture.detectChanges();
  }

  async irAosDocumentos(): Promise<void> {
    this.irAoPasso('Documentos');
    await this.assentar();
  }

  incluirPessoa(): void {
    const botao = [...this.tela.querySelectorAll('button')].find((b) =>
      semEspacos(b).startsWith('Acrescentar'),
    );
    if (!botao) throw new Error('O botão de incluir pessoa não foi encontrado');
    botao.click();
    this.fixture.detectChanges();
  }

  /** O bloco de envio de um documento, pelo nome dele. */
  documento(nome: string): HTMLElement | undefined {
    return [...this.tela.querySelectorAll<HTMLElement>('insc-envio-do-documento')].find((d) =>
      semEspacos(d).includes(nome),
    );
  }

  /** Os nomes dos documentos que a pessoa pode enviar, na ordem da tela. */
  documentos(): readonly string[] {
    return [...this.tela.querySelectorAll('insc-envio-do-documento ui-file-upload label')].map(
      (rotulo) => semEspacos(rotulo).replace(/^Enviar /, ''),
    );
  }

  async anexar(nome = LAUDO, arquivo = pdf()): Promise<void> {
    const envio = this.fixture.debugElement
      .queryAll(By.directive(FileUploadComponent))
      .find((zona) => zona.componentInstance.fieldLabel() === `Enviar ${nome}`);
    if (!envio) throw new Error(`O documento «${nome}» não pode ser enviado agora`);
    envio.componentInstance.onDrop([arquivo]);
    await this.assentar();
  }

  /** O pedido que saiu para o caminho dado, a partir do formulário da convocação. */
  pedidoA(method: string, caminho: string): TestRequest {
    return this.http.expectOne(
      (pedido: HttpRequest<unknown>) =>
        pedido.method === method && pedido.url.endsWith(`${FORMULARIO}${caminho}`),
    );
  }

  pedidoDeAcesso(arquivoId: string): TestRequest {
    return this.http.expectOne((pedido) =>
      pedido.url.endsWith(`/inscricao/documentos/arquivos/${arquivoId}/acesso`),
    );
  }

  async atender(pedido: TestRequest, ...resposta: Parameters<TestRequest['flush']>): Promise<void> {
    pedido.flush(...resposta);
    await this.assentar();
  }

  aceitarInicio(): Promise<void> {
    return this.atender(this.pedidoA('POST', '/documentos/envios'), DESTINO);
  }

  aceitarConfirmacao(): Promise<void> {
    const pedido = this.pedidoA('POST', `/documentos/envios/${DESTINO.arquivoId}/confirmacao`);
    return this.atender(pedido, CONFIRMADO);
  }

  /** Atende a releitura que segue cada envio ou remoção. */
  reler(aberto: FormularioDaConvocacaoDto): Promise<void> {
    return this.atender(this.pedidoA('GET', ''), aberto);
  }

  /** Passa a espera da prévia e devolve o pedido que saiu. */
  async pedidoDaPrevia(espera = ESPERA_DA_CONSULTA_MS): Promise<TestRequest> {
    await this.assentar(espera);
    return this.pedidoA('POST', '/avaliacoes');
  }

  /** O armazenamento que só responde quando o teste emite. */
  armazenamentoSuspenso(): Subject<unknown> {
    const resposta = new Subject<unknown>();
    PaginaComDocumentos.armazenamento.enviar.mockReturnValue(resposta);
    return resposta;
  }

  botaoDoDocumento(nome: string, acao: string): HTMLButtonElement | undefined {
    return [...(this.documento(nome)?.querySelectorAll('button') ?? [])].find(
      (b) => semEspacos(b) === acao,
    );
  }

  private get http(): HttpTestingController {
    return TestBed.inject(HttpTestingController);
  }
}

export function pdf(nome = 'laudo.pdf'): File {
  return new File(['%PDF-1.7'], nome, { type: 'application/pdf' });
}
