import { HttpHeaders } from '@angular/common/http';
import { type ApiResult, apiOk } from '@uniplus/shared-core/http';
import { type InscricaoDto, SituacaoInscricaoCodigo } from '@uniplus/shared-data/selecao';
import { RESPONDIDA, inscricao } from './inscricao-do-candidato.page.testing';

export const okDe = (data: InscricaoDto): ApiResult<InscricaoDto> =>
  apiOk(data, 200, new HttpHeaders());

export const gravadaComSucesso = (
  eTag: string,
  situacao = SituacaoInscricaoCodigo.RASCUNHO,
): InscricaoDto =>
  inscricao({
    ...RESPONDIDA,
    eTag,
    situacao: { codigo: situacao, rotulo: 'Situação de teste' },
    numeroInscricao: '2027-000001',
  });
