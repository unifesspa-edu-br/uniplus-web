import {
  classificacaoEscolhida,
  hipoteseEscolhida,
} from '../../shared/protecao-do-catalogo/protecao-de-dados';
import {
  escopoEscolhido,
  fonteEscolhida,
  formatoEscolhido,
  quantidadeEscolhida,
  tipoDoDadoEscolhido,
} from './codigos-do-dado';
import { Validators, type FormControl } from '@angular/forms';
import type {
  DefinicaoDoDadoInput,
  DadoCandidatoDto,
  DadoCandidatoView,
  TipoDoDado,
} from '@uniplus/shared-data/configuracao';
import {
  ClassificacaoDeProtecaoCodigo,
  HipoteseLegalTratamentoCodigo,
  EscopoDadoCodigo,
  FonteValoresDadoCodigo,
  OrigemDadoCodigo,
  TipoDoDadoCodigo,
} from '@uniplus/shared-data/configuracao';
import {
  CLASSIFICACOES_DE_PROTECAO,
  type OpcaoDeVocabulario,
  type ProtecaoDoItem,
  type ProtecaoExibida,
} from '../../shared/protecao-do-catalogo/protecao-de-dados';

/**
 * As regras do catálogo de dados que a tela espelha da API (ADR-0136). A API continua a autoridade
 * — recusa o que não cabe e a tela mostra a recusa no campo —; espelhar aqui é o que evita oferecer
 * um campo que só serviria para ser recusado.
 */

export function aceitoNoDerivado(codigo: string): boolean {
  return codigo === TipoDoDadoCodigo.SIM_OU_NAO || codigo === TipoDoDadoCodigo.OPCAO;
}

export function tiposDoDadoDoDerivado(itens: readonly TipoDoDado[]): readonly TipoDoDado[] {
  return itens.filter((item) => aceitoNoDerivado(item.codigo));
}

export const ROTULO_DO_COMPONENTE_PADRAO = 'Padrão (pelo tipo do dado)';

/**
 * As classificações que cabem no domínio: texto, data e endereço identificam ou localizam a pessoa
 * e nunca são menos que dado pessoal. Identificador é número de documento, que é sempre texto.
 */
export function classificacoesDoDominio(dominio: string): readonly OpcaoDeVocabulario[] {
  if (dominio === TipoDoDadoCodigo.TEXTO)
    return somente([
      ClassificacaoDeProtecaoCodigo.PESSOAL,
      ClassificacaoDeProtecaoCodigo.IDENTIFICADOR,
      ClassificacaoDeProtecaoCodigo.SENSIVEL,
    ]);
  if (dominio === TipoDoDadoCodigo.DATA || dominio === TipoDoDadoCodigo.ENDERECO)
    return somente([ClassificacaoDeProtecaoCodigo.PESSOAL, ClassificacaoDeProtecaoCodigo.SENSIVEL]);
  return CLASSIFICACOES_DE_PROTECAO.filter(
    (c) => c.valor !== ClassificacaoDeProtecaoCodigo.IDENTIFICADOR,
  );
}

function somente(valores: readonly string[]): readonly OpcaoDeVocabulario[] {
  return CLASSIFICACOES_DE_PROTECAO.filter((c) => valores.includes(c.valor));
}

const HIPOTESES_DO_DADO_COMUM: readonly string[] = [
  HipoteseLegalTratamentoCodigo.EXECUCAO_CONTRATO,
  HipoteseLegalTratamentoCodigo.INTERESSE_LEGITIMO,
  HipoteseLegalTratamentoCodigo.PROTECAO_DO_CREDITO,
];

export function hipotesesDoDado(
  classificacao: string,
  itens: readonly { codigo: string; rotulo: string }[],
): readonly OpcaoDeVocabulario[] {
  const excluidas =
    classificacao === ClassificacaoDeProtecaoCodigo.SENSIVEL
      ? HIPOTESES_DO_DADO_COMUM
      : [HipoteseLegalTratamentoCodigo.PREVENCAO_A_FRAUDE];
  return itens
    .filter((item) => !excluidas.includes(item.codigo))
    .map((item) => ({ valor: item.codigo, rotulo: item.rotulo }));
}

