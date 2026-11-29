import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { ORGANIZACAO_BASE_PATH } from '@uniplus/shared-data/organizacao';
import { PUBLICACOES_BASE_PATH } from '@uniplus/shared-data/publicacoes';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { conteudoInicial } from '@uniplus/shared-inscricao/formulario';
import { describe, expect, it } from 'vitest';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { CadastroInicial } from '../../../shared/cadastro-inicial.service';
import {
  PARAMETROS_COM_INSTANCIA_SUPERIOR,
  opcoesDoRecursoDaUrl,
  umaLeituraDoRecurso,
} from '../../../shared/configuracao-do-recurso/parametros-do-recurso.testing';
import { provideTiposDeDecisaoDaApi } from '../../../shared/decisoes-da-fase-ou-etapa/tipos-de-decisao-da-api.testing';
import { GravacaoDoProcesso } from '../../../shared/gravacao/gravacao-do-processo';
import { formularioDoRascunho } from '../../formulario/formulario-de-inscricao.testing';
import { CATALOGOS_DO_CRONOGRAMA } from '../catalogos/catalogos-do-cronograma';
import { CatalogoDasOpcoesDoRecurso } from '../catalogos/catalogo-das-opcoes-do-recurso.service';
import { etapa } from '../cronograma-do-certame.testing';
import { grupoDaEtapa } from '../cronograma-form';
import { BASE } from '../cronograma.testing';
import { EdicaoDaEtapa } from '../servicos/edicao-da-etapa.service';
import { FormularioDoCronograma } from '../servicos/formulario-do-cronograma.service';
import { ReleituraDosIdentificadores } from '../servicos/releitura-dos-identificadores.service';
import { SEM_RECUSAS_DA_PUBLICACAO } from '../servicos/recusas-da-publicacao-no-cronograma.testing';
import { RecusasDoServidorNasEtapas } from '../servicos/recusas-do-servidor-nas-etapas.service';
import { RecusasDoServidorNasFases } from '../servicos/recusas-do-servidor-nas-fases.service';
import { UnidadesResponsaveisDasFases } from '../servicos/unidades-responsaveis-das-fases.service';
import { ConfiguracaoDoRecursoDaEtapaComponent } from './configuracao-do-recurso-da-etapa.component';

const PROVEDORES = [
  ProcessoSeletivoStore,
  CadastroInicial,
  GravacaoDoProcesso,
  ...CATALOGOS_DO_CRONOGRAMA,
  UnidadesResponsaveisDasFases,
  ReleituraDosIdentificadores,
  FormularioDoCronograma,
  RecusasDoServidorNasEtapas,
  RecusasDoServidorNasFases,
  EdicaoDaEtapa,
  SEM_RECUSAS_DA_PUBLICACAO,
  provideHttpClient(withInterceptors([apiResultInterceptor])),
  provideHttpClientTesting(),
  provideTiposDeDecisaoDaApi(),
  { provide: SELECAO_BASE_PATH, useValue: BASE },
  { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
  { provide: ORGANIZACAO_BASE_PATH, useValue: BASE },
  { provide: PUBLICACOES_BASE_PATH, useValue: BASE },
];
const RECURSO = {
  ...PARAMETROS_COM_INSTANCIA_SUPERIOR,
  regraCodigo: 'PRAZO',
  regraVersao: 'v1',
  atoAncoraCodigo: '',
  leitura: umaLeituraDoRecurso(),
  procedimentos: [],
};

function formulariosNoRascunho(): void {
  const formulario = formularioDoRascunho(conteudoInicial(), {
    codigo: 'RECURSO',
    faseCodigo: 'CLASSIFICACAO',
  });
  TestBed.inject(ProcessoSeletivoStore).projetarSecao('formulario', {
    formularios: [formulario, { ...formulario, codigo: 'OUTRO', faseCodigo: 'OUTRA' }],
  });
}

function carregarOpcoesDoRecurso(): void {
  TestBed.inject(CatalogoDasOpcoesDoRecurso).carregar();
  TestBed.inject(HttpTestingController)
    .match(() => true)
    .forEach((r) => r.flush(opcoesDoRecursoDaUrl(r.request.url) ?? []));
}

function montar() {
  const fixture = TestBed.createComponent(ConfiguracaoDoRecursoDaEtapaComponent);
  fixture.componentRef.setInput(
    'grupo',
    grupoDaEtapa(etapa({ faseCodigo: 'CLASSIFICACAO', recursos: [RECURSO] })),
  );
  fixture.componentRef.setInput('indiceDaEtapa', 0);
  fixture.componentRef.setInput('indiceDoRecurso', 0);
  fixture.componentRef.setInput('recursoDaEtapa', RECURSO);
  carregarOpcoesDoRecurso();
  fixture.detectChanges();
  return fixture;
}

describe('formulário do recurso da etapa', () => {
  it('oferece apenas os formulários da fase da etapa', () => {
    TestBed.configureTestingModule({ providers: PROVEDORES });
    formulariosNoRascunho();
    const fixture = montar();
    const campo = (fixture.nativeElement as HTMLElement).querySelector<HTMLSelectElement>(
      '#cr-rec-0-0-formulario',
    );
    expect(Array.from(campo?.options ?? []).map((opcao) => opcao.value)).toEqual(['', 'RECURSO']);
  });
});
