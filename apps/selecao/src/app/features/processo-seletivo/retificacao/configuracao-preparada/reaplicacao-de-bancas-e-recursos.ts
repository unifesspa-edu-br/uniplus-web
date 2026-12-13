import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoBanca,
} from '@uniplus/shared-data/selecao';
import { versoesDiferentes } from '../../wizard/shared/comparacao-de-versoes-do-processo';
import { comCampo, comLista } from '../../wizard/documento/edicoes/secao-do-documento';
import { semCamposSomenteDeLeitura } from './sem-campos-somente-de-leitura';
import type { InclusaoEmConflito } from './conflitos-com-edicao';
import { conflitoDaBanca } from './conflito-da-banca';
import { escolherBancaComItens } from './reaplicacao-dos-itens-de-conferencia';

type Documento = DocumentoDaConfiguracao;
type Banca = DocumentoDaConfiguracaoBanca;
type Fase = NonNullable<NonNullable<Documento['cronograma']>['fases']>[number];
type Etapa = NonNullable<Documento['etapas']>[number];
type Lugar = {
  chave: string;
  nome: string;
  bancas: readonly Banca[];
  recurso: unknown;
  publicacoes: unknown;
  divisao: unknown;
  limpo?: Lugar;
};
type Contexto = {
  antigos: Lugar[];
  novos: Lugar[];
  editados: Lugar[];
  conflitos: InclusaoEmConflito[];
  chavesNovas: Set<string>;
};

function fases(documento: Documento): Lugar[] {
  return (documento.cronograma?.fases ?? []).map((fase) => ({
    chave: fase.chave,
    nome: fase.tipoFaseNome || fase.tipoFaseCodigo || fase.chave,
    bancas: fase.bancasRequeridas ?? [],
    recurso: fase.regraRecurso,
    publicacoes: fase.publicacoesPrevistas,
    divisao: undefined,
  }));
}

function etapas(documento: Documento): Lugar[] {
  return (documento.etapas ?? []).map((etapa) => ({
    chave: etapa.chave,
    nome: etapa.nome || etapa.chave,
    bancas: etapa.bancas ?? [],
    recurso: etapa.recursos,
    publicacoes: etapa.publicacoesPrevistas,
    divisao: etapa.regraDeDivisaoDeVotos,
  }));
}

function unico<T extends { chave: string }>(itens: readonly T[], chave: string): T | undefined {
  const encontrados = itens.filter((item) => item.chave === chave);
  return encontrados.length === 1 ? encontrados[0] : undefined;
}

function registrar(
  contexto: Contexto,
  parte: 'banca' | 'recurso' | 'fase' | 'etapa',
  chave: string,
  nome: string,
): void {
  contexto.conflitos.push({ parte, chave, nome });
}

function sobreporEditado(
  editado: unknown,
  novo: unknown,
  limpo: unknown,
  anterior: unknown,
): unknown {
  if (Array.isArray(editado) && Array.isArray(limpo))
    return sobreporLista(editado, novo, limpo, anterior);
  if (!editado || typeof editado !== 'object' || !limpo || typeof limpo !== 'object')
    return editado;
  return sobreporCampos(editado, novo, limpo, anterior);
}

function sobreporLista(
  editado: unknown[],
  novo: unknown,
  limpo: unknown[],
  anterior: unknown,
): unknown[] {
  const atuais = Array.isArray(novo) ? novo : [];
  const anteriores = Array.isArray(anterior) ? anterior : [];
  return editado.map((item, indice) =>
    sobreporEditado(item, atuais[indice], limpo[indice], anteriores[indice]),
  );
}

function sobreporCampos(editado: object, novo: unknown, limpo: object, anterior: unknown): object {
  const resultado: Record<string, unknown> = { ...(novo && typeof novo === 'object' ? novo : {}) };
  const editados = editado as Record<string, unknown>;
  const anteriores =
    anterior && typeof anterior === 'object' ? (anterior as Record<string, unknown>) : {};
  removerCamposRetirados(resultado, anteriores, limpo);
  for (const chave of Object.keys(limpo))
    resultado[chave] = sobreporEditado(
      editados[chave],
      resultado[chave],
      (limpo as Record<string, unknown>)[chave],
      anteriores[chave],
    );
  return resultado;
}