/** O dado declarado categórico escolhe a fonte dos valores; os demais domínios não têm fonte. */
export function temFonteDeValores(dominio: string): boolean {
  return dominio === TipoDoDadoCodigo.OPCAO;
}

/** O dado declarado de texto tem formato; os demais domínios não. */
export function temFormato(dominio: string): boolean {
  return dominio === TipoDoDadoCodigo.TEXTO;
}

/** O vínculo do dado: de onde vem o valor dele. */
type DadoComVinculo = {
  readonly definicao: {
    readonly resolucao: Pick<DadoCandidatoDto['definicao']['resolucao'], 'binding'>;
  };
};

/** O tipo do dado, pelo vínculo que diz de onde vem o valor dele. */
export type NaturezaDoDado = 'DECLARADO' | 'DERIVADO_POR_REGRA' | 'AGREGADO' | 'OUTRO';

export function tipoDoDado(dado: DadoComVinculo): NaturezaDoDado {
  const { binding } = dado.definicao.resolucao;
  if (binding.startsWith('CAMPO_INSCRICAO:') || binding.startsWith('CAMPO_FORMULARIO:'))
    return 'DECLARADO';
  if (binding.startsWith('REGRA_DERIVACAO:')) return 'DERIVADO_POR_REGRA';
  if (binding.startsWith('AGREGACAO_GRUPO:')) return 'AGREGADO';
  return 'OUTRO';
}

/** O dado de membro que o agregado resume, lido do binding `AGREGACAO_GRUPO:<membro>`; nulo nos outros tipos. */
export function dadoDeMembroDoBinding(dado: DadoComVinculo): string | null {
  const prefixo = 'AGREGACAO_GRUPO:';
  const { binding } = dado.definicao.resolucao;
  return binding.startsWith(prefixo) ? binding.slice(prefixo.length) : null;
}

type DadoAvaliado = DadoComVinculo &
  Pick<DadoCandidatoDto, 'semeadoPeloSistema'> & {
    readonly definicao: Pick<DadoCandidatoDto['definicao'], 'dominio'> & {
      readonly valores: Pick<DadoCandidatoDto['definicao']['valores'], 'fonte'>;
    };
  };

/**
 * Se o dado tem valores próprios para manter: o categórico do administrador com os valores no
 * catálogo — o declarado de fonte global e o derivado por regra. O agregado herda os valores do
 * dado de membro, e o dado de sistema só muda por nova versão do sistema.
 */
export function podeTerValores(dado: DadoAvaliado): boolean {
  const tipo = tipoDoDado(dado);
  return (
    !dado.semeadoPeloSistema &&
    dado.definicao.dominio.codigo === TipoDoDadoCodigo.OPCAO &&
    dado.definicao.valores.fonte?.codigo === FonteValoresDadoCodigo.CATALOGO &&
    (tipo === 'DECLARADO' || tipo === 'DERIVADO_POR_REGRA')
  );
}

/** Se o dado tem regras padrão: só o derivado por regra do administrador. */
export function podeTerRegras(dado: DadoAvaliado): boolean {
  return !dado.semeadoPeloSistema && tipoDoDado(dado) === 'DERIVADO_POR_REGRA';
}

/**
 * Os dados que uma regra padrão pode citar: os ativos do candidato, sem o próprio derivado — o
 * dado de membro só existe dentro do grupo, e a regra que cita o próprio dado não termina.
 */
export function dadosCitaveisPelaRegra<
  T extends Pick<DadoCandidatoView, 'codigo' | 'ativo' | 'escopo'>,
>(catalogo: readonly T[], codigoDoDerivado: string): readonly T[] {
  return catalogo.filter(
    (dado) =>
      dado.ativo &&
      dado.escopo?.codigo === EscopoDadoCodigo.CANDIDATO &&
      dado.codigo !== codigoDoDerivado,
  );
}

/**
 * Os dados de membro que um agregado de grupo pode resumir: os declarados ativos de membro de grupo,
 * sim ou não ou com opções — só esses dois domínios a API sabe agregar.
 */
export function dadosDeMembroAgregaveis<
  T extends Pick<DadoCandidatoView, 'ativo' | 'escopo' | 'origem' | 'dominio'>,
