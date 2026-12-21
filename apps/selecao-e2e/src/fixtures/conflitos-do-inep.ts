import type { Request } from '@playwright/test';
import type {
  ConflitoDoRetornoDoInepDto,
  CursoDoConflitoDto,
  DecisaoVigenteDoConflitoDto,
  LinhaDoConflitoDto,
} from '@uniplus/shared-data/selecao';
import { ID_DO_LOTE, json, type Cenario, type RespostaSimulada } from './notas-do-enem';
import { numeroDeInscricao } from './arquivo-do-inep-sintetico';

export function decisaoRegistrada(numeroDaLinha = 14): DecisaoVigenteDoConflitoDto {
  return {
    id: '01960000-0000-7000-0000-000000000801',
    numeroDaLinha,
    decididoPorNome: 'Persona de Teste',
    decididoEm: '2026-10-26T12:00:00Z',
  };
}

function linha(numeroDaLinha: number, nota: number): LinhaDoConflitoDto {
  return {
    numeroDaLinha,
    numeroDeInscricaoNoEnemMascarado: `********${numeroDaLinha}00`,
    mesmoNumeroDoEnemQue: [],
    notas: notas(nota),
  };
}

function notas(nota: number): LinhaDoConflitoDto['notas'] {
  const situacao = {
    codigo: 'PRESENTE' as LinhaDoConflitoDto['notas'][number]['situacao']['codigo'],
    rotulo: 'Presente',
  };
  return ['CIENCIAS_DA_NATUREZA', 'CIENCIAS_HUMANAS', 'LINGUAGENS', 'MATEMATICA', 'REDACAO'].map(
    (areaCodigo) => ({ areaCodigo, nota, situacao }),
  );
}

function oferta(ordem: number): CursoDoConflitoDto['oferta'] {
  return {
    id: `01960000-0000-7000-0000-00000000070${ordem}`,
    nome: ordem === 1 ? 'Medicina' : 'Enfermagem',
    ordem,
  };
}

function curso(ordem: number): CursoDoConflitoDto {
  return {
    oferta: oferta(ordem),
    valoresDasLinhas: valores(ordem),
    linhaIndicada: ordem === 1 ? 12 : 14,
    motivo: motivo(),
    areaQueDecidiu: null,
    decisaoVigente: ordem === 1 ? null : decisaoRegistrada(),
  };
}

function valores(ordem: number): CursoDoConflitoDto['valoresDasLinhas'] {
  return [
    { numeroDaLinha: 12, valorNaPrecisao: ordem === 1 ? 800 : 700, eliminada: false },
    { numeroDaLinha: 14, valorNaPrecisao: ordem === 1 ? 700 : 800, eliminada: false },
  ];
}

function motivo(): CursoDoConflitoDto['motivo'] {
  return { codigo: 'MAIOR_NOTA' as CursoDoConflitoDto['motivo']['codigo'], rotulo: 'Maior nota' };
}

export function conflitoPendente(): ConflitoDoRetornoDoInepDto {
  return {
    ocorrenciaId: '01960000-0000-7000-0000-000000000802',
    loteId: ID_DO_LOTE,
    candidato: {
      inscricaoId: '01960000-0000-7000-0000-000000000803',
      numeroDeInscricao: numeroDeInscricao(1),
      nome: 'Pessoa Candidata de Teste',
      cpfMascarado: '***.999.999-**',
    },
    situacao: { vigente: true, pendente: true, editavel: true },
    linhas: [linha(12, 800), linha(14, 700)],
    cursos: [curso(1), curso(2)],
  };
}

export function conflitoFechado(): ConflitoDoRetornoDoInepDto {
  const conflito = conflitoPendente();
  return { ...conflito, situacao: { ...conflito.situacao, editavel: false } };
}

export function conflitoSemIdentificacao(): ConflitoDoRetornoDoInepDto {
  const conflito = conflitoPendente();
  return {
    ...conflito,
    candidato: {
      inscricaoId: conflito.candidato.inscricaoId,
      numeroDeInscricao: conflito.candidato.numeroDeInscricao,
    },
  };
}

export function conflitoSemNome(): ConflitoDoRetornoDoInepDto {
  const conflito = conflitoSemIdentificacao();
  return { ...conflito, candidato: { ...conflito.candidato, cpfMascarado: '***.999.999-**' } };
}

export function simularConflitos(cenario: Cenario, escopo: string) {
  let conflitos = cenario.conflitos;
  return (requisicao: Request): RespostaSimulada | undefined => {
    const caminho = new URL(requisicao.url()).pathname;
    if (caminho === `${escopo}/conflitos` && requisicao.method() === 'GET')
      return respostaComMidia(conflitos ?? [], 'conflito-do-retorno-do-inep');
    const partes = rotaDaDecisao(requisicao, escopo);
    if (!partes) return undefined;
    const numero = (requisicao.postDataJSON() as { numeroDaLinha: number }).numeroDaLinha;
    const resposta = cenario.decisao ?? respostaDaDecisao(numero);
    if (resposta.status >= 200 && resposta.status < 300 && Array.isArray(conflitos))
      conflitos = atualizarConflitos(conflitos, partes, numero);
    return resposta;
  };
}

function respostaDaDecisao(numero: number): RespostaSimulada {
  return respostaComMidia(decisaoRegistrada(numero), 'decisao-do-conflito-do-retorno-do-inep', 201);
}

function respostaComMidia(corpo: unknown, recurso: string, status = 200): RespostaSimulada {
  return { ...json(corpo, status), contentType: `application/vnd.uniplus.${recurso}.v1+json` };
}

function rotaDaDecisao(requisicao: Request, escopo: string): RegExpMatchArray | null {
  const caminho = new URL(requisicao.url()).pathname;
  const prefixo = `${escopo}/conflitos/`;
  if (!caminho.startsWith(prefixo) || requisicao.method() !== 'POST') return null;
  return caminho.slice(prefixo.length).match(/^([^/]+)\/cursos\/([^/]+)\/decisoes$/);
}

function atualizarConflitos(
  conflitos: ConflitoDoRetornoDoInepDto[],
  partes: RegExpMatchArray,
  numero: number,
): ConflitoDoRetornoDoInepDto[] {
  return conflitos.map((conflito) => {
    if (conflito.ocorrenciaId !== decodeURIComponent(partes[1])) return conflito;
    return atualizarConflito(conflito, decodeURIComponent(partes[2]), numero);
  });
}

function atualizarConflito(
  conflito: ConflitoDoRetornoDoInepDto,
  ofertaId: string,
  numero: number,
): ConflitoDoRetornoDoInepDto {
  const cursos = conflito.cursos.map((curso) =>
    curso.oferta.id === ofertaId ? { ...curso, decisaoVigente: decisaoRegistrada(numero) } : curso,
  );
  return {
    ...conflito,
    cursos,
    situacao: { ...conflito.situacao, pendente: cursos.some((curso) => !curso.decisaoVigente) },
  };
}
