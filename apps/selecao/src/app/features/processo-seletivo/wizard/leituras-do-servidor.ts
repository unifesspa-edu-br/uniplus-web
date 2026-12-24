import { provaPresencialDe } from './shared/hidratacao/hidratacao-da-prova-presencial';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';

import type { ProcessoSeletivoStore } from './processo-seletivo.store';
import type { MotivoFalhaDeLeitura } from './processo-seletivo.models';
import { comOsFormulariosGravados } from './passos/formulario/formularios-do-rascunho';
import { edicoesDoEnemDe, maximoDeEdicoesDoEnemDe } from './passos/classificacao/edicoes-do-enem';
import { desempateDe, hidratarDraft } from './shared/hidratacao';
import { unidadesDasBancasDe } from './shared/hidratacao/hidratacao-do-cronograma';

/**
 * Projeta o detalhe oficial sobre o rascunho e marca o processo como já criado: os campos
 * de identificação sem operação de atualização ficam bloqueados, como depois de uma criação nesta
 * sessão.
 */
export function hidratarProcesso(store: ProcessoSeletivoStore, dto: ProcessoSeletivoDto): void {
  if (store.processoSeletivoId() !== dto.id) {
    store.geracao.update((valor) => valor + 1);
    store.classificacao.aoTrocarDeProcesso();
    store.documentosExigidosAguardandoFormulario.set(false);
  }
  // Qualquer releitura que chegue até aqui traz o status atual do servidor e resolve a incerteza
  // de `publicacaoNaoConfirmada`, publicado ou não.
  store.publicacaoNaoConfirmada.set(false);
  store.remoteSnapshot.set(dto);
  registrarGravadoLido(store, dto);
  store.processoSeletivoId.set(dto.id);
  store.draft.update((draft) => hidratarDraft(draft, dto));
}

/**
 * O que o servidor tem e contra o que as gravações são conferidas: a classificação, os critérios
 * de desempate e as regras congeladas das modalidades, lidos do detalhe. A releitura depois de
 * gravar não mexe no rascunho.
 */
export function registrarGravadoLido(store: ProcessoSeletivoStore, dto: ProcessoSeletivoDto): void {
  store.classificacao.registrarLida(dto.classificacao);
  store.classificacao.edicoesGravadas.set(edicoesDoEnemDe(dto));
  store.classificacao.quantidadeMaximaDeEdicoesGravada.set(maximoDeEdicoesDoEnemDe(dto));
  store.classificacao.criteriosDesempateGravados.set(desempateDe(dto));
  registrarCronogramaEFormularios(store, dto);
  registrarVagasGravadas(store, dto);
  store.identificadorGravado.set(dto.identificadorLegivel ?? null);
  store.localidadeGravada.set(dto.localidade);
  registrarProvaPresencial(store, dto);
}

function registrarProvaPresencial(store: ProcessoSeletivoStore, dto: ProcessoSeletivoDto): void {
  const prova = provaPresencialDe(dto);
  store.provaPresencialGravada.set(prova);
  const atual = store.draft().provaPresencial;
  store.projetarSecao('provaPresencial', {
    ...atual,
    municipios: atual.municipios.map((municipio) => ({
      ...municipio,
      nome:
        prova.municipios.find((item) => item.codigoIbge === municipio.codigoIbge)?.nome ??
        municipio.nome,
    })),
  });
}

function registrarCronogramaEFormularios(
  store: ProcessoSeletivoStore,
  dto: ProcessoSeletivoDto,
): void {
  store.algoritmoGravado.set(dto.algoritmoContagemPrazo != null);
  store.fasesGravadas.set(
    new Set((dto.cronogramaFases ?? []).map((fase) => fase.tipoFase.origemId)),
  );
  registrarUnidadesDasBancas(store, dto);
  registrarFormulariosLidos(store, dto);
}

/** Também depois de salvar as etapas: é contra ela que a tela diz que a unidade mudou. */
export function registrarUnidadesDasBancas(
  store: ProcessoSeletivoStore,
  dto: ProcessoSeletivoDto,
): void {
  store.unidadesDasBancasGravadas.set(unidadesDasBancasDe(dto));
}

function registrarFormulariosLidos(store: ProcessoSeletivoStore, dto: ProcessoSeletivoDto): void {
  store.projetarSecao(
    'formulario',
    comOsFormulariosGravados(
      store.draft().formulario,
      (dto.formularios ?? []).map((item) => item.codigo),
    ),
  );
}

export function registrarVagasGravadas(
  store: ProcessoSeletivoStore,
  dto: ProcessoSeletivoDto,
): void {
  store.oferta.registrarLida(dto);
  store.opcoesDeCursoGravadas.set(dto.opcoesDeCurso?.numero ?? null);
  store.vagasGravadasDefasadas.set(false);
}

export function encerrarLeituraComFalha(
  store: ProcessoSeletivoStore,
  motivo: MotivoFalhaDeLeitura,
  mensagem: string,
): void {
  store.hidratando.set(false);
  store.falhaDeLeitura.set({ motivo, mensagem });
}
