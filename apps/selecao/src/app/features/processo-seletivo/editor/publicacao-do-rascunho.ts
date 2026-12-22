import type { ReferenciaAoSuporte } from '@uniplus/shared-core/http';

import { NOME_DO_PASSO_DA_FORMULA } from '../wizard/processo-seletivo.data';
import type { GravacaoDoPasso } from '../wizard/passo-do-wizard';
import type { ErroDoPasso, ValidacaoDoPasso } from '../wizard/processo-seletivo.models';
import type { ConducaoDoWizard } from './conducao-do-wizard.service';
import { erroSemReferencia, mensagensDe } from './mensagens-do-passo';
import { ordemDeGravacao } from './ordem-de-gravacao';
import {
  declaraEdicoesDoEnem,
  edicoesPorGravar,
} from '../wizard/passos/classificacao/edicoes-do-enem';

const DESEMPATE_AINDA_PENDENTE = `Os critérios de desempate por área não foram gravados, porque a classificação não ficou gravada com o quadro de Peso por Área de que eles dependem. Grave a classificação, com a resolução escolhida no passo ${NOME_DO_PASSO_DA_FORMULA}, e publique de novo.`;

const GRAVACAO_SEM_RESUMO: GravacaoDoPasso = { confirmadaPeloOperador: false };

/**
 * Publica só com o rascunho inteiro válido. Como a navegação entre passos é livre, chegar ao
 * último passo não significa ter preenchido os anteriores: sem esta checagem dá para saltar direto
 * para a revisão e publicar um rascunho vazio, ou invalidar um passo já concluído e voltar para cá.
 *
 * Duas passadas de `validarRascunho()`, e a ordem não é a intuitiva. A primeira cobre só os passos
 * ANTERIORES à Revisão: é rápida, sem rede, e barra de imediato um passo incompleto. A Revisão
 * fica de fora dela porque o `validar()` dela recusaria com o checklist ainda velho sempre que o
 * operador tivesse corrigido um passo e voltado direto à Revisão pelo stepper livre, antes de
 * `gravarPassosAnteriores()` gravar a correção. Só depois de gravar de novo e recarregar o
 * checklist a segunda passada, com a Revisão incluída, vê o que a primeira acabou de produzir.
 *
 * `geracao` é conferida depois de cada await: o operador pode trocar de processo no meio da
 * varredura, e continuar dali gravaria no rascunho do processo NOVO. Sai calada quando isso acontece.
 *
 * `travamentoDeOrquestracao`, não só o `salvando()` de cada passo: cada `persistir()` solta o
 * seu `salvando` ao terminar, mas a orquestração inteira (gravar, recarregar o checklist,
 * validar de novo) ainda não acabou, e o intervalo entre um passo e outro liberava o stepper e
 * os campos. Liga antes de qualquer espera e solta ao sair, inclusive ao abrir o diálogo de
 * confirmação, cuja modalidade passa a impedir a edição por baixo.
 */
export async function publicar(conducao: ConducaoDoWizard): Promise<void> {
  const { store } = conducao;
  const geracao = store.geracao();

  store.travamentoDeOrquestracao.set(true);
  try {
    if (!(await rascunhoLiberadoParaPublicar(conducao, geracao))) return;
    await gravarOuPedirConfirmacao(conducao);
  } finally {
    if (geracao === store.geracao()) store.travamentoDeOrquestracao.set(false);
  }
}

/** As três verificações em ordem, parando na primeira que barra; `false` barra a publicação. */
async function rascunhoLiberadoParaPublicar(
  conducao: ConducaoDoWizard,
  geracao: number,
): Promise<boolean> {
  return (
    !edicoesPendentes(conducao) &&
    (await passosAnterioresCompletos(conducao, geracao)) &&
    (await passosAnterioresGravados(conducao, geracao)) &&
    !edicoesPendentes(conducao) &&
    (await rascunhoInteiroValido(conducao, geracao))
  );
}

