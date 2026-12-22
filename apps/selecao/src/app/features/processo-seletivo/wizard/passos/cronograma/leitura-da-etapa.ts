import type { Signal } from '@angular/core';
import type { FormGroup } from '@angular/forms';

import { CaraterEtapaCodigo } from '@uniplus/shared-data/selecao';
import {
  PAPEL_DEFINITIVO,
  PAPEL_PRELIMINAR,
  type ProdutoDaFase,
  type RecursoDaEtapa,
} from '../../processo-seletivo.models';
import { rotuloDaFormaDeAvaliacao } from '../../shared/forma-de-avaliacao';
import { decimalLido, textoDaSoma } from '../../shared/itens-de-avaliacao';
import { leituraDoCampoDecimal } from '../../shared/numero-do-campo';
import { identificacaoDaBanca } from '../../shared/bancas/lista-de-bancas';
import { bancaLida, type BancaLida } from '../../shared/bancas/banca-lida';
import { parametrosEmTexto } from '../../shared/configuracao-do-recurso/leitura-dos-parametros';
import type { CatalogoDeAtos } from './catalogos/catalogo-de-atos.service';
import type { CatalogoDeTiposDeEtapa } from './catalogos/catalogo-de-tipos-de-etapa.service';
import type { EtapaForm } from './cronograma-form';
import {
  etapaDeclaraNotaMaxima,
  etapaDeNotaDoEnem,
  etapaEhDeAvaliacaoHumana,
  nomeDoTipoDaEtapaNoFormulario,
  etapaUsaEscalaDeAtendimento,
} from './declaracoes-da-etapa';
import { caracteresAdmitidos, eliminaPorCarater, pontuaPorCarater } from './regras-da-etapa';

/** O que a consulta da etapa lê dos catálogos, para nomear ato e tipo (a banca vem da cópia guardada). */
export type CatalogosDaLeitura = Pick<CatalogoDeAtos, 'rotuloDoAto'> &
  Pick<CatalogoDeTiposDeEtapa, 'tipoEtapaPorId'> & {
    /** O nome do tipo de decisão como o processo lido o traz. */
    readonly rotuloDoTipoDeDecisao: Signal<(codigo: string) => string>;
  };

/**
 * Como a tela nomeia o papel de uma publicação. O token que o contrato venha a
 * acrescentar aparece como veio: inventar rótulo para o desconhecido esconderia
 * do operador que a fase declara algo que esta tela ainda não sabe descrever.
 */
export function rotuloDoPapel(papel: string | null): string {
  if (papel === PAPEL_PRELIMINAR) return 'resultado preliminar';
  if (papel === PAPEL_DEFINITIVO) return 'resultado definitivo';
  return papel ?? 'não é resultado';
}

/** O nome que a etapa já tem, ou o que a linha fechada mostra enquanto ele não existe. */
export function nomeDaEtapa(grupo: FormGroup<EtapaForm>): string {
  const nome = grupo.controls.nome.value.trim();
  return nome === '' ? 'Etapa sem nome' : nome;
}

/**
 * Dia e hora como a consulta os lê: `AAAA-MM-DDTHH:mm`, a hora de parede do campo, vira
 * `DD/MM/AAAA HH:mm`. Vazio fica vazio, para o valor em consulta dizer "Não informado".
 */
export function dataHoraLida(valor: string): string {
  const [data = '', hora = ''] = valor.split('T');
  const [ano, mes, dia] = data.split('-');
  if (!ano || !mes || !dia) return '';
  return hora ? `${dia}/${mes}/${ano} ${hora}` : `${dia}/${mes}/${ano}`;
}

/** Os itens como a consulta os lê, com a soma contra a nota máxima da etapa. */
function itensLidos(grupo: FormGroup<EtapaForm>): {
  readonly linhas: readonly string[];
  readonly soma: string;
} {
  const itens = grupo.controls.itensDeAvaliacao.value;
  return {
    linhas: itens.map((item) => `${item.rotulo} — ${decimalLido(item.pontuacaoMaxima)}`),
    soma: textoDaSoma(itens, grupo.controls.notaMaxima.value),
  };
}

