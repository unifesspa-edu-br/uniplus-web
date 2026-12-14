import { conteudoIgualSemOrdemDeChaves as conteudoIgual } from '@uniplus/shared-utils';
import type { SimulacaoDoFormulario, ValorJson } from '@uniplus/shared-inscricao/formulario';

import { reaplicarListaDeEspera } from './reaplicacao-da-lista-de-espera';
import { registrarIncompatibilidadeDasOfertas } from './incompatibilidade-das-ofertas';
import type { OfertasEscolhidas } from './corpo-da-inscricao';
import { nomearAvisoDaOcorrencia } from './nome-do-aviso-de-grupo';
import type { FormularioCarregado } from './formularios-da-inscricao';
import type { InscricaoCarregada } from './leitura-da-inscricao';
import {
  mudancas,
  type AvisoDeEdicao,
  type EdicaoDoFormulario,
  type EdicoesNaoSalvas,
  type Grupo,
  type Item,
  type Mudanca,
  type Ocorrencia,
  type ResultadoDasEdicoes,
  type Termo,
} from './tipos-das-edicoes-nao-salvas';

function definicaoDoItem(item: Item): unknown {
  return [item.apresentacao.tipoDeCampo.codigo, item.formato?.codigo, item.valoresSelecionaveis];
}

function definicaoDoGrupo(grupo: Grupo): unknown {
  return [
    grupo.ocorrencias,
    grupo.subitens.map((item) => [item.dadoCodigo, definicaoDoItem(item)]),
  ];
}

interface ContextoDaReaplicacao {
  readonly naoReaplicadas: AvisoDeEdicao[];
  readonly divergentes: AvisoDeEdicao[];
}

interface DadosDaReaplicacao {
  edicao: EdicaoDoFormulario;
  novo: FormularioCarregado | undefined;
  contexto: ContextoDaReaplicacao;
}

function registrarDivergencia(
  contexto: ContextoDaReaplicacao,
  aviso: AvisoDeEdicao,
  mudanca: Mudanca<unknown>,
  gravado: unknown,
): void {
  if (!conteudoIgual(mudanca.anterior, gravado) && !conteudoIgual(mudanca.valor, gravado)) {
    contexto.divergentes.push({ ...aviso, motivo: 'divergente', valorGravado: gravado });
  }
}

interface DefinicaoDoAviso {
  codigo: string;
  rotulo: string;
  presente: boolean;
  igual: boolean;
  tipo: AvisoDeEdicao['tipo'];
}

function avisoDaDefinicao(
  dados: DadosDaReaplicacao,
  campo: DefinicaoDoAviso,
): AvisoDeEdicao | undefined {
  const aviso: AvisoDeEdicao = {
    formularioCodigo: dados.edicao.anterior.formulario.codigo,
    codigo: campo.codigo,
    rotulo: campo.rotulo,
    motivo: campo.presente ? 'mudou' : 'retirada',
    tipo: campo.tipo,
  };
  if (campo.presente && campo.igual) return aviso;
  dados.contexto.naoReaplicadas.push(aviso);
  return undefined;
}

function avisoParaResposta(codigo: string, dados: DadosDaReaplicacao): AvisoDeEdicao | undefined {
  const { edicao, novo } = dados;
  const antigo = edicao.anterior.formulario.formulario.coleta.itens.find(
    (item) => item.dadoCodigo === codigo,
  );
  const atual = novo?.formulario.formulario.coleta.itens.find((item) => item.dadoCodigo === codigo);
  if (!antigo) return undefined;
  return avisoDaDefinicao(dados, {
    codigo,
    rotulo: antigo.apresentacao.rotulo,
    tipo: 'resposta',
    presente: !!atual,
    igual: !!atual && conteudoIgual(definicaoDoItem(antigo), definicaoDoItem(atual)),
  });
}

function reaplicarResposta(
  codigo: string,
  mudanca: Mudanca<ValorJson>,
  dados: DadosDaReaplicacao,
  respostas: Record<string, ValorJson>,
): void {
  const aviso = avisoParaResposta(codigo, dados);
  if (!aviso) return;
  const { contexto } = dados;
  registrarDivergencia(contexto, aviso, mudanca, dados.novo?.gravado.respostas?.[codigo]);
  if (mudanca.valor === undefined) delete respostas[codigo];
  else respostas[codigo] = mudanca.valor;
}