function edicoesPendentes(conducao: ConducaoDoWizard): boolean {
  if (!haEdicoesPendentes(conducao)) return false;
  return barradaPelasPendencias(
    conducao,
    erroSemReferencia([
      `No passo ${NOME_DO_PASSO_DA_FORMULA}, use “Gravar edições do ENEM” e confirme a gravação antes de publicar.`,
    ]),
  );
}

function haEdicoesPendentes(conducao: ConducaoDoWizard): boolean {
  const { store } = conducao;
  const draft = store.draft();
  if (!declaraEdicoesDoEnem(draft)) return false;
  const classificacao = store.classificacao;
  const alteradas = edicoesPorGravar(draft, classificacao.edicoesGravadas());
  const maximoAlterado =
    draft.classificacao.quantidadeMaximaDeEdicoesEnem !==
    classificacao.quantidadeMaximaDeEdicoesGravada();
  return alteradas || maximoAlterado;
}

/** Pede a confirmação do passo aberto, se ele declara uma; senão grava e avança. */
async function gravarOuPedirConfirmacao(conducao: ConducaoDoWizard): Promise<void> {
  conducao.store.definirErroDoPasso(null);
  const validator = conducao.passoNo(conducao.store.passoAtual());
  const confirmacao = validator?.confirmacaoDeGravacao?.();
  if (confirmacao) conducao.pedirConfirmacao(confirmacao);
  else await conducao.gravarEAvancar(validator);
}

/** Mostra as pendências e barra a publicação; `false` quando não há pendência. */
function barradaPelasPendencias(conducao: ConducaoDoWizard, pendencias: ErroDoPasso): boolean {
  if (pendencias.mensagens.length === 0) return false;
  conducao.store.definirErroDoPasso(pendencias);
  conducao.revelarErro();
  return true;
}

/**
 * Primeira passada: só os passos anteriores à Revisão, sem rede; `false` barra a publicação.
 *
 * O Desempate recusa o critério por área enquanto não se sabe o que a classificação gravada
 * tem. Com algo por reler, a recusa pode ser essa: a releitura decide e a validação se refaz.
 * Sem nada por reler, o rascunho incompleto é barrado sem ir à rede.
 */
async function passosAnterioresCompletos(
  conducao: ConducaoDoWizard,
  geracao: number,
): Promise<boolean> {
  const { store } = conducao;
  let pendentes = conducao.validarRascunho(store.totalDePassos - 1);
  if (pendentes.length > 0 && store.classificacao.gravadoPorReler()) {
    await conducao.reler();
    if (geracao !== store.geracao()) return false;
    pendentes = conducao.validarRascunho(store.totalDePassos - 1);
  }
  return !barradaPelasPendencias(conducao, erroSemReferencia(pendentes));
}

/** Grava os passos anteriores e põe o processo em dia; `false` barra a publicação. */
async function passosAnterioresGravados(
  conducao: ConducaoDoWizard,
  geracao: number,
): Promise<boolean> {
  const { store } = conducao;
  const falhas = await gravarPassosAnteriores(conducao);
  if (geracao !== store.geracao()) return false;
  // Os passos gravados na varredura não releem o detalhe um a um; uma leitura só, aqui, põe em
  // dia o que o processo congelou, com ou sem falha na varredura, e confirma a cópia que a
  // gravação da classificação presumiu.
  if (store.classificacao.gravadoPorReler()) await conducao.reler();
  if (geracao !== store.geracao()) return false;
  if (falhas.length === 0) acrescentarDesempateAindaPendente(conducao, falhas);
  return !barradaPelaGravacao(conducao, falhas);
}

/** Com recusa de gravação o foco vai à caixa; só com conferência local, segue o erro do passo. */
function barradaPelaGravacao(
  conducao: ConducaoDoWizard,
  falhas: readonly PendenciaDoPasso[],
): boolean {
  if (falhas.length === 0) return false;
  conducao.store.definirErroDoPasso(erroDasPendencias(conducao, falhas));
  if (falhas.some((falha) => falha.daGravacao)) conducao.revelarRecusaDaGravacao();
  else conducao.revelarErro();
  return true;
}

