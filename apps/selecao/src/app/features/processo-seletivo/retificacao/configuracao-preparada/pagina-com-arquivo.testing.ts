import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { EscolhaDeDocumentoComponent } from '../../importacao-de-documento/escolha-de-documento.component';
import { PublicacaoDaRetificacao } from '../publicacao-da-retificacao';
import {
  PROCESSO_ID,
  iniciarPagina,
  montarPagina,
  responderLeitura,
  rotaDoProcesso,
  tick,
  semVocabulariosDaRegraNaPaginaDeRetificacao,
} from '../retificacao.testing';
import { catalogosDosNomes } from './catalogos-dos-nomes.testing';

const ATO = {
  motivo: 'Correção da habilitação',
  ato: {
    tipoAtoCodigo: 'EDITAL_RETIFICACAO',
    orgao: 'Reitoria',
    serie: '1',
    ano: '2027',
    dataDoAto: { texto: '2027-01-15', incompleta: false },
    assinante: 'Reitoria',
  },
};
const EDITAL = {
  id: 'edital',
  nome: 'Edital',
  nomeArquivo: 'edital.pdf',
  progress: 100,
  fase: 'confirmado',
  documentoAPublicarId: 'documento',
} as const;

/** A página de retificação aberta na versão publicada, pronta para receber o arquivo. */
export async function abrirPaginaParaOArquivo(
  publicado: DocumentoDaConfiguracao,
  nomes?: Parameters<typeof catalogosDosNomes>[0],
): Promise<PaginaComArquivo> {
  montarPagina(catalogosDosNomes(nomes));
  semVocabulariosDaRegraNaPaginaDeRetificacao();
  const pagina = new PaginaComArquivo();
  responderLeitura(pagina.http, PROCESSO_ID, publicado);
  await pagina.atualizar();
  return pagina;
}

export class PaginaComArquivo {
  readonly http = TestBed.inject(HttpTestingController);
  private readonly fixture = iniciarPagina(false);
  readonly tela = this.fixture.nativeElement as HTMLElement;
  readonly publicacao = this.fixture.debugElement.injector.get(PublicacaoDaRetificacao);

  async atualizar(): Promise<void> {
    for (let vez = 0; vez < 2; vez++) {
      await tick();
      this.fixture.detectChanges();
    }
  }

  async carregar(arquivo: DocumentoDaConfiguracao): Promise<void> {
    const escolha = this.fixture.debugElement.query(By.directive(EscolhaDeDocumentoComponent))
      .componentInstance as EscolhaDeDocumentoComponent;
    escolha.iniciada.emit();
    escolha.lido.emit(JSON.stringify(arquivo));
    await this.atualizar();
  }

  async preencherAtoEEdital(): Promise<void> {
    this.publicacao.ato.formulario.patchValue(ATO);
    this.publicacao.arquivos.edital.arquivos.set([EDITAL]);
    await this.atualizar();
  }

  botao(texto: string): HTMLButtonElement | undefined {
    return [...this.tela.querySelectorAll('button')].find((item) =>
      item.textContent?.includes(texto),
    );
  }

  async clicar(texto: string): Promise<void> {
    this.botao(texto)?.click();
    this.fixture.detectChanges();
    await this.atualizar();
  }

  /** Os pedidos de conferência ainda sem resposta. */
  conferencias() {
    return this.http.match(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes/analise`);
  }

  async responderConferencia(corpo: object, status = 200): Promise<void> {
    const [conferencia] = this.conferencias();
    conferencia.flush(corpo, {
      status,
      statusText: 'Resposta',
      headers: status === 200 ? {} : { 'Content-Type': 'application/problem+json' },
    });
    await this.atualizar();
  }
}

export const falhaDaApi = (status: number, errors: readonly object[] = []) => ({
  type: 'about:blank',
  title: 'Falha',
  detail: 'Detalhe',
  code: 'uniplus.falha',
  traceId: '',
  status,
  errors,
});