function reaplicarRespostas(
  edicao: EdicaoDoFormulario,
  novo: FormularioCarregado | undefined,
  contexto: ContextoDaReaplicacao,
): Record<string, ValorJson> {
  const respostas = { ...novo?.inicial.respostas };
  for (const [codigo, mudanca] of Object.entries(edicao.respostas)) {
    reaplicarResposta(codigo, mudanca, { edicao, novo, contexto }, respostas);
  }
  return respostas;
}

function reaplicarOcorrencia(
  mudanca: Mudanca<Ocorrencia>,
  resultado: Map<string, Ocorrencia>,
  aviso: AvisoDeEdicao,
  contexto: ContextoDaReaplicacao,
): void {
  const id = (mudanca.valor ?? mudanca.anterior)?.id;
  if (!id) return;
  const gravada = resultado.get(id);
  const avisoDaOcorrencia = { ...aviso, ocorrenciaId: id, ocorrenciaRemovida: !mudanca.valor };
  registrarDivergenciasDaOcorrencia(mudanca, gravada, avisoDaOcorrencia, contexto);
  if (mudanca.valor) resultado.set(id, reaplicarCamposDaOcorrencia(mudanca, gravada));
  else resultado.delete(id);
}

function registrarDivergenciasDaOcorrencia(
  mudanca: Mudanca<Ocorrencia>,
  gravada: Ocorrencia | undefined,
  aviso: AvisoDeEdicao,
  contexto: ContextoDaReaplicacao,
): void {
  if (mudanca.anterior && mudanca.valor && gravada)
    registrarDivergenciasDosCampos(mudanca, gravada, aviso, contexto);
  else registrarDivergencia(contexto, aviso, mudanca, gravada);
}

function registrarDivergenciasDosCampos(
  mudanca: Mudanca<Ocorrencia>,
  gravada: Ocorrencia,
  aviso: AvisoDeEdicao,
  contexto: ContextoDaReaplicacao,
): void {
  const alteradas = mudancas(mudanca.anterior?.respostas ?? {}, mudanca.valor?.respostas ?? {});
  for (const [codigo, alteracao] of Object.entries(alteradas)) {
    const avisoDoCampo = { ...aviso, campoDoGrupo: codigo };
    registrarDivergencia(contexto, avisoDoCampo, alteracao, gravada.respostas?.[codigo]);
  }
}

function reaplicarOcorrencias(
  ocorrencias: readonly Ocorrencia[],
  mudancas: readonly Mudanca<Ocorrencia>[],
  aviso: AvisoDeEdicao,
  contexto: ContextoDaReaplicacao,
): Ocorrencia[] {
  const resultado = new Map(ocorrencias.map((ocorrencia) => [ocorrencia.id, ocorrencia]));
  for (const mudanca of mudancas) {
    reaplicarOcorrencia(mudanca, resultado, aviso, contexto);
  }
  return [...resultado.values()];
}

function reaplicarCamposDaOcorrencia(
  mudanca: Mudanca<Ocorrencia>,
  gravada: Ocorrencia | undefined,
): Ocorrencia {
  if (!mudanca.anterior || !gravada || !mudanca.valor) return mudanca.valor as Ocorrencia;
  const respostas = { ...gravada.respostas };
  const alteradas = mudancas(mudanca.anterior.respostas ?? {}, mudanca.valor.respostas ?? {});
  for (const [codigo, alteracao] of Object.entries(alteradas)) {
    if (alteracao.valor === undefined) delete respostas[codigo];
    else respostas[codigo] = alteracao.valor;
  }
  return { ...mudanca.valor, respostas };
}

function avisoParaGrupo(codigo: string, dados: DadosDaReaplicacao): AvisoDeEdicao | undefined {
  const { edicao, novo } = dados;
  const antigo = edicao.anterior.formulario.formulario.coleta.grupos.find(
    (grupo) => grupo.codigo === codigo,
  );
  const atual = novo?.formulario.formulario.coleta.grupos.find((grupo) => grupo.codigo === codigo);
  if (!antigo) return undefined;
  return avisoDaDefinicao(dados, {
    codigo,
    rotulo: antigo.rotulo,
    tipo: 'grupo',
    presente: !!atual,
    igual: !!atual && conteudoIgual(definicaoDoGrupo(antigo), definicaoDoGrupo(atual)),
  });
}