function removerCamposRetirados(
  resultado: Record<string, unknown>,
  anterior: object,
  limpo: object,
): void {
  for (const chave of Object.keys(anterior)) if (!(chave in limpo)) delete resultado[chave];
}

function houveConflito(contexto: Contexto, lugares: [Lugar, Lugar, Lugar], chave: string): boolean {
  const [antigo, , novo] = lugares;
  const ocupada = !unico(antigo.bancas, chave) && !unico(novo.bancas, chave);
  return (
    (ocupada && contexto.chavesNovas.has(chave)) ||
    versoesDiferentes(
      unico(antigo.limpo?.bancas ?? [], chave),
      unico(novo.limpo?.bancas ?? [], chave),
    )
  );
}

function escolherBanca(
  contexto: Contexto,
  lugares: [Lugar, Lugar, Lugar],
  chave: string,
): Banca | undefined {
  return escolherBancaComItens(lugares, chave, contexto.conflitos, (atuais) =>
    escolherBancaInteira(contexto, atuais, chave),
  );
}

function escolherBancaInteira(
  contexto: Contexto,
  lugares: [Lugar, Lugar, Lugar],
  chave: string,
): Banca | undefined {
  const [antigo, editado, novo] = lugares;
  const editada = unico(editado.bancas, chave);
  const nova = unico(novo.bancas, chave);
  const limpa = (item: Lugar) => unico(item.limpo?.bancas ?? [], chave);
  if (!versoesDiferentes(limpa(antigo), limpa(editado))) return nova;
  if (!houveConflito(contexto, lugares, chave))
    return sobreporEditado(editada, nova, limpa(editado), limpa(antigo)) as Banca | undefined;
  registrarBanca(contexto, editada ?? unico(antigo.bancas, chave));
  return nova;
}

function registrarBanca(contexto: Contexto, banca: Banca | undefined): void {
  if (banca) contexto.conflitos.push(conflitoDaBanca(banca));
}

function reaplicarBancas(
  contexto: Contexto,
  antigo: Lugar,
  editado: Lugar,
  novo: Lugar,
): readonly Banca[] {
  if ([antigo, editado, novo].some(temBancasRepetidas))
    return bancasAmbiguas(contexto, antigo, editado, novo);
  const bancas = [...novo.bancas, ...antigo.bancas, ...editado.bancas];
  const chaves = new Set(bancas.map((banca) => banca.chave));
  return [...chaves].flatMap((chave) => {
    const banca = escolherBanca(contexto, [antigo, editado, novo], chave);
    return banca ? [banca] : [];
  });
}

function temBancasRepetidas(lugar: Lugar): boolean {
  return new Set(lugar.bancas.map((banca) => banca.chave)).size !== lugar.bancas.length;
}

function bancasAmbiguas(
  contexto: Contexto,
  antigo: Lugar,
  editado: Lugar,
  novo: Lugar,
): readonly Banca[] {
  const chaves = new Set([...antigo.bancas, ...editado.bancas].map((banca) => banca.chave));
  for (const chave of chaves) conflitoDaBancaAmbigua(contexto, antigo, editado, chave);
  return novo.bancas;
}

function conflitoDaBancaAmbigua(
  contexto: Contexto,
  antigo: Lugar,
  editado: Lugar,
  chave: string,
): void {
  const anteriores = antigo.limpo?.bancas.filter((banca) => banca.chave === chave);
  const editadas = editado.limpo?.bancas.filter((banca) => banca.chave === chave);
  if (!versoesDiferentes(anteriores, editadas)) return;
  registrarBanca(
    contexto,
    editado.bancas.find((banca) => banca.chave === chave) ??
      antigo.bancas.find((banca) => banca.chave === chave),
  );
}

