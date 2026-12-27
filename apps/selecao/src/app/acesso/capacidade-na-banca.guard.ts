import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, Router, UrlTree } from '@angular/router';
import { AuthService, MotivoDoAcessoNegadoService } from '@uniplus/shared-auth/bootstrap';

import { bancaDeRecurso, CapacidadesNaBanca } from './capacidades-na-banca';
import { CapacidadesNaBancaDoProcesso, LeituraDeCapacidades } from './capacidades-na-banca.service';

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
): (rota: ActivatedRouteSnapshot) => Promise<boolean | UrlTree> | boolean {
  return (route) => {
    const auth = inject(AuthService);
    const capacidades = inject(CapacidadesNaBancaDoProcesso);
    const destino = destinoDoAcessoNegado(inject(Router), inject(MotivoDoAcessoNegadoService));
    const processoId = route.paramMap.get('id');
    if (!auth.authenticated() || processoId === null) return false;
    return capacidades.ler(processoId).then((leitura) => decidir(leitura, permitido, destino));
  };
}

export function capacidadeNaBancaDeRecursoGuard(
  rota: ActivatedRouteSnapshot,
): Promise<boolean | UrlTree> | boolean {
  const faseId = rota.paramMap.get('faseId');
  const bancaId = rota.paramMap.get('bancaId');
  if (faseId === null || bancaId === null) return false;
  return capacidadeNaBancaGuard(
    (capacidades) => bancaDeRecurso(capacidades, faseId, bancaId) !== null,
  )(rota);
}

function decidir(
  leitura: LeituraDeCapacidades,
  permitido: (capacidades: CapacidadesNaBanca) => boolean,
  negar: (motivo: string) => UrlTree,
): boolean | UrlTree {
  if (leitura.estado === 'lida')
    return permitido(leitura.capacidades) || negar(MOTIVO_SEM_CAPACIDADE);
  return leitura.estado === 'recusada' ? false : negar(MOTIVO_SEM_CONFIRMACAO);
}

function destinoDoAcessoNegado(
  router: Router,
  motivo: MotivoDoAcessoNegadoService,
): (texto: string) => UrlTree {
  return (texto) => {
    motivo.registrar(texto);
    return router.createUrlTree(['/acesso-negado']);
  };
}
