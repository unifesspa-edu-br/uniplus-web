import { REGIMES_DE_TURNO } from '@uniplus/shared-data/configuracao';
import type { DistribuicoesDoProcessoDto } from '@uniplus/shared-data/selecao';

export type OfertaDistribuida = DistribuicoesDoProcessoDto['ofertas'][number];
export type OpcaoDistribuida = OfertaDistribuida['opcoes'][number];
export type ModalidadeDistribuida = OpcaoDistribuida['modalidades'][number];

const NAO_APURADO = 'Não apurado';
const SEM_VAGA = 'Sem vaga';
const NUMERO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

export function formatarNumero(valor: number): string {
  return NUMERO.format(valor);
}

/** Todas as inscrições da opção foram enviadas em formulário que não calcula modalidade. */
export function semModalidadeApuradaEmNenhuma(opcao: OpcaoDistribuida): boolean {
  return opcao.totalDeInscricoes > 0 && opcao.semModalidadeApurada === opcao.totalDeInscricoes;
}

export function inscricoesDaModalidade(
  opcao: OpcaoDistribuida,
  modalidade: ModalidadeDistribuida,
): string {
  return semModalidadeApuradaEmNenhuma(opcao) ? NAO_APURADO : formatarNumero(modalidade.inscricoes);
}

export function concorrenciaDaModalidade(
  opcao: OpcaoDistribuida,
  modalidade: ModalidadeDistribuida,
): string {
  if (semModalidadeApuradaEmNenhuma(opcao)) return NAO_APURADO;
  return concorrencia(modalidade.candidatosPorVaga);
}

export function concorrenciaDaOpcao(opcao: OpcaoDistribuida): string {
  return concorrencia(opcao.candidatosPorVaga);
}

function concorrencia(candidatosPorVaga: number | null): string {
  return candidatosPorVaga === null ? SEM_VAGA : formatarNumero(candidatosPorVaga);
}

/** A quantidade de inscrições sem modalidade apurada, quando há alguma. */
export function avisoDeInscricoesSemModalidade(opcao: OpcaoDistribuida): string | null {
  const quantidade = opcao.semModalidadeApurada;
  if (quantidade <= 0) return null;
  const numero = formatarNumero(quantidade);
  return quantidade === 1
    ? `${numero} inscrição sem modalidade apurada.`
    : `${numero} inscrições sem modalidade apurada.`;
}

export function rotuloDeVagas(vagas: number): string {
  return `${formatarNumero(vagas)} ${vagas === 1 ? 'vaga' : 'vagas'}`;
}

export function rotuloDaOpcao(ordem: number): string {
  return `${ordem}ª opção`;
}

/** O nome do regime, ou `null` quando o código não é um dos que o cadastro conhece. */
export function regimeDaOferta(codigo: string): string | null {
  return REGIMES_DE_TURNO.find((regime) => regime.value === codigo)?.label ?? null;
}

export function turnosDaOferta(oferta: OfertaDistribuida): string {
  return oferta.turnos.map((turno) => turno.rotulo).join(', ');
}

function semAcentoEmMinusculas(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .trim();
}

function textoDaBusca(oferta: OfertaDistribuida): string {
  return [
    oferta.nome,
    oferta.codigo,
    oferta.curso?.nome,
    oferta.curso?.codigo,
    oferta.campus?.nome,
    oferta.campus?.codigo,
    oferta.campus?.cidade,
    ...oferta.turnos.map((turno) => turno.rotulo),
  ].join(' ');
}

/** A busca olha o nome publicado, o código, o curso, o campus (nome, sigla e cidade) e os turnos. */
export function ofertaCombinaComABusca(oferta: OfertaDistribuida, busca: string): boolean {
  const termo = semAcentoEmMinusculas(busca);
  return termo === '' || semAcentoEmMinusculas(textoDaBusca(oferta)).includes(termo);
}
