import { Injectable, inject } from '@angular/core';
import {
  ReexamesDeRecursoApi,
  type PedidoDeReexameDto,
  type ReexameConcluidoDto,
} from '@uniplus/shared-data/selecao';

import { EnvioConferido } from '../../comum-das-bancas/envio-conferido';
import type { MensagensDoEnvio } from '../../comum-das-bancas/situacao-do-envio.component';
import { recusaEncerraOAcesso } from '../cadastro/providencia-da-recusa';
import type { ReexameAAbrir } from './leitura-do-reexame';

export type ReexameAEnviar = ReexameAAbrir & { readonly pedido: PedidoDeReexameDto };

export const MENSAGENS_DO_REEXAME: MensagensDoEnvio = {
  consultando: 'Ainda não sabemos se o reexame foi registrado. Consultando a situação do reexame.',
  'sem-consulta':
    'Ainda não sabemos se o reexame foi registrado, porque a consulta também falhou. Consulte de novo para continuar.',
  'nao-registrado':
    'O reexame ainda não aparece como registrado. Consulte de novo antes de tentar outra vez.',
  diferente: 'O reexame consultado é diferente do enviado. Confira abaixo o que vale.',
};
export const REEXAME_REGISTRADO = 'O reexame foi registrado.';
export const REEXAME_TALVEZ_REGISTRADO = 'O reexame pode já ter sido registrado.';

/** O envio da conclusão do reexame em tela, que continua com o formulário fora dela. */
@Injectable()
export class EnvioDoReexame {
  private readonly api = inject(ReexamesDeRecursoApi);
  readonly envio = new EnvioConferido<ReexameAEnviar, ReexameConcluidoDto>({
    chamar: ({ local, recursoId, pedido }, contexto) =>
      this.api.concluir(local, recursoId, pedido, contexto),
    identificar: () => 'reexame',
    recusaEncerraOAcesso,
  });
}
