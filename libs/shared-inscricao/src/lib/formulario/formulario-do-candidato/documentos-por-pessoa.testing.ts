import type { DocumentoAvaliado } from './documentos-avaliados';
import { documento } from './documentos-avaliados.testing';
import type { CampoApresentado, GrupoApresentado } from './formulario-do-candidato.model';
import { campoApresentado } from './formularios-de-exemplo.testing';
import type { OcorrenciaSimulada } from './interpretador/regras-do-formulario';

const PERGUNTAS_DA_FAMILIA: CampoApresentado[] = [
  campoApresentado('NOME_MEMBRO_FAMILIA', 'Nome', 'TEXTO'),
  campoApresentado('PARENTESCO_MEMBRO_FAMILIA', 'Parentesco', 'TEXTO'),
];

export const COMPOSICAO_FAMILIAR: GrupoApresentado = {
  codigo: 'FAMILIA',
  ordem: 0,
  rotulo: 'Composição familiar',
  ocorrencias: { minimo: 1, incluiCandidato: true },
  subitens: PERGUNTAS_DA_FAMILIA,
};

/** A candidata Helena e dois familiares, todos fictícios. */
export const TRES_PESSOAS: Readonly<Record<string, readonly OcorrenciaSimulada[]>> = {
  FAMILIA: [
    { id: 'o1', respostas: { PARENTESCO_MEMBRO_FAMILIA: 'PROPRIO_CANDIDATO' } },
    {
      id: 'o2',
      respostas: { PARENTESCO_MEMBRO_FAMILIA: 'MAE', NOME_MEMBRO_FAMILIA: 'Marina Exemplo' },
    },
    {
      id: 'o3',
      respostas: { PARENTESCO_MEMBRO_FAMILIA: 'PAI', NOME_MEMBRO_FAMILIA: 'Caio Exemplo' },
    },
  ],
};

/** O documento que se repete por pessoa a partir da própria exigência. */
export const daPessoa = (
  nome: string,
  ocorrenciaId: string,
  outros: Parameters<typeof documento>[1] = {},
): DocumentoAvaliado =>
  documento(nome, {
    grupoCodigo: 'FAMILIA',
    grupoDoFormularioParaRepeticao: 'FAMILIA',
    ocorrenciaId,
    ...outros,
  });
