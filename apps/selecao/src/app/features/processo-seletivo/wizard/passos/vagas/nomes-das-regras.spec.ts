import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { ORGANIZACAO_BASE_PATH } from '@uniplus/shared-data/organizacao';
import { PUBLICACOES_BASE_PATH } from '@uniplus/shared-data/publicacoes';
import { SELECAO_BASE_PATH, TipoRegraCodigo } from '@uniplus/shared-data/selecao';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import { ReleituraDoSnapshot } from '../../shared/releitura-do-snapshot.service';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { GravacaoDosCamposPressupostos } from '../../shared/campos-pressupostos.service';
import { CatalogoDeDados } from '../cronograma/catalogos/catalogo-de-dados.service';
import { CatalogosDeDistribuicao } from './catalogos-de-distribuicao.service';
import { CatalogoDasRegrasDoPreenchimento } from '../../shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { VagasPassoComponent } from './vagas.component';
import {
  BASE,
  OFERTA,
  REGRA_INSTITUCIONAL,
  REGRA_PSIQ,
  distribuicao,
  servicosDe,
} from './vagas.testing';
import { nomeDaRegra } from '../../shared/nome-da-regra';

const tipo = { codigo: TipoRegraCodigo.REGRA_DISTRIBUICAO_VAGAS, rotulo: '' };
const institucional = { ...REGRA_INSTITUCIONAL, tipo, codigo: 'DISTRIBUICAO_INSTITUCIONAL' };
const provedores = [
  ProcessoSeletivoStore,
  CadastroInicial,
  ReleituraDoSnapshot,
  GravacaoDoProcesso,
  CatalogoDeDados,
  GravacaoDosCamposPressupostos,
  CatalogosDeDistribuicao,
  CatalogoDasRegrasDoPreenchimento,
  { provide: PUBLICACOES_BASE_PATH, useValue: BASE },
  provideHttpClient(withInterceptors([apiResultInterceptor])),
  provideHttpClientTesting(),
  { provide: SELECAO_BASE_PATH, useValue: BASE },
  { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
  { provide: ORGANIZACAO_BASE_PATH, useValue: BASE },
];

describe('Nome da regra de distribuição', () => {
  let controller: HttpTestingController;
  let raiz: HTMLElement;
  let atualizar: () => void;
  let catalogos: ReturnType<typeof servicosDe>['catalogos'];
  let estado: ReturnType<typeof servicosDe>['estado'];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VagasPassoComponent],
      providers: provedores,
    }).compileComponents();
    const fixture = TestBed.createComponent(VagasPassoComponent);
    catalogos = servicosDe(fixture).catalogos;
    estado = servicosDe(fixture).estado;
    controller = TestBed.inject(HttpTestingController);
    raiz = fixture.nativeElement as HTMLElement;
    atualizar = () => fixture.detectChanges();
    atualizar();
    controller.match(() => true).forEach((req) => req.flush([]));
    TestBed.inject(ProcessoSeletivoStore).patchObjectSection('vagas', {
      ofertas: [{ ...distribuicao(OFERTA), propria: true }],
    });
    atualizar();
  });
  afterEach(() => controller.verify());

  it('usa o código quando o nome está vazio', () => {
    expect(nomeDaRegra({ codigo: 'REGRA', rotulo: '  ' })).toBe('REGRA');
  });

  it('mostra na dica o nome institucional recebido do catálogo', () => {
    catalogos.regrasDistribuicao.set([
      { ...institucional, rotulo: 'Nome institucional' },
      { ...REGRA_PSIQ, tipo },
    ]);
    estado.alterarPadrao({
      regraDistribuicaoCodigo: REGRA_PSIQ.codigo,
      regraDistribuicaoVersao: REGRA_PSIQ.versao,
    });
    atualizar();
    expect(raiz.textContent).toContain('escolha «Nome institucional»');
  });

  for (const seletor of ['sel-regra-da-distribuicao', 'sel-oferta-propria']) {
    it(`${seletor} mostra o nome e a versão`, () => {
      catalogos.regrasDistribuicao.set([
        { ...institucional, rotulo: 'Distribuição institucional' },
      ]);
      atualizar();
      expect(raiz.querySelector(seletor)?.textContent).toContain(
        'Distribuição institucional · versão v1',
      );
    });
    it(`${seletor} usa o código quando falta o nome`, () => {
      catalogos.regrasDistribuicao.set([{ ...institucional, rotulo: undefined }]);
      atualizar();
      expect(raiz.querySelector(seletor)?.textContent).toContain(
        'DISTRIBUICAO_INSTITUCIONAL · versão v1',
      );
    });
  }
});
