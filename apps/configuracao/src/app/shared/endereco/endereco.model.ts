import type { AbstractControl, ValidationErrors } from '@angular/forms';
import {
  ORIGEM_MANUAL,
  type CidadeRef,
  type EnderecoEstruturado,
} from '@uniplus/shared-ui/components';

/** Estrutura de leitura do endereço aninhado no DTO (qualquer módulo). */
export interface EnderecoGeoLeitura {
  readonly cep: string | null;
  readonly logradouro: string | null;
  readonly numero: string | null;
  readonly complemento: string | null;
  readonly bairro: string | null;
  readonly distrito: string | null;
  readonly cidade: CidadeRef | null;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly nivelResolucao: string | null;
  readonly origem: string | null;
}

/** Endereço estruturado enviado dentro dos commands (estrutura de `EnderecoGeoInput`). */
export interface EnderecoGeoEnvio {
  readonly cep: string;
  readonly logradouro: string | null;
  readonly numero: string | null;
  readonly complemento: string | null;
  readonly bairro: string | null;
  readonly distrito: string | null;
  readonly cidade: CidadeRef;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly nivelResolucao: string;
  readonly origem: string;
}

/** Parte do command relativa ao endereço: cidade top-level + `endereco` aninhado. */
export interface EnderecoCommandPart {
  readonly cidadeCodigoIbge: string | null;
  readonly cidadeNome: string | null;
  readonly cidadeUf: string | null;
  readonly endereco: EnderecoGeoEnvio | null;
}

/** Parte do command quando a cidade é obrigatória: a ausência segue como texto vazio, que a API recusa no campo. */
export interface EnderecoObrigatorioCommandPart {
  readonly cidadeCodigoIbge: string;
  readonly cidadeNome: string;
  readonly cidadeUf: string;
  readonly endereco: EnderecoGeoEnvio | null;
}

function coagirTexto(valor: string | null | undefined): string | null {
  if (valor === null || valor === undefined) {
    return null;
  }
  const texto = valor.trim();
  return texto.length > 0 ? texto : null;
}

function coordenadaComoTexto(valor: number | null): string | null {
  return valor === null ? null : String(valor);
}

/** A coordenada do campo de texto do endereço como número; o que não é número segue como ausente. */
function coordenadaComoNumero(texto: string | null): number | null {
  if (texto === null || texto.trim() === '') return null;
  const numero = Number(texto);
  return Number.isFinite(numero) ? numero : null;
}

/**
 * Monta o valor do componente (`EnderecoEstruturado`) a partir do par
 * `cidade`/`endereco` aninhados do DTO — compartilhado por Instituição, Campus e
 * Local de Oferta. Quando há cidade sem endereço estruturado (all-or-nothing,
 * ADR-0055), devolve só a cidade em modo manual.
 */
export function enderecoEstruturadoDe(
  cidade: CidadeRef | null | undefined,
  endereco: EnderecoGeoLeitura | null | undefined,
): EnderecoEstruturado | null {
  if (endereco) {
    return enderecoDoDto(endereco, endereco.cidade ?? cidade ?? null);
  }
  return cidade ? soComCidade(cidade) : null;
}

function enderecoDoDto(
  endereco: EnderecoGeoLeitura,
  cidade: CidadeRef | null,
): EnderecoEstruturado {
  return {
    cep: coagirTexto(endereco.cep),
    ...logradouroEComplementosLidos(endereco),
    cidade: cidade ? copiaDaCidade(cidade) : null,
    latitude: coordenadaComoTexto(endereco.latitude),
    longitude: coordenadaComoTexto(endereco.longitude),
    nivelResolucao: endereco.nivelResolucao ?? null,
    origem: endereco.origem ?? null,
  };
}

function logradouroEComplementosLidos(endereco: EnderecoGeoLeitura) {
  return {
    logradouro: coagirTexto(endereco.logradouro),
    numero: coagirTexto(endereco.numero),
    complemento: coagirTexto(endereco.complemento),
    bairro: coagirTexto(endereco.bairro),
    distrito: coagirTexto(endereco.distrito),
  };
}

function copiaDaCidade(cidade: CidadeRef): CidadeRef {
  return { codigoIbge: cidade.codigoIbge, nome: cidade.nome, uf: cidade.uf };
}