>(catalogo: readonly T[]): readonly T[] {
  return catalogo.filter(
    (dado) =>
      dado.ativo &&
      dado.escopo?.codigo === EscopoDadoCodigo.MEMBRO_GRUPO &&
      dado.origem.codigo === OrigemDadoCodigo.DECLARADO &&
      (dado.dominio.codigo === TipoDoDadoCodigo.SIM_OU_NAO ||
        dado.dominio.codigo === TipoDoDadoCodigo.OPCAO),
  );
}

/**
 * O que o agregado diz do grupo, pelo domínio do dado de membro: o booleano vira "existe membro
 * que…" e o categórico, os valores presentes no grupo.
 */
export function resumoDoAgregado(dominioDoMembro: string): string {
  return dominioDoMembro === TipoDoDadoCodigo.OPCAO
    ? 'O agregado será uma lista com os valores que aparecem entre os membros do grupo.'
    : 'O agregado será "sim" quando existir no grupo ao menos um membro com resposta "sim".';
}

/** A ação de ativação que o dado oferece: o dado de sistema não se desativa nem se reativa. */
export type AcaoDeAtivacao = 'DESATIVAR' | 'REATIVAR';

export function acaoDeAtivacao(
  dado: Pick<DadoCandidatoDto, 'semeadoPeloSistema' | 'ativo'>,
): AcaoDeAtivacao | null {
  if (dado.semeadoPeloSistema) return null;
  return dado.ativo ? 'DESATIVAR' : 'REATIVAR';
}

/**
 * O controle do formulário a que a recusa da API se refere: o último segmento do campo, com a
 * primeira letra minúscula — a API devolve `pontoResolucao` nas recusas do domínio e `Nome` nas
 * de validação de entrada.
 */
export function campoDaRecusa(campo: string): string {
  const ultimo = campo.split('.').at(-1) ?? campo;
  return ultimo.charAt(0).toLocaleLowerCase('pt-BR') + ultimo.slice(1);
}

/**
 * A regra padrão que recebeu a recusa, pelo campo que a API devolve (`regras[2]`,
 * `regras[2].quando[0][1]`); nula quando a recusa não é de uma regra.
 */
export function indiceDaRegra(campo: string): number | null {
  const encontrado = /^regras\[(\d+)\]/u.exec(campo);
  return encontrado === null ? null : Number(encontrado[1]);
}

/** Os eixos da definição que o tipo do dado deixa alterar; a API recusa o eixo enviado a mais. */
export interface EixosEditaveis {
  readonly dominio: boolean;
  readonly cardinalidade: boolean;
  readonly fonteValores: boolean;
  readonly formato: boolean;
  readonly escopo: boolean;
}

const SEM_EIXOS: EixosEditaveis = {
  dominio: false,
  cardinalidade: false,
  fonteValores: false,
  formato: false,
  escopo: false,
};

/**
 * O declarado altera todos os eixos (fonte e formato conforme o tipo de dado); o derivado por regra
 * só o tipo de dado e o escopo, porque cardinalidade e fonte saem do tipo de dado; o agregado nenhum,
 * porque herda do dado de membro. Ponto de resolução e proteção de dados cabem em todo tipo.
 */
export function eixosEditaveis(tipo: NaturezaDoDado, dominio: string): EixosEditaveis {
  const doTipo = eixosDoTipo(tipo);
  return {
    ...doTipo,
    fonteValores: doTipo.fonteValores && temFonteDeValores(dominio),
    formato: doTipo.formato && temFormato(dominio),
  };
}

/** Os eixos que o tipo do dado edita em algum tipo de dado; fonte e formato ainda dependem do dado. */
export function eixosDoTipo(tipo: NaturezaDoDado): EixosEditaveis {
  if (tipo === 'DECLARADO')
    return { dominio: true, cardinalidade: true, fonteValores: true, formato: true, escopo: true };
  if (tipo === 'DERIVADO_POR_REGRA') return { ...SEM_EIXOS, dominio: true, escopo: true };
  return SEM_EIXOS;
}

/** Se a definição do dado se altera na tela: o do administrador de um dos três tipos conhecidos. */
export function podeEditarDefinicao(
  dado: DadoComVinculo & Pick<DadoCandidatoDto, 'semeadoPeloSistema'>,
): boolean {
  return !dado.semeadoPeloSistema && tipoDoDado(dado) !== 'OUTRO';
}

