import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type {
  DocumentoAceitoNoRecursoDto,
  DocumentoDoRecursoDto,
  DocumentoNaoAceitoNoRecursoDto,
  DecisaoContestadaDto,
} from '@uniplus/shared-data/selecao';
import {
  EnvioDoDocumentoComponent,
  campoDaExigencia,
  type ArquivoEnviado,
  type ErroDoServidor,
} from '@uniplus/shared-inscricao/formulario';
import type { EnvioDeArquivos } from '../formulario/envio-de-arquivos';
import { atualizarArquivo } from './verificacao-dos-anexos';

@Component({
  selector: 'ptl-documentos-do-recurso',
  imports: [EnvioDoDocumentoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './documentos-do-recurso.component.html',
})
export class DocumentosDoRecursoComponent {
  readonly resultados = input<ReadonlyMap<string, DocumentoDoRecursoDto>>(new Map());
  readonly arquivosVisiveis = computed(() => [
    ...this.documentosAceitos().flatMap((documento) => this.arquivos(documento.exigenciaId)),
    ...this.documentosNaoAceitos().flatMap((documento) => this.arquivosNaoAceitos(documento)),
  ]);
  readonly documentosAceitos = input.required<readonly DocumentoAceitoNoRecursoDto[]>();
  readonly documentosNaoAceitos = input<readonly DocumentoNaoAceitoNoRecursoDto[]>([]);
  readonly documentos = input.required<readonly DocumentoDoRecursoDto[]>();
  readonly envio = input.required<EnvioDeArquivos>();
  readonly podeEnviar = input(true);
  readonly decisoes = input<readonly DecisaoContestadaDto[]>([]);
  readonly errosDoServidor = input<readonly Pick<ErroDoServidor, 'campo' | 'mensagem'>[]>([]);

  protected erroDoDocumento(exigenciaId: string, ocorrenciaId: string | null): string | null {
    const campo = campoDaExigencia(exigenciaId, ocorrenciaId);
    const campoDaExigenciaInteira = campoDaExigencia(exigenciaId, null);
    return (
      this.errosDoServidor()
        .filter((erro) => erro.campo === campo || erro.campo === campoDaExigenciaInteira)
        .map((erro) => erro.mensagem)
        .join(' ') || null
    );
  }

  protected chave(documento: DocumentoNaoAceitoNoRecursoDto): string {
    return campoDaExigencia(documento.exigenciaId, documento.ocorrenciaId);
  }

  protected obrigatorio(documento: DocumentoNaoAceitoNoRecursoDto): boolean {
    return this.decisoes().some((decisao) => decisao.tipoDeDecisao === documento.decisao.codigo);
  }

  protected formatos(documento: DocumentoAceitoNoRecursoDto | DocumentoNaoAceitoNoRecursoDto) {
    return { qualquer: false, lista: documento.formatosAceitos.map((formato) => formato.codigo) };
  }

  protected arquivosNaoAceitos(
    documento: DocumentoNaoAceitoNoRecursoDto,
  ): readonly ArquivoEnviado[] {
    const chave = this.chave(documento);
    const idsDoServidor = new Set(documento.arquivos.map((d) => d.arquivoId));
    const anteriores = documento.arquivos
      .filter((d) => !d.retirado && this.envio().alteracoes().get(d.arquivoId)?.tipo !== 'RETIRADO')
      .map((d) => ({ ...arquivoDoRecurso(d), chave }));
    return [
      ...anteriores,
      ...this.envio()
        .arquivos()
        .filter((a) => a.chave === chave && !idsDoServidor.has(a.arquivoId)),
    ].map((arquivo) => atualizarArquivo(arquivo, this.resultados()));
  }

  protected arquivos(exigenciaId: string): readonly ArquivoEnviado[] {
    const envio = this.envio();
    const idsDoServidor = new Set(this.documentos().map((d) => d.arquivoId));
    const anteriores = this.documentos()
      .filter((d) => d.exigenciaId === exigenciaId && !d.ocorrenciaId && !d.retirado)
      .filter((d) => envio.alteracoes().get(d.arquivoId)?.tipo !== 'RETIRADO')
      .map(arquivoDoRecurso);
    return [
      ...anteriores,
      ...envio.arquivos().filter((a) => a.chave === exigenciaId && !idsDoServidor.has(a.arquivoId)),
    ].map((arquivo) => atualizarArquivo(arquivo, this.resultados()));
  }
}

function arquivoDoRecurso(documento: DocumentoDoRecursoDto): ArquivoEnviado {
  return {
    ...documento,
    situacao: documento.situacao.codigo,
    apresentacaoId: documento.arquivoId,
    chave: documento.exigenciaId,
    acoes: { podeRemover: documento.podeRetirar },
    retiradoNaCorrecaoPendente: documento.retirado,
    daCorrecaoPendente: false,
  };
}
