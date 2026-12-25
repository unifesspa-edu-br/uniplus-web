import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal, type Provider, type EnvironmentProviders } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AceitesPendentes, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';

import { CAPACIDADES_DO_TESTE } from '../../../../acesso/capacidades-na-banca.testing';
import type { BancaDoProcesso } from '../bancas-do-processo';
import { BANCA_DA_FASE, FASE, PROCESSO } from '../bancas.testing';
import { EnviosDasBancas } from '../envios-das-bancas';
import type { AnaliseDasBancas, BancaDaAnalise } from './analise-das-bancas';
import { AnaliseDasBancasComponent } from './analise-das-bancas.component';

export const IDENTIFICACAO: BancaDoProcesso = {
  nome: 'Banca de homologação das inscrições',
  recorte: ['RENDA', 'ETNICO_RACIAL'],
  local: { processoId: PROCESSO, faseId: FASE, etapaId: null, bancaId: BANCA_DA_FASE },
};

export const BANCA: BancaDaAnalise = {
  identificacao: IDENTIFICACAO,
  cadastro: {
    local: IDENTIFICACAO.local,
    dados: { nome: IDENTIFICACAO.nome, local: 'Sala de teste, bloco 1', periodosDeTrabalho: [] },
    revisao: '"0"',
  },
  local: 'Sala de teste, bloco 1',
  horarios: ['25/01/2027, 14:00 a 25/01/2027, 18:00'],
  situacao: 'Em funcionamento',
  encerrada: false,
};

export const ANALISE: AnaliseDasBancas = {
  bancaDeclaradaId: IDENTIFICACAO.local.bancaId,
  etapaId: null,
  titulo: 'Homologação das inscrições',
  regras: [{ termo: 'Modalidades atendidas', texto: 'Todas' }],
  bancas: [BANCA],
  podeAlterar: true,
  organizadaEmChamadas: false,
  unidade: 'CEPS — Centro de Processos Seletivos',
  periodo: { inicio: null, fim: null },
  aceitaOutraBanca: true,
  entrevista: null,
  lista: { emVigor: null, aviso: null, julgaRecurso: false, revisao: '"0"' },
  faltaSegundaBanca: false,
};

const PROVIDERS: (Provider | EnvironmentProviders)[] = [
  EnviosDasBancas,
  CAPACIDADES_DO_TESTE,
  provideHttpClient(withInterceptors([apiResultInterceptor])),
  provideHttpClientTesting(),
  { provide: SELECAO_BASE_PATH, useValue: '' },
  {
    provide: AceitesPendentes,
    useValue: { solicitar: () => undefined, aceitesRegistrados: signal(0) },
  },
  { provide: PermissoesService, useValue: { estado: () => 'carregada', temAlguma: () => false } },
];

export function prepararPainel(): void {
  TestBed.configureTestingModule({ providers: PROVIDERS });
}

export async function montarPainel(
  analise = ANALISE,
): Promise<ComponentFixture<AnaliseDasBancasComponent>> {
  const fixture = TestBed.createComponent(AnaliseDasBancasComponent);
  fixture.componentRef.setInput('analise', analise);
  fixture.componentRef.setInput('idBase', 'analise-1');
  await fixture.whenStable();
  return fixture;
}

export const textoDe = (elemento: Element): string =>
  elemento.textContent?.replace(/\s+/g, ' ').trim() ?? '';

export const botaoDoPainel = (raiz: Element, nome: string): HTMLButtonElement | undefined =>
  [...raiz.querySelectorAll('button')].find((botao) => textoDe(botao) === nome);
