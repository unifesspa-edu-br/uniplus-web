import { CategoriaDaRemocao } from '@uniplus/shared-data/autorizacao';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { PerfisApi, VersoesDoPerfilApi, type PerfilDto } from '@uniplus/shared-data/autorizacao';
import { EdicaoDosPerfis } from './edicao-dos-perfis';
import { PerfilFormularioComponent } from './perfil-formulario.component';
import { CLASSIFICACAO_DE_PROTECAO, recusa, traduzirFalha } from './testes';
import { CatalogoDePermissoesStore } from './versoes/catalogo-de-permissoes.store';
import { DocumentoDaVersaoService } from './versoes/documento-da-versao.service';
import { EnvioDaVersao } from './versoes/envio-da-versao';
import { EscritaDoPerfil } from './versoes/escrita-do-perfil';
import { LeituraDosPerfis } from './versoes/leitura-dos-perfis';
import { ACESSO_EM_VIGOR } from './versoes/situacao-do-acesso.testing';
import {
  CAUSAS_SEM_LUGAR_NA_TELA,
  duasCausasDoCampo,
} from '../../shared/formulario/recusas.testing';

const ESPERA_ESGOTADA = 'uniplus.concorrencia.espera_esgotada';
const LEITURA = 'selecao:processos:consultar';
const ESCRITA = 'selecao:processos:configurar';
const PDF = new File(['%PDF'], 'portaria.pdf', { type: 'application/pdf' });

const PERFIL = {
  id: 'p1',
  nome: 'Operador de inscrições',
  descricao: 'Opera as inscrições.',
  ativo: true,
  governanca: null,
  sensibilidade: CLASSIFICACAO_DE_PROTECAO.INTERNO,
  situacaoDoAcesso: ACESSO_EM_VIGOR,
  composicaoEmVigor: {
    numero: 1,
    permissoes: [LEITURA, ESCRITA].map((codigo) => ({
      codigo,
      nome: codigo,
      sensibilidade: CLASSIFICACAO_DE_PROTECAO.INTERNO,
    })),
  },
  versaoPendente: null,
  ultimaVersaoEncerradaSemVigor: null,
} as unknown as PerfilDto;

/** A recusa 422 da API com uma causa por campo apontado. */
const recusaDosCampos = (campos: Readonly<Record<string, string>>) => ({
  ...recusa('uniplus.validacao.obrigatorio', 422),
  problem: {
    type: 'x',
    title: 'Dados inválidos',
    status: 422,
    code: 'uniplus.validacao.obrigatorio',
    traceId: '',
    errors: Object.entries(campos).map(([field, message]) => ({
      field,
      code: 'uniplus.validacao.obrigatorio',
      message,
    })),
  },
});

