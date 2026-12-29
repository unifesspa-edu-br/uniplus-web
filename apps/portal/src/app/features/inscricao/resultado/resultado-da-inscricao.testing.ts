import { HttpClient } from '@angular/common/http';
import { of } from 'rxjs';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { okResult } from '@uniplus/shared-testing';
import { PublicacoesRepository } from '../../publicacoes/publicacoes.repository';
import {
  PapelDaPublicacaoPrevistaCodigo,
  SituacaoNoCursoCodigo,
} from '@uniplus/shared-data/selecao';
import type { ResultadoDaInscricaoDto, RecursoDaInscricaoDto } from '@uniplus/shared-data/selecao';

export const resultado: ResultadoDaInscricaoDto = {
  habilitacao: null,
  publicacao: {
    atoId: 'ato',
    tipoCodigo: 'RESULTADO',
    ciclo: 1,
    tipoNome: 'Resultado',
    publicadoEm: '2027-01-26T21:00:00Z',
    papel: { codigo: PapelDaPublicacaoPrevistaCodigo.PRELIMINAR, rotulo: 'Preliminar' },
  },
  participou: true,
  cursos: [
    {
      opcao: 1,
      curso: 'Curso',
      situacao: { codigo: SituacaoNoCursoCodigo.CLASSIFICADA, rotulo: 'Classificada' },
      modalidadeDaVaga: null,
    },
  ],
  parecer: null,
  responsavel: null,
  prazoDeRecurso: null,
};
export const recurso: RecursoDaInscricaoDto = {
  prazoDeRecursoId: 'prazo',
  resultado: {
    tipoCodigo: 'RESULTADO',
    ciclo: 1,
    tipoNome: 'Resultado',
    publicadoEm: '2027-01-26T21:00:00Z',
  },
  prazo: {
    inicioDaAdmissao: '2027-01-26T21:00:00Z',
    inicioDaContagem: '2027-01-27T03:00:00Z',
    encerraEm: '2027-01-29T03:00:00Z',
  },
  decisoesContestaveis: [],
  recurso: null,
  impedimento: null,
  podeApresentar: true,
  podeAlterar: false,
};

export const provedoresDePublicacoes = [
  {
    provide: HttpClient,
    useValue: { get: () => of(okResult({ identificadorLegivel: 'certame' })) },
  },
  { provide: SELECAO_BASE_PATH, useValue: '' },
  {
    provide: PublicacoesRepository,
    useValue: { buscarPorCertames: () => of(new Map([['processo', { publicacoes: [] }]])) },
  },
];
