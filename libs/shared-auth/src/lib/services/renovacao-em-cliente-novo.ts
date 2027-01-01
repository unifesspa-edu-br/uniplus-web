import type Keycloak from 'keycloak-js';
import { PRAZO_DA_RENOVACAO_SEM_RESPOSTA_MS } from '@uniplus/shared-utils';

/** O que a renovação do acesso terminou fazendo. */
export type ResultadoDaRenovacao = 'renovado' | 'nao-renovado' | 'sem-resposta';

/** Como a chamada ao provedor devolveu a tentativa de renovação. */
export type RespostaDaTentativa = 'renovou' | 'nao-renovou' | 'recusou';

/**
 * Renova o acesso num cliente de login novo, iniciado com as credenciais do atual. O cliente atual
 * ainda espera a resposta de uma renovação, e a fila dele só esvazia quando ela chega; o cliente
 * novo tem fila própria. Só é adotado depois que esta promessa resolve.
 */
export async function renovarAcessoEmClienteNovo(
  novo: Keycloak,
  atual: Keycloak,
): Promise<Keycloak> {
  await novo.init({
    token: atual.token,
    refreshToken: atual.refreshToken,
    idToken: atual.idToken,
    timeSkew: atual.timeSkew ?? 0,
    checkLoginIframe: false,
  });
  return novo;
}

/**
 * Resolve com o resultado da tentativa ou com `'sem-resposta'` quando o prazo termina antes;
 * neste caso avisa `aoVencerPrazo` antes de resolver.
 */
export function aguardarRespostaDaRenovacao(
  tentativa: Promise<ResultadoDaRenovacao>,
  aoVencerPrazo: () => void,
): Promise<ResultadoDaRenovacao> {
  return new Promise<ResultadoDaRenovacao>((resolve) => {
    const prazo = setTimeout(() => {
      aoVencerPrazo();
      resolve('sem-resposta');
    }, PRAZO_DA_RENOVACAO_SEM_RESPOSTA_MS);
    void tentativa.then((resultado) => {
      clearTimeout(prazo);
      resolve(resultado);
    });
  });
}