function origemDoPrazoLida(recurso: RecursoDaEtapa, nomeDoAto: (codigo: string) => string): string {
  return `prazo corre da publicação de ${nomeDoAto(recurso.atoAncoraCodigo)}`;
}

function instanciaSuperiorLida(admite: boolean | null): string {
  if (admite === null) return 'instância superior: ainda não respondida';
  return admite ? 'admite instância superior' : 'não admite instância superior';
}

function parametrosLidos(recurso: RecursoDaEtapa): readonly string[] {
  const lidos = parametrosEmTexto(recurso, recurso.leitura);
  return [
    lidos.prazo === null ? 'prazo não informado' : `prazo de interposição: ${lidos.prazo}`,
    ...(lidos.efeitoSuspensivo === null ? [] : [`efeito suspensivo: ${lidos.efeitoSuspensivo}`]),
    ...(lidos.quemPodeRecorrer === null ? [] : [`quem pode recorrer: ${lidos.quemPodeRecorrer}`]),
    ...(recurso.formularioCodigo ? [`formulário do recurso: ${recurso.formularioCodigo}`] : []),
    ...(lidos.guardaDaVaga === null ? [] : [`guarda da vaga: ${lidos.guardaDaVaga}`]),
    instanciaSuperiorLida(lidos.admiteInstanciaSuperior),
    ...(lidos.prazoDaSegundaInstancia === null
      ? []
      : [`prazo da 2ª instância: ${lidos.prazoDaSegundaInstancia}`]),
  ];
}

function recursoLido(recurso: RecursoDaEtapa, nomeDoAto: (codigo: string) => string): string {
  return [origemDoPrazoLida(recurso, nomeDoAto), ...parametrosLidos(recurso)].join('; ');
}

type TiposDeEtapa = ReturnType<CatalogosDaLeitura['tipoEtapaPorId']>;

function periodoLido(controles: EtapaForm): string {
  if (!controles.inicio.value && !controles.fim.value) return '';
  return `${dataHoraLida(controles.inicio.value) || '—'} até ${dataHoraLida(controles.fim.value) || '—'}`;
}

function regraDeConsolidacaoLida(controles: EtapaForm): string {
  const codigo = controles.regraConsolidacaoCodigo.value;
  return codigo ? `${codigo} (${controles.regraConsolidacaoVersao.value})` : '';
}

function caraterLido(grupo: FormGroup<EtapaForm>, tipos: TiposDeEtapa): string {
  const atual = grupo.controls.carater.value;
  const opcoes = caracteresAdmitidos(
    tipos.get(grupo.controls.tipoEtapaOrigemId.value),
    etapaDeNotaDoEnem(grupo, tipos),
    atual,
  );
  return opcoes.find((opcao) => opcao.valor === atual)?.rotulo ?? '';
}

/** Quem é a etapa e como o caráter a pontua: tipo, caráter, peso, nota mínima e período. */
function identificacaoLida(grupo: FormGroup<EtapaForm>, tipos: TiposDeEtapa) {
  const controles = grupo.controls;
  const caraterAtual = controles.carater.value;

  return {
    nome: nomeDaEtapa(grupo),
    tipo: nomeDoTipoDaEtapaNoFormulario(grupo, tipos) ?? '',
    carater: caraterLido(grupo, tipos),
    conferencia: caraterAtual === CaraterEtapaCodigo.CONFERENCIA,
    peso: pontuaPorCarater(caraterAtual) ? controles.peso.value : null,
    notaMinima: eliminaPorCarater(caraterAtual) ? controles.notaMinima.value : null,
    periodo: periodoLido(controles),
  };
}