function soComCidade(cidade: CidadeRef): EnderecoEstruturado {
  return {
    cep: null,
    logradouro: null,
    numero: null,
    complemento: null,
    bairro: null,
    distrito: null,
    cidade: copiaDaCidade(cidade),
    latitude: null,
    longitude: null,
    nivelResolucao: null,
    origem: ORIGEM_MANUAL,
  };
}

/**
 * Traduz o endereço estruturado do componente para os campos do command: a
 * cidade vira a referência top-level (`cidade*`); o `endereco` aninhado só é
 * enviado quando há um CEP de 8 dígitos (o backend exige CEP no VO de endereço).
 * Sem CEP, persiste só a cidade (fluxo "sem CEP"). Compartilhado pelas
 * três telas.
 */
export function enderecoParaCommand(e: EnderecoEstruturado | null): EnderecoCommandPart {
  if (e === null || e.cidade === null) {
    return { cidadeCodigoIbge: null, cidadeNome: null, cidadeUf: null, endereco: null };
  }
  const cidade = copiaDaCidade(e.cidade);
  return {
    cidadeCodigoIbge: cidade.codigoIbge,
    cidadeNome: cidade.nome,
    cidadeUf: cidade.uf,
    endereco: enderecoParaEnvio(e, cidade),
  };
}

/** Como `enderecoParaCommand`, para os cadastros em que a cidade é obrigatória no contrato. */
export function enderecoObrigatorioParaCommand(
  e: EnderecoEstruturado | null,
): EnderecoObrigatorioCommandPart {
  const parte = enderecoParaCommand(e);
  return {
    cidadeCodigoIbge: parte.cidadeCodigoIbge ?? '',
    cidadeNome: parte.cidadeNome ?? '',
    cidadeUf: parte.cidadeUf ?? '',
    endereco: parte.endereco,
  };
}

/** O `endereco` aninhado só vai com CEP de 8 dígitos; sem ele, persiste só a cidade. */
function enderecoParaEnvio(e: EnderecoEstruturado, cidade: CidadeRef): EnderecoGeoEnvio | null {
  const cepDigitos = (e.cep ?? '').replace(/\D/g, '');
  if (cepDigitos.length !== 8) {
    return null;
  }
  return {
    ...logradouroEComplementos(e),
    cep: cepDigitos,
    cidade,
    latitude: coordenadaComoNumero(e.latitude),
    longitude: coordenadaComoNumero(e.longitude),
    nivelResolucao: e.nivelResolucao ?? 'cidade',
    origem: e.origem ?? ORIGEM_MANUAL,
  };
}

function logradouroEComplementos(e: EnderecoEstruturado) {
  return {
    logradouro: e.logradouro,
    numero: e.numero,
    complemento: e.complemento,
    bairro: e.bairro,
    distrito: e.distrito,
  };
}

/**
 * Validator: exige uma cidade no endereço (Campus e Local de Oferta têm cidade
 * obrigatória no contrato — `cidade*` não-nulo). Instituição não usa (cidade
 * opcional, all-or-nothing).
 */
export function cidadeObrigatoriaValidator(
  control: AbstractControl<EnderecoEstruturado | null>,
): ValidationErrors | null {
  return control.value?.cidade ? null : { cidadeObrigatoria: true };
}

/** Chaves de domínio que marcam um `field`/`code` como pertencente ao endereço. */
const CHAVES_ENDERECO = ['endereco', 'cep', 'cidade'] as const;

/**
 * Heurística: o `field`/`code` do backend pertence ao bloco de endereço/cidade.
 * Casa por **segmento** do path (`.`/`_`), não por substring crua, para não
 * classificar errado uma chave que apenas contenha o trecho (ex.: "concepcao"
 * contém "cep"). Cada segmento bate se for igual ou começar com uma chave —
 * cobrindo `Endereco.Cep`, `endereco_referencia.cep_formato_invalido` e
 * `CidadeCodigoIbge`.
 */
export function ehErroDeEndereco(valor: string): boolean {
  return valor
    .toLocaleLowerCase('pt-BR')
    .split(/[._]/)
    .some((segmento) =>
      CHAVES_ENDERECO.some((chave) => segmento === chave || segmento.startsWith(chave)),
    );
}
