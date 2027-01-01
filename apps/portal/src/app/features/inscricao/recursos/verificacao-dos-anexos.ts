import { DestroyRef, Injectable, inject, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, finalize } from 'rxjs';
import type { ApiResult } from '@uniplus/shared-core/http';
import {
  RecursosDaInscricaoApi,
  SituacaoDoArquivoDoCandidatoCodigo,
  type DocumentoDoRecursoDto,
  type FormularioDoRecursoDto,
  type IdentificacaoDoRecurso,
} from '@uniplus/shared-data/selecao';
import type { ArquivoEnviado } from '@uniplus/shared-inscricao/formulario';
import { VerificacaoComAAbaVisivel } from '../formulario/verificacao-com-a-aba-visivel';

/** O recurso que a tela acompanha: de onde vêm os dados e o que fazer quando um arquivo sai da lista. */
export interface RecursoAcompanhado {
  readonly identificacao: () => IdentificacaoDoRecurso | null;
  readonly arquivos: () => readonly ArquivoEnviado[];
  readonly disponivel: () => boolean;
  readonly formulario: () => FormularioDoRecursoDto | null;
}

const SEM_RECURSO: RecursoAcompanhado = {
  identificacao: () => null,
  arquivos: () => [],
  disponivel: () => false,
  formulario: () => null,
};

@Injectable()
export class VerificacaoDosAnexos {
  private readonly api = inject(RecursosDaInscricaoApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly respondidas = signal(0);
  private acompanhado: RecursoAcompanhado = SEM_RECURSO;
  readonly resultados = linkedSignal(() => {
    this.acompanhado.formulario();
    return new Map<string, DocumentoDoRecursoDto>();
  });
  private readonly verificacao = new VerificacaoComAAbaVisivel(() => this.consultar());
  private emCurso = false;
  private leitura = 0;
  readonly aviso = signal('');

  acompanhar(acompanhado: RecursoAcompanhado): void {
    this.acompanhado = acompanhado;
    this.verificacao.acompanhar(() => this.aguardando());
  }

  iniciarReleitura(): void {
    this.leitura++;
  }

  private aguardando(): boolean {
    this.respondidas();
    return (
      this.acompanhado.disponivel() &&
      this.acompanhado
        .arquivos()
        .some(
          (arquivo) =>
            atualizarArquivo(arquivo, this.resultados()).situacao ===
            SituacaoDoArquivoDoCandidatoCodigo.EM_VERIFICACAO,
        )
    );
  }

  private consultar(): void {
    const identificacao = this.acompanhado.identificacao();
    if (!identificacao || !this.acompanhado.disponivel() || this.emCurso)
      return this.verificacao.adiar();
    this.emCurso = true;
    this.api
      .obterFormulario(identificacao)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        filter(this.respostaVale()),
        finalize(() => this.encerrarConsulta()),
      )
      .subscribe({ next: (resultado) => this.receber(resultado), error: () => undefined });
  }

  private respostaVale(): () => boolean {
    const formulario = this.acompanhado.formulario();
    const leitura = this.leitura;
    return () => formulario === this.acompanhado.formulario() && leitura === this.leitura;
  }

  private encerrarConsulta(): void {
    this.emCurso = false;
    this.respondidas.update((n) => n + 1);
  }

  private receber(resultado: ApiResult<FormularioDoRecursoDto>): void {
    if (!resultado.ok || !this.acompanhado.disponivel()) return;
    const { documentos, documentosNaoAceitos } = resultado.data;
    const outros = documentosNaoAceitos.flatMap((documento) => documento.arquivos);
    const resultados = new Map(this.resultados());
    const arquivos = this.acompanhado.arquivos();
    const avisos = [...documentos, ...outros]
      .map((documento) => this.incorporar(documento, arquivos, resultados))
      .filter(Boolean);
    this.resultados.set(resultados);
    if (avisos.length) {
      const texto = avisos.join(' ');
      this.aviso.set(this.aviso() === texto ? `${texto}\u00a0` : texto);
    }
  }

  private incorporar(
    documento: DocumentoDoRecursoDto,
    arquivos: readonly ArquivoEnviado[],
    resultados: Map<string, DocumentoDoRecursoDto>,
  ): string {
    const anterior = arquivos.find((arquivo) => arquivo.arquivoId === documento.arquivoId);
    if (!anterior) return '';
    resultados.set(documento.arquivoId, documento);
    return this.avisoDoResultado(anterior, documento);
  }

  private avisoDoResultado(anterior: ArquivoEnviado, documento: DocumentoDoRecursoDto): string {
    if (anterior.situacao !== 'EM_VERIFICACAO' || documento.situacao.codigo === 'EM_VERIFICACAO')
      return '';
    return `${documento.rotulo}: ${documento.situacao.rotulo}. ${documento.mensagem ?? ''}`;
  }
}

export function atualizarArquivo(
  arquivo: ArquivoEnviado,
  resultados: ReadonlyMap<string, DocumentoDoRecursoDto>,
): ArquivoEnviado {
  const resultado = resultados.get(arquivo.arquivoId);
  return resultado
    ? {
        ...arquivo,
        situacao: resultado.situacao.codigo,
        mensagem: resultado.mensagem,
        acoes: { ...arquivo.acoes, podeRemover: resultado.podeRetirar },
      }
    : arquivo;
}