function notaLida(grupo: FormGroup<EtapaForm>, tipos: TiposDeEtapa) {
  const controles = grupo.controls;
  const declaraNota = etapaDeclaraNotaMaxima(grupo, tipos);

  return {
    notaMaxima: declaraNota ? leituraDoCampoDecimal(controles.notaMaxima.value) : null,
    formaDeAvaliacao: declaraNota
      ? rotuloDaFormaDeAvaliacao(controles.formaDeAvaliacao.value)
      : null,
    itensDeAvaliacao: declaraNota ? itensLidos(grupo) : null,
  };
}

function escalaLida(controles: EtapaForm): readonly string[] {
  return controles.escalaDeAtendimento.value.map(
    (nivel) => `${nivel.rotulo} — ${decimalLido(nivel.percentual)}%`,
  );
}

function lancamentoLido(grupo: FormGroup<EtapaForm>, tipos: TiposDeEtapa) {
  const controles = grupo.controls;
  const avaliacaoHumana = etapaEhDeAvaliacaoHumana(grupo, tipos);
  const usaEscala = etapaUsaEscalaDeAtendimento(grupo, tipos);

  return {
    regraDeConsolidacao: avaliacaoHumana ? regraDeConsolidacaoLida(controles) : null,
    passoDoLancamento:
      avaliacaoHumana && !usaEscala
        ? leituraDoCampoDecimal(controles.passoDoLancamento.value)
        : null,
    escalaDeAtendimento: usaEscala ? escalaLida(controles) : null,
  };
}

/** Como a etapa é avaliada: nota máxima, forma, consolidação, lançamento, itens e escala. */
function avaliacaoLida(grupo: FormGroup<EtapaForm>, tipos: TiposDeEtapa) {
  return {
    ...notaLida(grupo, tipos),
    ...lancamentoLido(grupo, tipos),
    notaDoEnem: etapaDeNotaDoEnem(grupo, tipos),
  };
}

function bancasLidas(controles: EtapaForm): readonly BancaLida[] {
  const bancas = controles.bancas.value;
  return bancas.map((banca) => bancaLida(identificacaoDaBanca(bancas, banca, ''), banca));
}

function publicacoesLidas(
  controles: EtapaForm,
  nomeDoAto: (codigo: string) => string,
): readonly string[] {
  return controles.produtos.value
    .filter((produto: ProdutoDaFase) => produto.atoCodigo !== '')
    .map((produto) => `${nomeDoAto(produto.atoCodigo)} — ${rotuloDoPapel(produto.papel)}`);
}

/** O que a etapa entrega e quem a conduz: parecer, bancas, publicações, decisões e recursos. */
function divulgacaoLida(grupo: FormGroup<EtapaForm>, catalogos: CatalogosDaLeitura) {
  const controles = grupo.controls;
  const rotulosDosAtos = catalogos.rotuloDoAto();
  const nomeDoAto = (codigo: string): string => rotulosDosAtos.get(codigo) ?? codigo;

  return {
    bancas: bancasLidas(controles),
    publicacoes: publicacoesLidas(controles, nomeDoAto),
    tiposDeDecisao: controles.tiposDeDecisao.value.map(catalogos.rotuloDoTipoDeDecisao()),
    recursos: controles.recursos.value.map((recurso) => recursoLido(recurso, nomeDoAto)),
  };
}

/**
 * A etapa como a consulta a lê: cada declaração em texto, sem o controle que a edita.
 * Peso e nota mínima só aparecem quando o caráter da etapa os admite, como na edição.
 */
export function etapaLida(grupo: FormGroup<EtapaForm>, catalogos: CatalogosDaLeitura) {
  return {
    ...identificacaoLida(grupo, catalogos.tipoEtapaPorId()),
    ...avaliacaoLida(grupo, catalogos.tipoEtapaPorId()),
    ...divulgacaoLida(grupo, catalogos),
  };
}
