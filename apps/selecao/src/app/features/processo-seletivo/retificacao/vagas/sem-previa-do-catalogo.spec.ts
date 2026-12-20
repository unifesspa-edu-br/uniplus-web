import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppConfigService } from '@uniplus/shared-data/config';
import {
  TipoRegraCodigo,
  type DocumentoDaConfiguracao,
  type RegraCatalogoDto,
} from '@uniplus/shared-data/selecao';
import { expect, it, vi } from 'vitest';
import { CatalogoDasRegrasDoPreenchimento } from '../../wizard/shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { PreenchimentoDasVagasDaRetificacaoComponent } from './preenchimento-das-vagas-da-retificacao.component';
import { PreenchimentoDasVagasDaRetificacao } from './preenchimento-das-vagas-da-retificacao.service';
import { RegrasDeDistribuicaoDoDocumento } from './regras-de-distribuicao-do-documento.service';
import { conjuntoDoDocumentoParaTeste } from './conjunto-do-documento.testing';

const regra = {
  codigo: 'O',
  versao: '1',
  tipo: { codigo: TipoRegraCodigo.REGRA_OCUPACAO_VAGAS },
  ordemDeOcupacao: ['A'],
} as unknown as RegraCatalogoDto;
const documento = {
  distribuicaoVagas: [{ modalidades: [{ codigo: 'A' }] }],
} as unknown as DocumentoDaConfiguracao;
const provedores = [
  {
    provide: CatalogoDasRegrasDoPreenchimento,
    useValue: { regras: signal([regra]), situacao: signal('pronta'), carregar: vi.fn() },
  },
  {
    provide: RegrasDeDistribuicaoDoDocumento,
    useFactory: () => ({
      conjunto: conjuntoDoDocumentoParaTeste(),
      situacao: signal('pronta'),
      temOfertaAberta: signal(false),
      tentarDeNovo: vi.fn(),
    }),
  },
];

function configurar(): void {
  TestBed.configureTestingModule({
    providers: [
      RetificacaoEmEdicao,
      { provide: AppConfigService, useValue: { config: () => ({}) } },
    ],
  });
  TestBed.overrideComponent(PreenchimentoDasVagasDaRetificacaoComponent, {
    remove: { providers: [CatalogoDasRegrasDoPreenchimento, RegrasDeDistribuicaoDoDocumento] },
    add: { providers: [PreenchimentoDasVagasDaRetificacao, ...provedores] },
  });
}

it('não mostra ordem nem quadro quando existe apenas uma escolha parcial', () => {
  configurar();
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir({ id: 'processo', versao: 1, etag: 'versao', documento });
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
  fixture.detectChanges();
  expect(edicao.documento()?.preenchimentoDasVagas).toBeUndefined();
  expect(fixture.nativeElement.querySelector('sel-ordem-de-ocupacao')).toBeNull();
  expect(fixture.nativeElement.querySelector('sel-quadro-de-remanejamento')).toBeNull();
});