function recurso(contexto: Contexto, antigo: Lugar, editado: Lugar, novo: Lugar): unknown {
  if (!versoesDiferentes(antigo.limpo?.recurso, editado.limpo?.recurso)) return novo.recurso;
  if (!versoesDiferentes(antigo.limpo?.recurso, novo.limpo?.recurso))
    return sobreporEditado(
      editado.recurso,
      novo.recurso,
      editado.limpo?.recurso,
      antigo.limpo?.recurso,
    );
  registrar(contexto, 'recurso', antigo.chave, antigo.nome);
  return novo.recurso;
}

function campoDoLugar(
  contexto: Contexto,
  lugares: [Lugar, Lugar, Lugar],
  campo: 'publicacoes' | 'divisao',
  parte: 'fase' | 'etapa',
): unknown {
  const [antigo, editado, novo] = lugares;
  if (!versoesDiferentes(antigo.limpo?.[campo], editado.limpo?.[campo])) return novo[campo];
  if (!versoesDiferentes(antigo.limpo?.[campo], novo.limpo?.[campo]))
    return sobreporCampoDoLugar(lugares, campo);
  registrar(contexto, parte, antigo.chave, antigo.nome);
  return novo[campo];
}

function sobreporCampoDoLugar(lugares: [Lugar, Lugar, Lugar], campo: 'publicacoes' | 'divisao') {
  const [antigo, editado, novo] = lugares;
  return sobreporEditado(
    editado[campo],
    novo[campo],
    editado.limpo?.[campo],
    antigo.limpo?.[campo],
  );
}

function lugar(contexto: Contexto, novo: Lugar, parte: 'fase' | 'etapa'): Lugar {
  const antigo = unico(contexto.antigos, novo.chave);
  const editado = unico(contexto.editados, novo.chave);
  if (!antigo || !editado || !unico(contexto.novos, novo.chave)) return novo;
  return {
    ...novo,
    bancas: reaplicarBancas(contexto, antigo, editado, novo),
    recurso: recurso(contexto, antigo, editado, novo),
    publicacoes: campoDoLugar(contexto, [antigo, editado, novo], 'publicacoes', parte),
    divisao: campoDoLugar(contexto, [antigo, editado, novo], 'divisao', parte),
  };
}

function conflitosDeLugaresAusentes(contexto: Contexto, parte: 'fase' | 'etapa'): void {
  for (const antigo of contexto.antigos) {
    const editado = unico(contexto.editados, antigo.chave);
    if (!editado || unico(contexto.novos, antigo.chave)) continue;
    conflitosDoLugarAusente(contexto, antigo, editado);
    if (
      versoesDiferentes(antigo.limpo?.publicacoes, editado.limpo?.publicacoes) ||
      versoesDiferentes(antigo.limpo?.divisao, editado.limpo?.divisao)
    )
      registrar(contexto, parte, antigo.chave, antigo.nome);
  }
}

function conflitosDoLugarAusente(contexto: Contexto, antigo: Lugar, editado: Lugar): void {
  const chaves = new Set([...antigo.bancas, ...editado.bancas].map((item) => item.chave));
  for (const chave of chaves) conflitoDaBancaAusente(contexto, antigo, editado, chave);
  if (versoesDiferentes(antigo.limpo?.recurso, editado.limpo?.recurso))
    registrar(contexto, 'recurso', antigo.chave, antigo.nome);
}

function conflitoDaBancaAusente(
  contexto: Contexto,
  antigo: Lugar,
  editado: Lugar,
  chave: string,
): void {
  const antes = unico(antigo.limpo?.bancas ?? [], chave);
  const depois = unico(editado.limpo?.bancas ?? [], chave);
  if (!versoesDiferentes(antes, depois)) return;
  const banca = unico(editado.bancas, chave) ?? unico(antigo.bancas, chave);
  registrarBanca(contexto, banca);
}

function atualizarFase(fase: Fase, atualizado: Lugar): Fase {
  const comBancas = comLista(fase, 'bancasRequeridas', atualizado.bancas);
  const comRecurso = comCampo(
    comBancas,
    'regraRecurso',
    atualizado.recurso as Fase['regraRecurso'],
  );
  return comCampo(
    comRecurso,
    'publicacoesPrevistas',
    atualizado.publicacoes as Fase['publicacoesPrevistas'],
  );
}

