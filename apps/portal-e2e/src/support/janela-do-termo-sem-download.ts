import type { Page, Route } from '@playwright/test';
import type { PerfilConcedido } from '@uniplus/shared-auth/bootstrap';

export interface DownloadCortado {
  cortes(): number;
  religar(): Promise<void>;
}

/** Corta o download do arquivo que traz a janela do termo, seja qual for o nome que a compilação lhe deu. */
export async function cortarDownloadDaJanela(page: Page): Promise<DownloadCortado> {
  const programas = /\.js(\?.*)?$/;
  let cortes = 0;
  const responder = async (rota: Route): Promise<void> => {
    const resposta = await rota.fetch();
    if (!(await resposta.text()).includes('Aceitar e continuar'))
      return rota.fulfill({ response: resposta });
    cortes++;
    return rota.abort();
  };
  await page.route(programas, responder);
  return { cortes: () => cortes, religar: () => page.unroute(programas, responder) };
}

export type PerfisDaConta = 'como-vieram' | 'aguardando-aceite' | 'recusados-por-termo-pendente';

const PERFIL_AGUARDANDO: PerfilConcedido = {
  aguardaAceiteDoTermo: true,
  concessaoId: '01960000-0000-7000-8000-000000000003',
  perfilId: '01960000-0000-7000-8000-000000000004',
  nome: 'Perfil de teste',
  escopoTipo: { codigo: 'INSTITUICAO', rotulo: 'Instituição' },
  unidadeId: null,
  unidadeSigla: null,
  unidadeNome: null,
  validaAte: null,
};

function recusarPorTermoPendente(rota: Route): Promise<void> {
  return rota.fulfill({
    status: 403,
    headers: { 'access-control-allow-origin': '*' },
    contentType: 'application/problem+json',
    body: JSON.stringify({
      status: 403,
      code: 'uniplus.auth.aceite_do_termo_de_confidencialidade_pendente',
      title: 'Aceite do termo pendente',
    }),
  });
}

/** A consulta dos perfis da conta, que o teste muda no meio do caminho pelo campo `perfis`. */
export async function simularPerfisDaConta(page: Page): Promise<{ perfis: PerfisDaConta }> {
  const conta: { perfis: PerfisDaConta } = { perfis: 'como-vieram' };
  await page.route(/\/api\/profile\/me$/, async (rota) => {
    if (rota.request().method() !== 'GET' || conta.perfis === 'como-vieram') return rota.fallback();
    if (conta.perfis === 'recusados-por-termo-pendente') return recusarPorTermoPendente(rota);
    const resposta = await rota.fetch();
    const corpo = (await resposta.json()) as object;
    return rota.fulfill({ response: resposta, json: { ...corpo, perfis: [PERFIL_AGUARDANDO] } });
  });
  return conta;
}
