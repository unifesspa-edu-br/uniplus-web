import {
  type ComprovanteDaConvocacaoDto,
  SituacaoDoVinculoAtivoCodigo,
} from '@uniplus/shared-data/selecao';

import { CPF_DA_CONTA } from '../formulario/inscricao-do-candidato.page.testing';
import { ENVIADO_EM, PEDIDO } from './convocacao.testing';

/** O segundo e último envio da habilitação, de uma pessoa fictícia do catálogo de testes. */
const COMPROVANTE: ComprovanteDaConvocacaoDto = {
  candidato: {
    nomeCivil: 'Fernanda Laura Nicole Drumond',
    nomeSocial: null,
    usaNomeSocial: false,
    cpfMascarado: '***.598.363-**',
    cpfCompleto: CPF_DA_CONTA,
  },
  inscricao: {
    inscricaoId: '0199e000-0000-7000-8000-0000000000e1',
    numero: 2,
    total: 2,
    vale: true,
    numeroAnterior: 1,
    numeroSeguinte: null,
    envio: {
      numeroInscricao: '2027000123',
      enviadoEm: ENVIADO_EM,
      fusoHorario: { id: 'America/Belem', nome: 'Belém (PA)' },
      hashIntegridade: 'a'.repeat(64),
    },
  },
  processo: {
    processoSeletivoId: PEDIDO.processoSeletivoId,
    nomeDoProcesso: 'Processo Seletivo Regular 2027',
    identificadorDoProcesso: 'Edital 001/2026',
    unidadeAdministradora: 'Centro de Processos Seletivos',
  },
  convocacao: {
    convocacaoId: PEDIDO.convocacaoId,
    faseChave: 'HABILITACAO',
    ofertaCursoId: '0199e000-0000-7000-8000-0000000000f1',
    nomeDoCurso: 'Física, licenciatura, Marabá, noturno',
    modalidadeCodigo: 'LB_EP',
    modalidadeNome: 'Escola pública com baixa renda',
  },
  consultaDeVinculo: {
    situacao: { codigo: SituacaoDoVinculoAtivoCodigo.NAO_SE_APLICA, rotulo: 'Não se aplica' },
    consultadaEm: null,
  },
  formulario: {
    secoes: [],
    derivados: [],
    termosAceitos: [
      {
        formularioCodigo: 'HABILITACAO',
        codigo: 'VERACIDADE',
        nome: 'Declaração de veracidade',
        versaoId: '0199e000-0000-7000-8000-0000000000a1',
        hashVersao: 'c'.repeat(64),
      },
    ],
    documentos: [
      {
        nome: 'Laudo médico',
        integrante: null,
        obrigatorio: true,
        situacao: 'Enviado',
        consequenciaDoDescumprimento: null,
        arquivos: [{ hashSha256: 'b'.repeat(64), tamanhoBytes: 2048, formato: 'PDF' }],
      },
    ],
  },
};

export function comprovanteDaConvocacao(
  inscricao: Partial<ComprovanteDaConvocacaoDto['inscricao']> = {},
): ComprovanteDaConvocacaoDto {
  return { ...COMPROVANTE, inscricao: { ...COMPROVANTE.inscricao, ...inscricao } };
}
