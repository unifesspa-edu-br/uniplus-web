import type { ProcessoSeletivoStore } from './processo-seletivo.store';

export function reiniciarAuxiliaresDosPassos(store: ProcessoSeletivoStore): void {
  store.remoteSnapshot.set(null);
  store.algoritmoGravado.set(false);
  store.fasesGravadas.set(new Set());
  store.regrasDasModalidades.set([]);
  store.opcoesDeCursoGravadas.set(null);
  store.cascataNoServidor.set(false);
  store.identificadorGravado.set(null);
  store.provaPresencialGravada.set(null);
  store.documentosParaEscolha.set([]);
  store.camposPostosPelasExigencias.update((atual) => atual.esvaziada());
  store.aplicacoesDeModeloEmAberto.set(new Map());
  store.avisoDocumentos.set(null);
  store.documentosExigidosAguardandoFormulario.set(false);
}