function atualizarEtapa(etapa: Etapa, atualizado: Lugar): Etapa {
  const comBancas = comLista(etapa, 'bancas', atualizado.bancas);
  const comRecurso = comCampo(comBancas, 'recursos', atualizado.recurso as Etapa['recursos']);
  const comPublicacoes = comCampo(
    comRecurso,
    'publicacoesPrevistas',
    atualizado.publicacoes as Etapa['publicacoesPrevistas'],
  );
  return comCampo(
    comPublicacoes,
    'regraDeDivisaoDeVotos',
    atualizado.divisao as Etapa['regraDeDivisaoDeVotos'],
  );
}

function aplicarFases(documento: Documento, lugares: Lugar[]): Documento {
  const cronograma = documento.cronograma;
  if (!cronograma?.fases) return documento;
  const fasesAtuais = cronograma.fases.map((fase) => {
    const atual = unico(lugares, fase.chave);
    return atual ? atualizarFase(fase, atual) : fase;
  });
  return { ...documento, cronograma: { ...cronograma, fases: fasesAtuais } };
}

function aplicarEtapas(documento: Documento, lugares: Lugar[]): Documento {
  if (!documento.etapas) return documento;
  const etapasAtuais = documento.etapas.map((etapa) => {
    const atual = unico(lugares, etapa.chave);
    return atual ? atualizarEtapa(etapa, atual) : etapa;
  });
  return { ...documento, etapas: etapasAtuais };
}

function aplicar(documento: Documento, fasesNovas: Lugar[], etapasNovas: Lugar[]): Documento {
  const resultado = aplicarEtapas(aplicarFases(documento, fasesNovas), etapasNovas);
  return versoesDiferentes(documento, resultado) ? resultado : documento;
}

function comLimpos(originais: Lugar[], limpos: Lugar[]): Lugar[] {
  return originais.map((item, indice) => ({ ...item, limpo: limpos[indice] }));
}

function preparar(
  antigos: Lugar[],
  novos: Lugar[],
  editados: Lugar[],
  estado: Pick<Contexto, 'conflitos' | 'chavesNovas'> & { parte: 'fase' | 'etapa' },
): Lugar[] {
  const contexto = { antigos, novos, editados, ...estado };
  conflitosDeLugaresAusentes(contexto, estado.parte);
  return novos.map((novo) => lugar(contexto, novo, estado.parte));
}

export function reaplicarEdicoesDeBancasERecursos(
  base: Documento | undefined,
  nova: Documento,
  editado: Documento | null,
) {
  const conflitos: InclusaoEmConflito[] = [];
  if (!base || !editado) return { conflitos, aplicar: (documento: Documento) => documento };
  return prepararReaplicacao([base, nova, editado], conflitos);
}

function prepararReaplicacao(
  documentos: [Documento, Documento, Documento],
  conflitos: InclusaoEmConflito[],
) {
  const limpa = documentos.map(semCamposSomenteDeLeitura);
  const chavesNovas = chavesDasBancas(documentos[1]);
  const estado = { conflitos, chavesNovas };
  const fasesNovas = prepararLugares(documentos, limpa, { ...estado, parte: 'fase' }, fases);
  const etapasNovas = prepararLugares(documentos, limpa, { ...estado, parte: 'etapa' }, etapas);
  return {
    conflitos,
    aplicar: (documento: Documento) => aplicar(documento, fasesNovas, etapasNovas),
  };
}

function chavesDasBancas(documento: Documento): Set<string> {
  const lugares = [...fases(documento), ...etapas(documento)];
  return new Set(lugares.flatMap((lugar) => lugar.bancas.map((banca) => banca.chave)));
}

function prepararLugares(
  documentos: Documento[],
  limpos: Documento[],
  estado: Pick<Contexto, 'conflitos' | 'chavesNovas'> & { parte: 'fase' | 'etapa' },
  listar: (documento: Documento) => Lugar[],
): Lugar[] {
  const lugares = documentos.map((documento, indice) =>
    comLimpos(listar(documento), listar(limpos[indice])),
  );
  return preparar(lugares[0], lugares[1], lugares[2], estado);
}
