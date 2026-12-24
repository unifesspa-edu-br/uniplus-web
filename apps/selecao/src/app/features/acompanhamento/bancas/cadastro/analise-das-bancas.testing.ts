import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal, type Provider, type EnvironmentProviders } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AceitesPendentes, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';

import { CAPACIDADES_DO_TESTE } from '../../../../acesso/capacidades-na-banca.testing';
import { gruposDeBancas } from '../bancas-do-processo';
import { PROCESSO, analisesDoProcesso } from '../bancas.testing';
import { EnviosDasBancas } from '../envios-das-bancas';
import type { AnaliseDasBancas } from './analise-das-bancas';
import { AnaliseDasBancasComponent } from './analise-das-bancas.component';

export const [IDENTIFICACAO] = gruposDeBancas(PROCESSO, analisesDoProcesso().analises)[0].bancas;

export const BANCA = {
  identificacao: IDENTIFICACAO,
  localDeTrabalho: 'Sala de teste, bloco 1',
  horarioDeTrabalho: 'Segunda a sexta, das 8h às 12h',
  situacao: 'Em montagem',
};

export const ANALISE: AnaliseDasBancas = {
  nome: 'Homologação das inscrições',
  unidade: 'CEPS — Centro de Processos Seletivos',
  regras: [{ termo: 'Modalidades atendidas', texto: 'Todas' }],
  bancas: [BANCA],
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
  permiteMudar = true,
): Promise<ComponentFixture<AnaliseDasBancasComponent>> {
  const fixture = TestBed.createComponent(AnaliseDasBancasComponent);
  fixture.componentRef.setInput('analise', analise);
  fixture.componentRef.setInput('idBase', 'analise-1');
  fixture.componentRef.setInput('permiteMudar', permiteMudar);
  await fixture.whenStable();
  return fixture;
}

export const textoDe = (elemento: Element): string =>
  elemento.textContent?.replace(/\s+/g, ' ').trim() ?? '';

export const botaoDoPainel = (raiz: Element, nome: string): HTMLButtonElement | undefined =>
  [...raiz.querySelectorAll('button')].find((botao) => textoDe(botao) === nome);
