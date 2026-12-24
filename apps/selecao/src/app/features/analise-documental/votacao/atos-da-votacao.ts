import { Injectable, inject } from '@angular/core';
import { EnvioComDesfecho } from '@uniplus/shared-core/http';
import {
  VotacaoDaBancaApi,
  type ComandoSobreOCadastro,
  type PedidoDeVotoDto,
  type VotoRegistradoDto,
} from '@uniplus/shared-data/selecao';

/** Os atos da votação do cadastro em tela, que precisam viver enquanto puderem ser repetidos. */
@Injectable()
export class AtosDaVotacao {
  private readonly api = inject(VotacaoDaBancaApi);
  readonly voto = new EnvioComDesfecho<ComandoSobreOCadastro<PedidoDeVotoDto>, VotoRegistradoDto>({
    chamar: (comando, contexto) => this.api.votar(comando, contexto),
    identificar: () => 'voto',
  });

  descartar(): void {
    this.voto.descartar();
  }
}
