import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  type ApiResult,
  type ProblemDetails,
  ehFalhaDoCliente,
  motivoDaRecusa,
  textoDaRecusaOuTitulo,
  TITULO_SEM_RESPOSTA,
} from '@uniplus/shared-core/http';
import {
  type ChamadaDaManifestacaoDoCandidatoDto,
  type ComprovanteDaManifestacaoDto,
  ManifestacoesDeInteresseApi,
} from '@uniplus/shared-data/selecao';

export type ResultadoDoRegistro =
  | { readonly tipo: 'registrada'; readonly comprovante: ComprovanteDaManifestacaoDto }
  | { readonly tipo: 'recusada'; readonly titulo: string; readonly orientacao: string };

const SEM_RESPOSTA =
  'Não recebemos a resposta do servidor. Confira a situação abaixo: se a manifestação não aparecer como registrada, tente de novo.';

function orientacaoDaRecusa(problema: ProblemDetails): string {
  if (ehFalhaDoCliente(problema)) return SEM_RESPOSTA;
  return problema.errors?.length
    ? textoDaRecusaOuTitulo(problema, problema.title)
    : motivoDaRecusa(problema);
}

function tituloDaRecusa(problema: ProblemDetails): string {
  return ehFalhaDoCliente(problema)
    ? TITULO_SEM_RESPOSTA
    : 'Não foi possível registrar a manifestação';
}

function resultadoDe(resposta: ApiResult<ComprovanteDaManifestacaoDto>): ResultadoDoRegistro {
  return resposta.ok
    ? { tipo: 'registrada', comprovante: resposta.data }
    : {
        tipo: 'recusada',
        titulo: tituloDaRecusa(resposta.problem),
        orientacao: orientacaoDaRecusa(resposta.problem),
      };
}

/** A confirmação de interesse, do pedido da pessoa até a resposta da API. */
@Injectable()
export class RegistroDaManifestacao {
  private readonly api = inject(ManifestacoesDeInteresseApi);
  private readonly destroyRef = inject(DestroyRef);
  private revisao = 0;

  /** A chamada que o diálogo confirma, como a consulta a devolveu. */
  readonly chamada = signal<ChamadaDaManifestacaoDoCandidatoDto | null>(null);
  readonly dialogoAberto = signal(false);
  readonly enviando = signal(false);
  readonly resultado = signal<ResultadoDoRegistro | null>(null);

  descartar(): void {
    this.revisao++;
    this.chamada.set(null);
    this.dialogoAberto.set(false);
    this.enviando.set(false);
    this.resultado.set(null);
  }

  pedirConfirmacao(chamada: ChamadaDaManifestacaoDoCandidatoDto): void {
    this.resultado.set(null);
    this.chamada.set(chamada);
    this.dialogoAberto.set(true);
  }

  voltar(): void {
    if (!this.enviando()) this.dialogoAberto.set(false);
  }

  /** O segundo clique, durante o envio ou com o diálogo já saindo, não envia de novo. */
  confirmar(processoSeletivoId: string, aoResponder: () => void): void {
    const chamada = this.chamada();
    if (!chamada || !this.dialogoAberto() || this.enviando()) return;
    const revisao = this.revisao;
    this.enviando.set(true);
    this.api
      .manifestar(processoSeletivoId, { numeroDaChamada: chamada.numeroDaChamada })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resposta) => {
        if (revisao !== this.revisao) return;
        this.concluir(resposta);
        aoResponder();
      });
  }

  private concluir(resposta: ApiResult<ComprovanteDaManifestacaoDto>): void {
    this.enviando.set(false);
    this.resultado.set(resultadoDe(resposta));
    this.dialogoAberto.set(false);
  }
}
