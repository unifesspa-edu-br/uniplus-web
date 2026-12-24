import type { ProcessoSeletivoStore } from './processo-seletivo.store';

export function reiniciarAuxiliaresDosPassos(store: ProcessoSeletivoStore): void {
  store.remoteSnapshot.set(null);
  store.algoritmoGravado.set(false);
  store.fasesGravadas.set(new Set());
  store.unidadesDasBancasGravadas.set(new Map());
  store.oferta.reiniciar();
  store.opcoesDeCursoGravadas.set(null);
  reiniciarDeclaradosNoServidor(store);
  store.documentosParaEscolha.set([]);
  store.camposPostosPelasExigencias.update((atual) => atual.esvaziada());
  store.aplicacoesDeModeloEmAberto.set(new Map());
  store.avisoDocumentos.set(null);
  store.documentosExigidosAguardandoFormulario.set(false);
  store.campoDasVagasEmFoco.set(null);
}

/** O que o servidor tem dos campos gravados um a um. */
function reiniciarDeclaradosNoServidor(store: ProcessoSeletivoStore): void {
  store.identificadorGravado.set(null);
  store.localidadeGravada.set(null);
  store.provaPresencialGravada.set(null);
}
