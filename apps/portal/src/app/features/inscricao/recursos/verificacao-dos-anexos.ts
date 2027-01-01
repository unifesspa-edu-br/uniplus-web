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
  /** Recebe os ids retirados e devolve os que tiveram a remoção sem resposta nesta aba. */
  readonly aoRetirar: (ids: readonly string[]) => ReadonlySet<string>;
}

const SEM_RECURSO: RecursoAcompanhado = {
  identificacao: () => null,
  arquivos: () => [],
  disponivel: () => false,
  formulario: () => null,
  aoRetirar: () => new Set(),
};

function documentosPresentes(f: FormularioDoRecursoDto): readonly DocumentoDoRecursoDto[] {
  return [...f.documentos, ...f.documentosNaoAceitos.flatMap((d) => d.arquivos)].filter(
    (d) => !d.retirado,
  );
}

export function retiradosEmOutraAba(
  visiveis: readonly ArquivoEnviado[],
  formulario: FormularioDoRecursoDto,
): readonly ArquivoEnviado[] {
  const presentes = new Set(documentosPresentes(formulario).map((d) => d.arquivoId));
  return visiveis.filter((a) => !presentes.has(a.arquivoId));
}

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
  /** O aviso de retirada aparece na tela; o resultado da verificação fica só para leitor de tela. */
  readonly avisoNaTela = signal(false);

  acompanhar(acompanhado: RecursoAcompanhado): void {
    this.acompanhado = acompanhado;
    this.verificacao.acompanhar(() => this.aguardando());
  }

  iniciarReleitura(): void {
    this.leitura++;
  }

  limparAviso(): void {
    this.aviso.set('');
    this.avisoNaTela.set(false);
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
    const noInicio = new Set(this.acompanhado.arquivos().map((a) => a.arquivoId));
    this.api
      .obterFormulario(identificacao)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        filter(this.respostaVale()),
        finalize(() => this.encerrarConsulta()),
      )
      .subscribe({ next: this.receberCom(noInicio), error: () => undefined });
  }

  private receberCom(
    noInicio: ReadonlySet<string>,
  ): (resultado: ApiResult<FormularioDoRecursoDto>) => void {
    return (resultado) => this.receber(resultado, noInicio);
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

  private receber(
    resultado: ApiResult<FormularioDoRecursoDto>,
    noInicio: ReadonlySet<string>,
  ): void {
    if (!resultado.ok || !this.acompanhado.disponivel()) return;
    const resultados = new Map(this.resultados());
    const avisos = this.incorporarPresentes(resultado.data, resultados);
    this.resultados.set(resultados);
    this.retirarEAnunciar(this.retiradosDaConsulta(resultado.data, noInicio), avisos);
  }

  private retirarEAnunciar(retirados: readonly ArquivoEnviado[], avisos: readonly string[]): void {
    const destaAba = retirados.length
      ? this.acompanhado.aoRetirar(retirados.map((arquivo) => arquivo.arquivoId))
      : new Set<string>();
    const textos = retirados.map((arquivo) => avisoDaRetirada(arquivo, destaAba));
    this.anunciar([...avisos, ...textos], retirados.length > 0);
  }

  private incorporarPresentes(
    formulario: FormularioDoRecursoDto,
    resultados: Map<string, DocumentoDoRecursoDto>,
  ): string[] {
    const arquivos = this.acompanhado.arquivos();
    return documentosPresentes(formulario)
      .map((documento) => this.incorporar(documento, arquivos, resultados))
      .filter(Boolean);
  }

  private retiradosDaConsulta(
    formulario: FormularioDoRecursoDto,
    noInicio: ReadonlySet<string>,
  ): readonly ArquivoEnviado[] {
    return retiradosEmOutraAba(this.acompanhado.arquivos(), formulario).filter((arquivo) =>
      noInicio.has(arquivo.arquivoId),
    );
  }

  private anunciar(textos: readonly string[], naTela: boolean): void {
    if (!textos.length) return;
    const texto = textos.join(' ');
    this.avisoNaTela.set(naTela);
    this.aviso.set(this.aviso() === texto ? `${texto}\u00a0` : texto);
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

function avisoDaRetirada(arquivo: ArquivoEnviado, destaAba: ReadonlySet<string>): string {
  return destaAba.has(arquivo.arquivoId)
    ? `${arquivo.rotulo}: removido.`
    : `${arquivo.rotulo}: removido em outra aba ou aparelho.`;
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