/** Critérios que ainda esperam a classificação não podem ficar para trás: publicar seguiria com os que o servidor tinha antes. */
function acrescentarDesempateAindaPendente(
  conducao: ConducaoDoWizard,
  falhas: PendenciaDoPasso[],
): void {
  const indiceDoDesempate = conducao.indiceDoPassoPosClassificacao();
  if (conducao.store.classificacao.desempatePendenteDeGravacao() && indiceDoDesempate >= 0) {
    const mensagens = [DESEMPATE_AINDA_PENDENTE];
    falhas.push({ indice: indiceDoDesempate, mensagens, daGravacao: false });
  }
}

/** Segunda passada, com a Revisão incluída; `false` barra a publicação. */
async function rascunhoInteiroValido(
  conducao: ConducaoDoWizard,
  geracao: number,
): Promise<boolean> {
  const { store } = conducao;
  // A Revisão fica de fora da varredura, porque o `persistir()` dela publica de verdade, mas o
  // checklist que ela cacheia pode ter ficado desatualizado exatamente pelos passos gravados.
  await conducao.passoNo(store.totalDePassos - 1)?.recarregarChecklist?.();
  if (geracao !== store.geracao()) return false;
  return !barradaPelasPendencias(conducao, erroSemReferencia(conducao.validarRascunho()));
}

/**
 * Grava de novo cada passo anterior à Revisão que declara `persistir()`, não só valida. A
 * navegação é livre: o operador pode voltar a um passo já gravado, editá-lo e pular direto para a
 * Revisão sem passar pelo avanço que grava. `validarRascunho()` só confere o rascunho local, não
 * que ele bate com o servidor, e sem esta varredura a publicação confirmava sobre uma edição que
 * nunca chegou lá.
 *
 * Detectar o passo "sujo" exigiria um mapeamento de passo para seção do `WizardDraft` que o wizard
 * não tem de propósito, e o rascunho tem mais de um caminho de escrita. Comparar o rascunho salvo
 * antes de carregar os dados com o rascunho após o carregamento marca como alterado um processo
 * retomado com edital confirmado, porque a restauração do anexo muda o rascunho depois do
 * carregamento. Gravar de novo custa uma chamada a mais por passo, mas é correto por construção:
 * o `persistir()` de cada passo já é reenvio idempotente.
 *
 * A gravação segue a ordem das dependências (`ordemDeGravacao()`), não a da tela, e as pendências
 * voltam na ordem da tela, para quem lê "Passo 1" achar o primeiro passo realmente incompleto.
 *
 * O operador pode ter navegado para outro processo com a varredura ainda correndo: continuar
 * chamaria `persistir()` dos passos seguintes contra o rascunho do processo NOVO. Sai calada, e
 * `publicar()` confere a geração de novo ao voltar.
 */
async function gravarPassosAnteriores(conducao: ConducaoDoWizard): Promise<PendenciaDoPasso[]> {
  const pendencias = await gravarNaOrdem(conducao);
  if (pendencias === null) return [];
  return pendencias.sort((a, b) => a.indice - b.indice);
}

/**
 * A classificação é conferida contra os critérios que o servidor tem: com os critérios recusados,
 * gravá-la só repetiria a recusa como se fosse falha dela. Cada passo fica com a sua pendência mais
 * nova, porque os critérios adiados são tentados depois de cada passo aceito; gravados numa
 * tentativa posterior, a recusa anterior sai. `null` quando o operador trocou de processo no meio
 * da varredura.
 */
