import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService, MotivoDoAcessoNegadoService } from '@uniplus/shared-auth/bootstrap';

import { CapacidadesNaBanca } from './capacidades-na-banca';
import { CapacidadesNaBancaDoProcesso } from './capacidades-na-banca.service';

const MOTIVO_SEM_CAPACIDADE = 'Você não tem acesso a esta tela neste processo seletivo.';
const MOTIVO_SEM_CONFIRMACAO =
  'Não foi possível confirmar o seu acesso agora. Tente de novo em instantes.';

/**
 * Guarda de rota pela capacidade que a API reconhece à pessoa no processo da rota (parâmetro `id`).
 * A consulta é feita de novo a cada entrada, porque a designação pode mudar. Sem a capacidade, ou
 * com a consulta indisponível, leva a `/acesso-negado` com o motivo; se a API recusar a sessão
 * (401 ou 403), o interceptor já decide para onde levar e a guarda só impede a entrada. A decisão
 * de cada ato continua sendo da API.
 *
 * @param permitido diz se as capacidades lidas abrem a tela.
 */
export function capacidadeNaBancaGuard(
  permitido: (capacidades: CapacidadesNaBanca) => boolean,
): CanActivateFn {
  return async (route) => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const motivo = inject(MotivoDoAcessoNegadoService);
    const processoId = route.paramMap.get('id');

    if (!auth.authenticated() || processoId === null) return false;

    const leitura = await inject(CapacidadesNaBancaDoProcesso).ler(processoId);
    switch (leitura.estado) {
      case 'lida':
        if (permitido(leitura.capacidades)) return true;
        motivo.registrar(MOTIVO_SEM_CAPACIDADE);
        return router.createUrlTree(['/acesso-negado']);
      case 'recusada':
        return false;
      default:
        motivo.registrar(MOTIVO_SEM_CONFIRMACAO);
        return router.createUrlTree(['/acesso-negado']);
    }
  };
}
