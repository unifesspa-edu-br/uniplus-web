import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ModalidadesApi } from '@uniplus/shared-data/configuracao';
import { AppConfigService } from '@uniplus/shared-data/config';
import {
  TipoRegraCodigo,
  type DocumentoDaConfiguracao,
  type RegraCatalogoDto,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { expect, it, vi } from 'vitest';
import { CatalogoDasRegrasDoPreenchimento } from '../../wizard/shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { RegraDoPreenchimentoComponent } from '../../wizard/shared/preenchimento-das-vagas/regra-do-preenchimento.component';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { PreenchimentoDasVagasDaRetificacaoComponent } from './preenchimento-das-vagas-da-retificacao.component';
import { RegrasDeDistribuicaoDoDocumento } from './regras-de-distribuicao-do-documento.service';

it('mostra aviso e preserva o bloco quando a regra gravada não está no catálogo', () => {
  const regra = (codigo: string, tipo: TipoRegraCodigo) =>
    ({
      codigo,
      versao: '1',
      tipo: { codigo: tipo },
      ordemDeOcupacao: ['A'],
    }) as unknown as RegraCatalogoDto;
  TestBed.configureTestingModule({
    providers: [
      RetificacaoEmEdicao,
      { provide: ModalidadesApi, useValue: { listar: () => of([]) } },
      { provide: AppConfigService, useValue: { config: () => ({}) } },
    ],
  });
  TestBed.overrideComponent(PreenchimentoDasVagasDaRetificacaoComponent, {
    remove: { providers: [CatalogoDasRegrasDoPreenchimento, RegrasDeDistribuicaoDoDocumento] },
    add: {
      providers: [
        {
          provide: CatalogoDasRegrasDoPreenchimento,
          useValue: {
            regras: signal([
              regra('O', TipoRegraCodigo.REGRA_OCUPACAO_VAGAS),
              regra('P', TipoRegraCodigo.REGRA_OCUPACAO_VAGAS),
            ]),
            situacao: signal('pronta'),
            carregar: vi.fn(),
          },
        },
        {
          provide: RegrasDeDistribuicaoDoDocumento,
          useValue: {
            conjunto: computed(() => ['A']),
            situacao: signal('pronta'),
            temOfertaAberta: signal(false),
          },
        },
      ],
    },
  });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const bloco = {
    regraDeOcupacao: { codigo: 'O', versao: '1' },
    regraDoQuadroDeRemanejamento: { codigo: 'AUSENTE', versao: '1' },
    ordemDeOcupacao: ['A'],
    quadroDeRemanejamento: [],
  };
  edicao.abrir({
    id: 'processo',
    versao: 1,
    etag: 'v',
    documento: {
      distribuicaoVagas: [{ modalidades: [{ codigo: 'A' }] }],
      preenchimentoDasVagas: bloco,
    } as unknown as DocumentoDaConfiguracao,
  });
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
  fixture.detectChanges();
  fixture.debugElement
    .query(By.directive(RegraDoPreenchimentoComponent))
    .componentInstance.escolher.emit({ codigo: 'P', versao: '1' });
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent).toContain(
    'Esta escolha não pôde ser gravada: a regra gravada no processo não vale mais para estas modalidades.',
  );
  expect(edicao.documento()?.preenchimentoDasVagas).toEqual(bloco);
});