function reaplicarGrupo(
  codigo: string,
  alteracoes: readonly Mudanca<Ocorrencia>[],
  dados: DadosDaReaplicacao,
  grupos: Record<string, readonly Ocorrencia[] | null>,
): void {
  const aviso = avisoParaGrupo(codigo, dados);
  if (!aviso) return;
  const { contexto } = dados;
  const anteriores = grupos[codigo] ?? [];
  const inicio = contexto.divergentes.length;
  const resultado = reaplicarOcorrencias(anteriores, alteracoes, aviso, contexto);
  nomearDivergenciasDoGrupo(dados, codigo, { resultado, anteriores, inicio });
  grupos[codigo] = resultado;
}

function nomearDivergenciasDoGrupo(
  dados: DadosDaReaplicacao,
  codigo: string,
  posicoes: { resultado: readonly Ocorrencia[]; anteriores: readonly Ocorrencia[]; inicio: number },
): void {
  const { inicio } = posicoes;
  const grupo = dados.edicao.anterior.formulario.formulario.coleta.grupos.find(
    (g) => g.codigo === codigo,
  );
  for (let i = inicio; i < dados.contexto.divergentes.length; i++) {
    const aviso = dados.contexto.divergentes[i];
    dados.contexto.divergentes[i] = nomearAvisoDaOcorrencia(aviso, grupo, posicoes);
  }
}

function reaplicarGrupos(
  edicao: EdicaoDoFormulario,
  novo: FormularioCarregado | undefined,
  contexto: ContextoDaReaplicacao,
): NonNullable<SimulacaoDoFormulario['grupos']> {
  const grupos = { ...novo?.inicial.grupos };
  for (const [codigo, alteracoes] of Object.entries(edicao.grupos)) {
    reaplicarGrupo(codigo, alteracoes, { edicao, novo, contexto }, grupos);
  }
  return grupos;
}

function mesmoTermo(a: Termo, b: Termo): boolean {
  return a.versaoId === b.versaoId && a.conteudo.hashVersao === b.conteudo.hashVersao;
}

function avisoParaTermo(codigo: string, dados: DadosDaReaplicacao): AvisoDeEdicao | undefined {
  const { edicao, novo } = dados;
  const antigo = edicao.anterior.formulario.formulario.termos.find(
    (termo) => termo.codigo === codigo,
  );
  const atual = novo?.formulario.formulario.termos.find((termo) => termo.codigo === codigo);
  if (!antigo) return undefined;
  return avisoDaDefinicao(dados, {
    codigo,
    rotulo: antigo.conteudo.nome,
    tipo: 'termo',
    presente: !!atual,
    igual: !!atual && mesmoTermo(antigo, atual),
  });
}

function reaplicarTermo(
  codigo: string,
  mudanca: Mudanca<boolean>,
  dados: DadosDaReaplicacao,
  aceitos: Set<string>,
): void {
  const aviso = avisoParaTermo(codigo, dados);
  if (!aviso) return;
  const { contexto } = dados;
  registrarDivergencia(contexto, aviso, mudanca, aceitos.has(codigo));
  if (mudanca.valor) aceitos.add(codigo);
  else aceitos.delete(codigo);
}

function reaplicarTermos(
  edicao: EdicaoDoFormulario,
  novo: FormularioCarregado | undefined,
  contexto: ContextoDaReaplicacao,
): string[] {
  const aceitos = new Set(novo?.termosAceitos ?? []);
  for (const [codigo, mudanca] of Object.entries(edicao.termos)) {
    reaplicarTermo(codigo, mudanca, { edicao, novo, contexto }, aceitos);
  }
  return [...aceitos];
}

function reaplicarFormulario(
  edicao: EdicaoDoFormulario,
  novo: FormularioCarregado | undefined,
  contexto: ContextoDaReaplicacao,
): FormularioCarregado | undefined {
  const respostas = reaplicarRespostas(edicao, novo, contexto);
  const grupos = reaplicarGrupos(edicao, novo, contexto);
  const termosAceitos = reaplicarTermos(edicao, novo, contexto);
  return novo && formularioComEdicoes(novo, { ...novo.inicial, respostas, grupos }, termosAceitos);
}