describe('EdicaoDosPerfis — motivo e categoria da remoção', () => {
  const perfis = { criar: vi.fn(), remover: vi.fn() };
  const versoes = { propor: vi.fn() };
  const leitura = { carregando: signal(false), mensagemDeErro: signal(null), recarregar: vi.fn() };
  let edicao: EdicaoDosPerfis;

  const preencher = (parcial: Partial<Record<keyof typeof edicao.form.controls, string>>) => {
    edicao.form.patchValue(parcial);
    TestBed.tick();
  };

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        EdicaoDosPerfis,
        EnvioDaVersao,
        EscritaDoPerfil,
        { provide: LeituraDosPerfis, useValue: leitura },
        { provide: PerfisApi, useValue: perfis },
        { provide: VersoesDoPerfilApi, useValue: versoes },
        {
          provide: DocumentoDaVersaoService,
          useValue: {
            enviar: vi.fn(),
            textoDaFalha: traduzirFalha,
          },
        },
        {
          provide: CatalogoDePermissoesStore,
          useValue: {
            carregar: vi.fn(),
            porCodigo: signal(new Map()),
            modulos: signal([]),
            carregando: signal(false),
            falha: signal(null),
            recusa: signal(null),
          },
        },
        { provide: NotificationService, useValue: { success: vi.fn(), errorFromProblem: vi.fn() } },
      ],
    });
    edicao = TestBed.inject(EdicaoDosPerfis);
    edicao.abrirProposta(PERFIL);
    edicao.alternar(LEITURA);
    TestBed.tick();
  });

  it('motivo só com espaços não vale: a remoção não é enviada e o campo fica inválido', async () => {
    preencher({ motivoDaRemocao: '   ', categoriaDaRemocao: CategoriaDaRemocao.INCIDENTE });

    await edicao.salvar();

    expect(perfis.remover).not.toHaveBeenCalled();
    expect(edicao.form.controls.motivoDaRemocao.hasError('required')).toBe(true);
  });

  it('na falha do servidor com várias causas, mostra todas, inclusive as das permissões', async () => {
    preencher({ motivoDaRemocao: 'Excesso.', categoriaDaRemocao: CategoriaDaRemocao.INCIDENTE });
    const causas = [...duasCausasDoCampo('permissoes'), ...CAUSAS_SEM_LUGAR_NA_TELA];
    const falha = recusaDosCampos({});
    perfis.remover.mockReturnValue(
      of({
        ...falha,
        status: 503,
        problem: { ...falha.problem, status: 503, code: ESPERA_ESGOTADA, errors: causas },
      }),
    );

    await edicao.salvar();

    expect(edicao.erroDoForm()).toBe(
      'Item inválido. Campo desconhecido inválido. A operação está bloqueada.',
    );
    expect(edicao.erroDasPermissoes()).toBe('Primeira recusa do campo. Segunda recusa do campo.');
  });

  it('a recusa de motivo e categoria na remoção cai nos campos da tela', async () => {
    perfis.remover.mockReturnValue(
      of(recusaDosCampos({ motivo: 'Informe o motivo.', categoria: 'Escolha a categoria.' })),
    );
    preencher({ motivoDaRemocao: 'Excesso.', categoriaDaRemocao: CategoriaDaRemocao.INCIDENTE });

    await edicao.salvar();

    const { motivoDaRemocao, categoriaDaRemocao } = edicao.form.controls;
    expect(motivoDaRemocao.errors).not.toBeNull();
    expect(categoriaDaRemocao.errors).not.toBeNull();
    expect(edicao.erroDoForm()).toBeNull();
  });

  it('a recusa de motivoDaRemocao e categoriaDaRemocao na proposta cai nos campos da tela', async () => {
    versoes.propor.mockReturnValue(
      of(
        recusaDosCampos({
          motivoDaRemocao: 'Informe o motivo.',
          categoriaDaRemocao: 'Escolha a categoria.',
        }),
      ),
    );
    edicao.alternar(ESCRITA);
    edicao.alternar('selecao:processos:aprovar');
    preencher({
      protocolo: 'P-2',
      motivoDaRemocao: 'Excesso.',
      categoriaDaRemocao: CategoriaDaRemocao.INCIDENTE,
    });
    edicao.documento.set(PDF);

    await edicao.salvar();

    expect(edicao.form.controls.motivoDaRemocao.errors).not.toBeNull();
    expect(edicao.form.controls.categoriaDaRemocao.errors).not.toBeNull();
    expect(edicao.erroDoForm()).toBeNull();
  });

  /** O formulário aberto na tela, com a remoção pedida e os campos da remoção já tocados. */
  const abrirNaTela = () => {
    const fixture = TestBed.createComponent(PerfilFormularioComponent);
    edicao.form.controls.motivoDaRemocao.markAsTouched();
    edicao.form.controls.categoriaDaRemocao.markAsTouched();
    fixture.detectChanges();
    return { fixture, tela: fixture.nativeElement as HTMLElement };
  };

  /** O controle está inválido e aponta, por `aria-describedby`, o elemento com o texto esperado. */
  const descrito = (tela: HTMLElement, campo: string, texto: string): HTMLElement | undefined => {
    const controle = tela.querySelector(campo);
    const ids = (controle?.getAttribute('aria-describedby') ?? '').split(' ');
    expect(controle?.getAttribute('aria-invalid')).toBe('true');
    return (
      ids
        .map((id) => tela.querySelector<HTMLElement>(`[id="${id}"]`))
        .find((el) => el?.textContent?.includes(texto) === true) ?? undefined
    );
  };
  const MOTIVO = 'textarea[formcontrolname="motivoDaRemocao"]';
  const CATEGORIA = 'ui-select[formcontrolname="categoriaDaRemocao"] select';

  it('na tela, o motivo faltante aparece em alerta ligado ao campo e a categoria, no aviso do seletor', () => {
    const { tela } = abrirNaTela();

    const motivo = descrito(tela, MOTIVO, 'Informe o motivo da remoção de permissões.');
    const categoria = descrito(tela, CATEGORIA, 'Escolha a categoria da remoção de permissões.');
    expect(motivo?.getAttribute('role')).toBe('alert');
    expect(categoria).toBeDefined();
  });

  it('na tela, a recusa do servidor para motivo e categoria aparece nos campos', async () => {
    perfis.remover.mockReturnValue(
      of(recusaDosCampos({ motivo: 'Motivo recusado.', categoria: 'Categoria recusada.' })),
    );
    preencher({ motivoDaRemocao: 'Excesso.', categoriaDaRemocao: CategoriaDaRemocao.INCIDENTE });
    const { fixture, tela } = abrirNaTela();

    await edicao.salvar();
    fixture.detectChanges();

    expect(descrito(tela, MOTIVO, 'Motivo recusado.')?.getAttribute('role')).toBe('alert');
    expect(descrito(tela, CATEGORIA, 'Categoria recusada.')).toBeDefined();
  });
});
