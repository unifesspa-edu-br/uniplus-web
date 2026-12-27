import { DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { ApiResult } from '@uniplus/shared-core/http';
import {
  VerificacaoDeVinculosApi,
  type ChamadaParaVerificar,
  type ResultadoDaVerificacaoDeVinculos,
} from '@uniplus/shared-data/selecao';

const FALHA =
  'Não foi possível concluir a verificação. Algumas pessoas podem ter sido verificadas. Atualize a lista e tente novamente.';
const PRAZO = 'O prazo de envio desta chamada terminou. Não é possível verificar vínculos.';

export class VerificacaoDosVinculos {
  private readonly api = inject(VerificacaoDeVinculosApi);
  private readonly destroyRef = inject(DestroyRef);
  private sequencia = 0;
  private chamadaAnterior = '';
  readonly verificando = signal(false);
  readonly mensagem = signal('');
  readonly podeTentar = signal(false);

  constructor(
    private readonly chamada: () => ChamadaParaVerificar,
    private readonly reler: () => void,
  ) {
    effect(() => {
      const id = this.chamada().chamadaId;
      if (id === this.chamadaAnterior) return;
      this.chamadaAnterior = id;
      this.sequencia++;
      this.verificando.set(false);
      this.mensagem.set('');
      this.podeTentar.set(false);
    });
    this.destroyRef.onDestroy(() => this.sequencia++);
  }

  iniciar(): void {
    if (this.verificando()) return;
    this.verificando.set(true);
    this.podeTentar.set(false);
    this.mensagem.set('Verificando vínculos pendentes. O pedido pode levar cerca de 15 segundos.');
    this.enviar(this.chamada(), ++this.sequencia);
  }

  private enviar(chamada: ChamadaParaVerificar, sequencia: number): void {
    this.api
      .verificar(chamada)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resultado) => this.receber(resultado, sequencia),
        error: () => this.encerrar(sequencia, FALHA, true),
      });
  }

  private receber(resultado: ApiResult<ResultadoDaVerificacaoDeVinculos>, sequencia: number): void {
    if (sequencia !== this.sequencia) return;
    if (!resultado.ok) return this.encerrar(sequencia, textoDaRecusa(resultado), true);
    const { verificadas, pendentes } = resultado.data ?? {};
    if (!valoresValidos(verificadas, pendentes)) return this.encerrar(sequencia, FALHA, true);
    this.concluir(sequencia, verificadas, pendentes);
  }

  private concluir(sequencia: number, verificadas: number, pendentes: number): void {
    if (verificadas === 0 && pendentes > 0)
      return this.encerrar(
        sequencia,
        `O sistema acadêmico não respondeu. ${contagens(verificadas, pendentes)}. Tente novamente.`,
        true,
      );
    const texto =
      verificadas > 0
        ? `${pendentes > 0 ? 'Pedido concluído' : 'Verificação concluída'}: ${contagens(verificadas, pendentes)}.`
        : 'Não há vínculos pendentes para verificar ou esta chamada não usa essa verificação.';
    this.encerrar(sequencia, texto, pendentes > 0);
  }

  private encerrar(sequencia: number, texto: string, tentar: boolean): void {
    if (sequencia !== this.sequencia) return;
    this.verificando.set(false);
    this.mensagem.set(texto);
    this.podeTentar.set(tentar);
    this.reler();
  }
}

function contagens(verificadas: number, pendentes: number): string {
  return `${verificadas} ${verificadas === 1 ? 'pessoa verificada' : 'pessoas verificadas'}, ${pendentes} ${pendentes === 1 ? 'pendente' : 'pendentes'}`;
}

function valoresValidos(verificadas: number, pendentes: number): boolean {
  return (
    Number.isSafeInteger(verificadas) &&
    Number.isSafeInteger(pendentes) &&
    verificadas >= 0 &&
    pendentes >= 0
  );
}

function textoDaRecusa(resultado: Extract<ApiResult<unknown>, { ok: false }>): string {
  const codigo = resultado.problem.code ?? '';
  if (resultado.status === 403) return '';
  if (resultado.status === 404 && codigo.endsWith('chamada.nao_encontrada'))
    return 'Não foi possível encontrar esta chamada ou acessá-la. Volte à lista de chamadas.';
  if (resultado.status === 422 && codigo.endsWith('envio_fora_do_prazo')) return PRAZO;
  return FALHA;
}