function formularioComEdicoes(
  novo: FormularioCarregado,
  inicial: SimulacaoDoFormulario,
  termosAceitos: string[],
): FormularioCarregado {
  return { ...novo, baseExibida: novo.inicial, inicial, termosAceitos };
}

function ofertaAindaPermitida(
  codigo: keyof OfertasEscolhidas,
  valor: string | null | undefined,
  carga: InscricaoCarregada,
): boolean {
  return (
    !valor ||
    (carga.ofertas.some((oferta) => oferta.id === valor) &&
      (codigo !== 'ofertaCursoSegundaOpcaoId' || carga.numeroDeOpcoes !== 1))
  );
}

function avisoDaOferta(codigo: keyof OfertasEscolhidas): AvisoDeEdicao {
  return {
    formularioCodigo: null,
    tipo: 'curso',
    codigo,
    rotulo: codigo === 'ofertaCursoId' ? 'Curso' : '2ª opção',
    motivo: 'retirada',
  };
}

function avisoDaOfertaIndisponivel(aviso: AvisoDeEdicao, carga: InscricaoCarregada): AvisoDeEdicao {
  const motivo =
    aviso.codigo === 'ofertaCursoSegundaOpcaoId' && carga.numeroDeOpcoes === 1
      ? 'segunda-opcao-indisponivel'
      : 'retirada';
  return { ...aviso, motivo };
}

function reaplicarOferta(
  codigo: keyof OfertasEscolhidas,
  dados: { edicoes: EdicoesNaoSalvas; carga: InscricaoCarregada; contexto: ContextoDaReaplicacao },
  resultado: { -readonly [K in keyof OfertasEscolhidas]: OfertasEscolhidas[K] },
): void {
  const { edicoes, carga, contexto } = dados;
  const mudanca = edicoes.ofertas[codigo];
  if (!mudanca) return;
  const aviso = avisoDaOferta(codigo);
  if (!ofertaAindaPermitida(codigo, mudanca.valor, carga)) {
    return void contexto.naoReaplicadas.push(avisoDaOfertaIndisponivel(aviso, carga));
  }
  registrarDivergencia(contexto, aviso, mudanca, resultado[codigo]);
  resultado[codigo] = mudanca.valor ?? null;
}

function reaplicarOfertas(
  edicoes: EdicoesNaoSalvas,
  carga: InscricaoCarregada,
  contexto: ContextoDaReaplicacao,
): OfertasEscolhidas {
  const gravadas = carga.inscricao.escolhasDeCurso;
  const resultado = {
    ofertaCursoId: gravadas.ofertaCursoId,
    ofertaCursoSegundaOpcaoId: gravadas.ofertaCursoSegundaOpcaoId ?? null,
  };
  for (const codigo of ['ofertaCursoId', 'ofertaCursoSegundaOpcaoId'] as const) {
    reaplicarOferta(codigo, { edicoes, carga, contexto }, resultado);
  }
  return registrarIncompatibilidadeDasOfertas(resultado, gravadas, contexto.divergentes);
}

function formulariosReaplicados(
  edicoes: EdicoesNaoSalvas,
  carga: InscricaoCarregada,
  contexto: ContextoDaReaplicacao,
) {
  return new Map(
    edicoes.formularios.map((edicao) => {
      const codigo = edicao.anterior.formulario.codigo;
      const novo = carga.formularios.find((formulario) => formulario.formulario.codigo === codigo);
      return [codigo, reaplicarFormulario(edicao, novo, contexto)];
    }),
  );
}

export function reaplicarEdicoes(
  edicoes: EdicoesNaoSalvas,
  carga: InscricaoCarregada,
): ResultadoDasEdicoes {
  const contexto: ContextoDaReaplicacao = { naoReaplicadas: [], divergentes: [] };
  const substituicoes = formulariosReaplicados(edicoes, carga, contexto);
  const formularios = carga.formularios.map(
    (formulario) => substituicoes.get(formulario.formulario.codigo) ?? formulario,
  );
  const ofertas = reaplicarOfertas(edicoes, carga, contexto);
  const respostaDaLista = reaplicarListaDeEspera(edicoes, carga, ofertas, contexto);
  return { formularios, ofertas, respostaDaLista, ...contexto };
}
