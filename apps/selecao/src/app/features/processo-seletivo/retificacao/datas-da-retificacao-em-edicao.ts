import { Injectable, computed, inject, signal } from '@angular/core';
import type { FaltaDoCampo } from './falta-do-campo';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';

@Injectable()
export class DatasDaRetificacaoEmEdicao {
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly registro = signal<{ revisao: number; campos: readonly string[] }>({
    revisao: -1,
    campos: [],
  });
  readonly faltas = computed<readonly FaltaDoCampo[]>(() => {
    const registro = this.registro();
    return registro.revisao === this.edicao.revisaoDaEdicao()
      ? registro.campos.map((campo) => ({
          campo,
          mensagem: 'Complete a data e a hora.',
          mostraAntesDoEnvio: false,
        }))
      : [];
  });

  registrar(campo: string, incompleto: boolean): void {
    const revisao = this.edicao.revisaoDaEdicao();
    const anteriores = this.registro().revisao === revisao ? this.registro().campos : [];
    const campos = anteriores.filter((anterior) => anterior !== campo);
    this.registro.set({ revisao, campos: incompleto ? [...campos, campo] : campos });
  }
}