async function gravarNaOrdem(conducao: ConducaoDoWizard): Promise<PendenciaDoPasso[] | null> {
  const geracao = conducao.store.geracao();
  const dosCriterios = conducao.indiceDoPassoPosClassificacao();
  const pendencias = new Map<number, PendenciaDoPasso>();
  let criteriosRecusados = false;
  for (const index of ordemDeGravacao(conducao)) {
    if (criteriosRecusados && conducao.passoNo(index)?.gravaAClassificacao) continue;
    const novas = await gravarPasso(conducao, index);
    if (geracao !== conducao.store.geracao()) return null;
    for (const nova of novas) pendencias.set(nova.indice, nova);
    criteriosRecusados ||= index === dosCriterios && novas.length > 0;
  }
  if (!criteriosRecusados) retirarRecusaDosCriteriosGravados(conducao, pendencias);
  return [...pendencias.values()];
}

/** Só a gravação aceita encerra o adiamento: a recusa de uma tentativa anterior deixa de valer. */
function retirarRecusaDosCriteriosGravados(
  conducao: ConducaoDoWizard,
  pendencias: Map<number, PendenciaDoPasso>,
): void {
  if (conducao.store.classificacao.desempatePendenteDeGravacao()) return;
  pendencias.delete(conducao.indiceDoPassoPosClassificacao());
}

/**
 * Confere localmente antes de gravar, para não mandar ao servidor o comando de um passo que o
 * operador ainda não terminou de preencher, e para manter a ordem e o texto de
 * `validarRascunho()`: quem lê "Passo 1" quer o primeiro passo REALMENTE incompleto.
 */
async function gravarPasso(conducao: ConducaoDoWizard, index: number): Promise<PendenciaDoPasso[]> {
  const validator = conducao.passoNo(index);
  if (validator === undefined) return [];

  const conferencia = validator.validar();
  if (!conferencia.valid) {
    return [{ indice: index, mensagens: mensagensDe(conferencia), daGravacao: false }];
  }

  if (!validator.persistir) return [];

  return persistirPasso(conducao, index, validator);
}

async function persistirPasso(
  conducao: ConducaoDoWizard,
  index: number,
  validator: NonNullable<ReturnType<ConducaoDoWizard['passoNo']>>,
): Promise<PendenciaDoPasso[]> {
  const geracao = conducao.store.geracao();
  const commit = await conducao.persistirEmSequencia(
    validator,
    GRAVACAO_SEM_RESUMO,
    conducao.store.labels[index],
  );
  return geracao === conducao.store.geracao() ? pendenciasDaGravacao(conducao, index, commit) : [];
}

/** Uma recusa sem mensagem não vira pendência; a gravação aceita segue para o desempate pendente. */
async function pendenciasDaGravacao(
  conducao: ConducaoDoWizard,
  index: number,
  commit: ValidacaoDoPasso,
): Promise<PendenciaDoPasso[]> {
  if (commit.valid) return gravarDesempatePendente(conducao);
  if (commit.messages?.length === 0) return [];
  const referencia = commit.referenciaAoSuporte;
  return [{ indice: index, mensagens: mensagensDe(commit), referencia, daGravacao: true }];
}

async function gravarDesempatePendente(conducao: ConducaoDoWizard): Promise<PendenciaDoPasso[]> {
  const recusa = await conducao.gravarDesempatePendente();
  if (recusa === null || recusa.mensagens.length === 0) return [];
  return [{ ...recusa, daGravacao: true }];
}

/** O índice acompanha as causas para a varredura, que grava fora da ordem da tela, listar na ordem dela. */
interface PendenciaDoPasso {
  readonly indice: number;
  readonly mensagens: readonly string[];
  readonly referencia?: ReferenciaAoSuporte;
  readonly daGravacao: boolean;
}

/** Uma linha por causa, cada uma com o passo, e uma referência por passo. */
function erroDasPendencias(
  conducao: ConducaoDoWizard,
  pendencias: readonly PendenciaDoPasso[],
): ErroDoPasso {
  return {
    mensagens: pendencias.flatMap(({ indice, mensagens }) =>
      mensagens.map((mensagem) => conducao.pendenciaDoPasso(indice, [mensagem])),
    ),
    referencias: pendencias.flatMap((pendencia) =>
      conducao.referenciasDoPasso(pendencia.indice, pendencia.referencia),
    ),
  };
}
