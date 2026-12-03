import { inject } from '@angular/core';
import { CanActivateFn, RedirectFunction, Router, UrlMatcher } from '@angular/router';

import {
  parametrosDaAba,
  rotaDoAcompanhamento,
} from '../features/acompanhamento/processo/aba-do-processo';

/**
 * Entradas isoladas antigas (`/inscricoes`, `/homologacao`, `/notas`, `/classificacao`) levam ao
 * painel. Roda depois do `authGuard` do shell, então exige sessão, e antes do `permissaoGuard` da
 * rota: o redirecionamento não abre os dados da funcionalidade antiga, por isso não pede a
 * permissão dela. Só o caminho exato da rota é redirecionado (com barra final, query string ou
 * fragmento); qualquer subrota segue para o destino existente, com a sua proteção.
 */
export const redirecionaEntradaAntigaParaPainel: CanActivateFn = (route, state) => {
  const caminho = state.url.split(/[?#]/)[0].replace(/\/+$/, '');
  const entradaExata = caminho === `/${route.routeConfig?.path}`;
  return entradaExata ? inject(Router).createUrlTree(['/dashboard']) : true;
};

/**
 * O endereço antigo da lista das inscrições, `processo-seletivo/:id/inscricoes`, com ou sem barra
 * final. O detalhe e os comprovantes, abaixo dele, não casam: seguem para a rota deles.
 */
export const enderecoAntigoDaListaDeInscricoes: UrlMatcher = (segmentos) => {
  const [processo, id, inscricoes, ...resto] = segmentos;
  const casou =
    processo?.path === 'processo-seletivo' &&
    inscricoes?.path === 'inscricoes' &&
    resto.every((segmento) => segmento.path === '');
  return casou ? { consumed: segmentos, posParams: { id } } : null;
};

/**
 * A lista das inscrições é a aba Inscrições do acompanhamento: o endereço antigo leva até ela, sem
 * abrir dados, por isso não pede permissão (quem decide o acesso é a aba).
 */
export const redirecionaListaAntigaParaAba: RedirectFunction = ({ params }) =>
  inject(Router).createUrlTree([...rotaDoAcompanhamento(params['id'])], {
    queryParams: parametrosDaAba('inscricoes'),
  });
