import { Injectable, inject, signal } from '@angular/core';
import { tap } from 'rxjs';
import type { ApiOk } from '@uniplus/shared-core/http';
import {
  CalculosDaClassificacaoApi,
  type CalculoDaClassificacao,
  type ItemDaClassificacao,
} from '@uniplus/shared-data/selecao';
import { EnvioDoComando } from '../../../envio-de-comando/envio-do-comando';

/** O cálculo que a API devolveu; `novo` é falso quando nada mudou desde o último. */
export interface CalculoRecebido {
  readonly calculo: CalculoDaClassificacao;
  readonly novo: boolean;
}

/** O pedido de cálculo da classificação de um item, um de cada vez, com a sua recusa. */
@Injectable()
export class PedidoDoCalculoService {
  private readonly api = inject(CalculosDaClassificacaoApi);
  private readonly envio = new EnvioDoComando();
  private readonly ultimo = signal<CalculoRecebido | null>(null);

  readonly enviando = this.envio.enviando;
  readonly recusa = this.envio.recusa;
  readonly recebido = this.ultimo.asReadonly();

  async calcular(item: ItemDaClassificacao): Promise<void> {
    if (this.envio.enviando()) return;
    this.ultimo.set(null);
    let resposta: ApiOk<CalculoDaClassificacao> | undefined;
    const aceito = await this.envio.enviar(item, (contexto) =>
      this.api.calcular(item, contexto).pipe(
        tap((resultado) => {
          if (resultado.ok) resposta = resultado;
        }),
      ),
    );
    if (aceito && resposta)
      this.ultimo.set({ calculo: resposta.data, novo: resposta.status === 201 });
  }

  /** Para quando a tela passa a mostrar outro item: descarta a recusa, o resultado e a chave. */
  recomecar(): void {
    this.envio.recomecar();
    this.ultimo.set(null);
  }
}