/** A proteção de dados associada ao dado, com os nomes que o cadastro de proteção usa. */
export function protecaoDoDado({ definicao }: DadoCandidatoDto): ProtecaoDoItem {
  const { classificacao, hipoteseLegal, finalidade } = definicao.protecao;
  return {
    classificacaoProtecao: classificacao.codigo,
    hipoteseLegal: hipoteseLegal.codigo,
    finalidadeTratamento: finalidade,
  };
}

/** A proteção de dados associada ao dado como a API a devolve, para a leitura. */
export function protecaoExibidaDoDado({ definicao }: DadoCandidatoDto): ProtecaoExibida {
  const { classificacao, hipoteseLegal, finalidade } = definicao.protecao;
  return {
    classificacaoProtecao: classificacao,
    hipoteseLegal,
    finalidadeTratamento: finalidade,
  };
}

/** O que o formulário da definição guarda, no vocabulário do contrato. */
export interface DefinicaoEmEdicao {
  readonly dominio: string;
  readonly cardinalidade: string;
  readonly fonteValores: string;
  readonly formato: string;
  readonly escopo: string;
  readonly pontoResolucao: string;
  readonly classificacaoProtecao: string;
  readonly finalidadeTratamento: string;
  readonly hipoteseLegal: string;
}

/** O corpo da alteração: só os eixos que o tipo aceita, porque a API recusa o eixo a mais. */
export function corpoDaDefinicao(tipo: NaturezaDoDado, v: DefinicaoEmEdicao): DefinicaoDoDadoInput {
  const eixos = eixosEditaveis(tipo, v.dominio);
  return {
    pontoResolucao: v.pontoResolucao,
    classificacaoProtecao: classificacaoEscolhida(v.classificacaoProtecao),
    finalidadeTratamento: v.finalidadeTratamento.trim(),
    hipoteseLegal: hipoteseEscolhida(v.hipoteseLegal),
    ...eixosEnviados(eixos, v),
    ...(tipo === 'DECLARADO' ? fonteEFormatoEnviados(eixos, v) : {}),
  };
}

function eixosEnviados(eixos: EixosEditaveis, v: DefinicaoEmEdicao): Partial<DefinicaoDoDadoInput> {
  return {
    ...(eixos.dominio ? { dominio: tipoDoDadoEscolhido(v.dominio) } : {}),
    ...(eixos.escopo ? { escopo: escopoEscolhido(v.escopo) } : {}),
    ...(eixos.cardinalidade ? { cardinalidade: quantidadeEscolhida(v.cardinalidade) } : {}),
  };
}

/** No declarado fonte e formato valem só em certos tipos de dado: nos demais seguem nulos. */
function fonteEFormatoEnviados(
  eixos: EixosEditaveis,
  v: DefinicaoEmEdicao,
): Partial<DefinicaoDoDadoInput> {
  return {
    fonteValores: eixos.fonteValores ? fonteEscolhida(v.fonteValores) : null,
    formato: eixos.formato ? formatoEscolhido(v.formato) : null,
  };
}

/**
 * Exige o controle quando o eixo existe. Fora dele, tira a exigência e, com `limpar`, esvazia o valor;
 * sem `limpar` o valor fica, porque o tipo do dado não edita o eixo e o valor é do servidor. A
 * validação só roda quando algo mudou, para não apagar a recusa do servidor posta no controle.
 */
export function exigirSe(controle: FormControl<string>, exigido: boolean, limpar = true): void {
  const mudou = exigido ? passarAExigir(controle) : deixarDeExigir(controle, limpar);
  if (mudou) controle.updateValueAndValidity({ emitEvent: false });
}

function passarAExigir(controle: FormControl<string>): boolean {
  if (controle.hasValidator(Validators.required)) return false;
  controle.addValidators(Validators.required);
  return true;
}

function deixarDeExigir(controle: FormControl<string>, limpar: boolean): boolean {
  const tinha = controle.hasValidator(Validators.required);
  if (tinha) controle.removeValidators(Validators.required);
  const esvaziar = limpar && controle.value !== '';
  if (esvaziar) controle.setValue('', { emitEvent: false });
  return tinha || esvaziar;
}
