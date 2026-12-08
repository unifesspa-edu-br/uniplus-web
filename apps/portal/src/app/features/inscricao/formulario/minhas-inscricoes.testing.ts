import { HttpHeaders } from '@angular/common/http';
import { of } from 'rxjs';
import { apiOk } from '@uniplus/shared-core/http';
import {
  type InscricaoDto,
  type MinhaInscricaoDto,
  SituacaoInscricaoCodigo,
} from '@uniplus/shared-data/selecao';
import { MinhasInscricoesService } from '../minhas-inscricoes.service';
import { acoesDe, inscricao as inscricaoDaLista } from '../inscricao-lista.page.testing';

const RASCUNHO = SituacaoInscricaoCodigo.RASCUNHO;

export function itemSimulado(inscricao: InscricaoDto): MinhaInscricaoDto {
  const enviada = inscricao.situacao.codigo === SituacaoInscricaoCodigo.ENVIADA;
  const situacao = enviada ? SituacaoInscricaoCodigo.ENVIADA : RASCUNHO;
  return {
    ...inscricaoDaLista(inscricao.processoSeletivoId, RASCUNHO, 'Processo seletivo'),
    inscricaoId: inscricao.id,
    situacao: inscricao.situacao,
    numeroInscricao: inscricao.numeroInscricao,
    numeroDoUltimoComprovante: enviada ? 1 : null,
    acoes: acoesDe(situacao, true),
  };
}

export function provedorDaLista(inscricao: () => InscricaoDto) {
  return {
    provide: MinhasInscricoesService,
    useValue: { listar: () => of(apiOk([itemSimulado(inscricao())], 200, new HttpHeaders())) },
  };
}
