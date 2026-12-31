import { HttpHeaders, HttpResponse, type HttpInterceptorFn } from '@angular/common/http';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import type {
  ContaParaPortariaDto,
  LocalDaPortaria,
  BancaDaPessoaDto,
  PessoaDaPortariaDto,
  PortariaDto,
} from '@uniplus/shared-data/selecao';
import { Observable, of } from 'rxjs';
import { vi } from 'vitest';

import { PROCESSO } from '../bancas.testing';
import { CPF_FICTICIO, provedoresDosDialogos } from '../dialogos.testing';

export const PORTARIA_ID = '01960000-0000-7000-0000-000000000b01';

export const LOCAL_DA_PORTARIA: LocalDaPortaria = {
  processoId: PROCESSO,
  portariaId: PORTARIA_ID,
};

export const ROTA_DAS_PORTARIAS = `/api/selecao/processos-seletivos/${PROCESSO}/portarias`;
export const ROTA_DA_PORTARIA = `${ROTA_DAS_PORTARIAS}/${PORTARIA_ID}`;
export const ROTA_DA_CONTA = `${ROTA_DA_PORTARIA}/consulta-de-conta`;
export const ROTA_DO_TERMO = `${ROTA_DA_PORTARIA}/termos`;
export const ROTA_DAS_PESSOAS = `${ROTA_DA_PORTARIA}/pessoas`;

export const PORTARIA: PortariaDto = {
  id: PORTARIA_ID,
  numero: '12/2027',
  data: '2026-12-01',
  analises: [{ analiseId: 'a1', faseId: 'f1', etapaId: null, nome: 'Heteroidentificação' }],
  quantidadeDePessoas: 1,
  numeroEDataPodemMudar: true,
};

export const BANCA_DA_PESSOA: BancaDaPessoaDto = {
  bancaId: 'b1',
  nome: 'Banca A',
  portariaId: PORTARIA_ID,
  analiseId: 'a2',
  faseId: 'f1',
  etapaId: null,
  situacao: {
    codigo: 'DESIGNADA' as BancaDaPessoaDto['situacao']['codigo'],
    rotulo: 'Designada',
  },
  periodosDeTrabalho: [
    { numeroDaChamada: 1, iniciaEm: '2027-01-25T11:00:00Z', terminaEm: '2027-01-25T15:00:00Z' },
  ],
  titularidade: {
    codigo: 'TITULAR' as BancaDaPessoaDto['titularidade']['codigo'],
    rotulo: 'Titular',
  },
  funcao: {
    codigo: 'PRESIDENCIA' as BancaDaPessoaDto['funcao']['codigo'],
    rotulo: 'Presidência',
  },
};

const PESSOA_DA_PORTARIA: PessoaDaPortariaDto = {
  id: 'pessoa-1',
  nome: 'Fernanda Teste',
  telefone: '94999990000',
  email: 'fernanda@exemplo.test',
  situacaoDoTermo: { codigo: 'RECUSADO', rotulo: 'Recusado' },
  motivoDaRecusaDoTermo: {
    codigo: 'SEM_ASSINATURA' as NonNullable<PessoaDaPortariaDto['motivoDaRecusaDoTermo']>['codigo'],
    rotulo: 'Sem assinatura',
  },
  podeSerEscolhida: false,
  retiradaEm: null,
  bancas: [BANCA_DA_PESSOA],
};

export function pessoaDaPortaria(extra: Partial<PessoaDaPortariaDto> = {}): PessoaDaPortariaDto {
  return { ...PESSOA_DA_PORTARIA, ...extra };
}

export const ENVIO_DO_TERMO = {
  termoId: '01960000-0000-7000-0000-000000000b02',
  url: 'https://armazenamento.exemplo.test/termo',
  expiraEm: '2999-01-01T00:00:00Z',
};

export function contaParaPortaria(extra: Partial<ContaParaPortariaDto> = {}): ContaParaPortariaDto {
  return {
    nome: 'Fernanda Teste',
    cpf: CPF_FICTICIO,
    jaConstaNaPortaria: false,
    termoAproveitado: false,
    ...extra,
  };
}

export function pdf(): File {
  return new File(['%PDF'], 'termo.pdf', { type: 'application/pdf' });
}

export function armazenado(): Observable<HttpResponse<unknown>> {
  return of(new HttpResponse({ status: 200, headers: new HttpHeaders({ ETag: '"abc"' }) }));
}

export function armazenamentoSimulado() {
  return { enviar: vi.fn(armazenado) };
}

export function provedoresDaInclusao(armazenamento: unknown) {
  return [...provedoresDosDialogos(), { provide: SignedUploadClient, useValue: armazenamento }];
}

/** A pessoa que pode entrar na banca: termo verificado e ainda fora dela. */
export const PESSOA_ESCOLHIVEL = pessoaDaPortaria({
  situacaoDoTermo: { codigo: 'VERIFICADO', rotulo: 'Verificado' },
  motivoDaRecusaDoTermo: null,
  podeSerEscolhida: true,
  bancas: [],
});

const lida = (body: unknown) => of(new HttpResponse({ status: 200, body }));

/** Responde na hora as leituras da escolha de quem entra na banca. */
export const portariasDaAnaliseDeTeste: HttpInterceptorFn = (pedido, seguir) => {
  if (pedido.method !== 'GET') return seguir(pedido);
  if (pedido.url.endsWith('/portarias') && pedido.params.has('analiseId')) return lida([PORTARIA]);
  if (!pedido.url.endsWith(`/portarias/${PORTARIA_ID}`)) return seguir(pedido);
  return lida({
    ...PORTARIA,
    pessoas: [PESSOA_ESCOLHIVEL, { ...PESSOA_ESCOLHIVEL, id: 'pessoa-2' }],
  });
};
