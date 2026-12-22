import type { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { passoPeloRotulo } from '../revisao/destino-das-pendencias';

/** O campo do preenchimento das vagas a que uma recusa ou uma pendência leva a pessoa. */
export type CampoDasVagas = NonNullable<ReturnType<ProcessoSeletivoStore['campoDasVagasEmFoco']>>;

const PREENCHIMENTO = /^\/?preenchimentoDasVagas(?:[./[]|$)/;
const MOMENTO = /^\/?preenchimentoDasVagas[./]regraDoMomentoDoRemanejamento(?:[./]|$)/;
const CODIGO_DO_MOMENTO = 'uniplus.selecao.preenchimento_das_vagas.regra_do_momento_obrigatoria';

/** `campo` é o que a API nomeou na recusa, como ponteiro (`/a/b`) ou com pontos (`a.b`). */
export function campoDasVagasNaRecusa(campo: string): CampoDasVagas | null {
  if (!PREENCHIMENTO.test(campo)) return null;
  return MOMENTO.test(campo) ? 'momento' : 'preenchimento';
}

export function campoDasVagasNaPendencia(codigo: string, dimensao: string): CampoDasVagas | null {
  if (dimensao !== 'preenchimento_das_vagas') return null;
  const doMomento =
    codigo.startsWith(CODIGO_DO_MOMENTO) || codigo.includes('regraDoMomentoDoRemanejamento');
  return doMomento ? 'momento' : 'preenchimento';
}

export function irAoCampoDasVagas(store: ProcessoSeletivoStore, campo: CampoDasVagas): void {
  if (store.operacaoEmAndamento()) return;
  store.campoDasVagasEmFoco.set(campo);
  store.goTo(passoPeloRotulo('Vagas').indice);
}
