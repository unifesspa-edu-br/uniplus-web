import { DestroyRef, Injector, inject } from '@angular/core';
import { levarOFocoARecusa } from '@uniplus/shared-ui/components';

import type { ConsultaDaSituacao, EnvioConferido } from '../../comum-das-bancas/envio-conferido';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { AtosDaVotacao } from './atos-da-votacao';

/** Leva o foco aos avisos do ato; com o formulário já fora da tela, não move nada. */
function focoNoAviso(idDaSecao: () => string): () => void {
  const injector = inject(Injector);
  const destroyRef = inject(DestroyRef);
  return () => {
    if (!destroyRef.destroyed) levarOFocoARecusa(injector, idDaSecao());
  };
}

/**
 * O envio a partir do formulário de um ato. Chamar na construção do componente. O resultado é
 * tratado por quem dura com a página; aqui só o foco vai à recusa.
 */
export function envioDoAto<T, R>(envio: EnvioConferido<T, R>, idDaSecao: () => string) {
  const atos = inject(AtosDaVotacao);
  const cadastro = inject(LeituraDoCadastro);
  const focarOAviso = focoNoAviso(idDaSecao);
  const enviar = async (comando: T, consulta: ConsultaDaSituacao): Promise<void> => {
    atos.descartarAsRecusasAlemDe(envio);
    const resultado = await envio.enviar(comando, consulta);
    if (resultado === 'recusado' && !cadastro.retirada()) focarOAviso();
  };
  return { enviar, focarOAviso };
}
