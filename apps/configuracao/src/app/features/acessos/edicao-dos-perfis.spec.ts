import { CategoriaDaRemocao } from '@uniplus/shared-data/autorizacao';
import { signal } from '@angular/core';
import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFailure, type ProblemDetails } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  PerfisApi,
  VersoesDoPerfilApi,
  type EnvioDoDocumentoDto,
  type PerfilDto,
} from '@uniplus/shared-data/autorizacao';
import { EdicaoDosPerfis } from './edicao-dos-perfis';
import { CODIGO_NOME_DUPLICADO } from './perfil-form';
import { provideMensagensDeAcesso } from './mensagens-de-acesso';
import {
  CAUSAS_SEM_LUGAR_NA_TELA,
  MENSAGENS_DO_CAMPO,
  duasCausasDoCampo,
  mensagensDoControle,
} from '../../shared/formulario/recusas.testing';
import { CLASSIFICACAO_DE_PROTECAO, ok, recusa, recusaComCausas } from './testes';
import { CatalogoDePermissoesStore } from './versoes/catalogo-de-permissoes.store';
import { DocumentoDaVersaoService } from './versoes/documento-da-versao.service';
import { EnvioDaVersao } from './versoes/envio-da-versao';
import { EscritaDoPerfil } from './versoes/escrita-do-perfil';
import { LeituraDosPerfis } from './versoes/leitura-dos-perfis';
import { ACESSO_EM_VIGOR } from './versoes/situacao-do-acesso.testing';

const LEITE = 'selecao:processos:consultar';
const ESCREVER = 'selecao:processos:configurar';
const APROVAR = 'selecao:processos:aprovar';
const PDF = new File(['%PDF'], 'portaria.pdf', { type: 'application/pdf' });
const ENVIO = {
  perfilId: 'p1',
  versaoId: 'v-nova',
  urlDeEnvio: 'https://armazenamento.test/envio',
} as EnvioDoDocumentoDto;

function perfil(permissoes: readonly string[]): PerfilDto {
  return {
    id: 'p1',
    nome: 'Operador de inscrições',
    descricao: 'Opera as inscrições.',
    ativo: true,
    governanca: null,
    sensibilidade: CLASSIFICACAO_DE_PROTECAO.INTERNO,
    situacaoDoAcesso: ACESSO_EM_VIGOR,
    composicaoEmVigor: {
      numero: 1,
      permissoes: permissoes.map((codigo) => ({
        codigo,
        nome: codigo,
        sensibilidade: CLASSIFICACAO_DE_PROTECAO.INTERNO,
      })),
    },
    versaoPendente: null,
    ultimaVersaoEncerradaSemVigor: null,
  } as unknown as PerfilDto;
}

const CAUSAS_DO_NOME_DUPLICADO = [
  { field: 'nome', code: CODIGO_NOME_DUPLICADO, message: 'Já existe esse nome.' },
  { code: 'uniplus.autorizacao.perfil.revisar', message: 'Confira o pedido.' },
];

/** A recusa da API com o código, o status e as causas dados. */
function recusaDaApi(code: string, status: number, errors: ProblemDetails['errors']) {
  const problema = { type: 'x', title: 'Recusado', status, code, traceId: 'rastreio-1', errors };
  return apiFailure(problema, status, new HttpHeaders());
}

describe('EdicaoDosPerfis', () => {
  const perfis = { criar: vi.fn(), remover: vi.fn() };
  const versoes = { propor: vi.fn() };
  const documento = { enviar: vi.fn() };
  const notificacoes = { success: vi.fn(), errorFromProblem: vi.fn() };
  const leitura = { carregando: signal(false), mensagemDeErro: signal(null), recarregar: vi.fn() };
  const catalogo = { carregar: vi.fn() };
  let edicao: EdicaoDosPerfis;
  let escrita: EscritaDoPerfil;

  function preencher(parcial: Partial<Record<keyof typeof edicao.form.controls, string>>): void {
    edicao.form.patchValue(parcial);
    TestBed.tick();
  }

  /** O perfil novo com nome, descrição, protocolo, uma permissão e o PDF. */
  function prepararPerfilNovo(): void {
    preencher({ nome: 'Operador', descricao: 'Opera.', protocolo: 'P-1' });
    edicao.alternar(ESCREVER);
    edicao.documento.set(PDF);
  }

  beforeEach(() => {
    vi.resetAllMocks();
    leitura.carregando.set(false);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideMensagensDeAcesso(),
        EdicaoDosPerfis,
        EnvioDaVersao,
        EscritaDoPerfil,
        { provide: LeituraDosPerfis, useValue: leitura },
        { provide: PerfisApi, useValue: perfis },
        { provide: VersoesDoPerfilApi, useValue: versoes },
        { provide: DocumentoDaVersaoService, useValue: documento },
        { provide: CatalogoDePermissoesStore, useValue: catalogo },
        { provide: NotificationService, useValue: notificacoes },
      ],
    });
    edicao = TestBed.inject(EdicaoDosPerfis);
    escrita = TestBed.inject(EscritaDoPerfil);
    documento.enviar.mockResolvedValue({ ok: true });
  });

  describe('perfil novo', () => {
    beforeEach(() => {
      edicao.abrirCriacao();
      TestBed.tick();
    });

    it('carrega o catálogo e abre o formulário', () => {
      expect(catalogo.carregar).toHaveBeenCalled();
      expect(edicao.formAberto()).toBe(true);
      expect(edicao.exigeDocumento()).toBe(true);
    });

    it('não envia sem nome, permissão, protocolo e documento, e aponta cada falta', async () => {
      await edicao.salvar();

      expect(perfis.criar).not.toHaveBeenCalled();
      expect(edicao.erroDasPermissoes()).toBe('Marque ao menos uma permissão.');
      expect(edicao.erroDoDocumento()).toBe('Anexe o PDF do documento instituidor.');
      expect(edicao.form.controls.nome.touched).toBe(true);
      expect(edicao.form.controls.protocolo.invalid).toBe(true);
    });

    it('cria o perfil, envia o PDF, avisa, fecha e relê a lista', async () => {
      preencher({ nome: ' Operador ', descricao: 'Opera.', protocolo: 'P-1/2026' });
      edicao.alternar(ESCREVER);
      edicao.documento.set(PDF);
      perfis.criar.mockReturnValue(of(ok(ENVIO)));

      await edicao.salvar();

      expect(perfis.criar).toHaveBeenCalledWith(
        {
          nome: 'Operador',
          descricao: 'Opera.',
          permissoes: [ESCREVER],
          protocolo: 'P-1/2026',
          tamanhoDoDocumento: PDF.size,
        },
        expect.anything(),
      );
      expect(documento.enviar).toHaveBeenCalledWith(ENVIO, PDF, expect.any(Function));
      expect(notificacoes.success).toHaveBeenCalledWith('Perfil criado');
      expect(edicao.formAberto()).toBe(false);
      expect(leitura.recarregar).toHaveBeenCalled();
    });

    it('marca o nome já existente no campo e mantém o formulário aberto', async () => {
      prepararPerfilNovo();
      perfis.criar.mockReturnValue(of(recusa('uniplus.autorizacao.perfil.nome_duplicado', 409)));

      await edicao.salvar();

      expect(edicao.form.controls.nome.errors).not.toBeNull();
      expect(edicao.formAberto()).toBe(true);
      expect(edicao.erroDoForm()).toBeNull();
    });

    it('com causas no nome já existente, cada causa vai ao seu lugar uma vez', async () => {
      prepararPerfilNovo();
      perfis.criar.mockReturnValue(
        of(recusaDaApi(CODIGO_NOME_DUPLICADO, 409, CAUSAS_DO_NOME_DUPLICADO)),
      );

      await edicao.salvar();

      expect(mensagensDoControle(edicao.form.controls.nome)).toEqual(['Já existe esse nome.']);
      expect(edicao.erroDoForm()).toBe('Confira o pedido.');
    });

    it('a causa da remoção, que o perfil novo não mostra, vai ao resumo', async () => {
      prepararPerfilNovo();
      const causa = { field: 'motivo', code: 'uniplus.motivo', message: 'Motivo recusado.' };
      perfis.criar.mockReturnValue(of(recusaDaApi('uniplus.validacao', 422, [causa])));

      await edicao.salvar();

      expect(mensagensDoControle(edicao.form.controls.motivoDaRemocao)).toEqual([]);
      expect(edicao.erroDoForm()).toBe('Motivo recusado.');
    });

    it('registra a versão mesmo quando o PDF não sobe, e manda enviar o documento depois', async () => {
      prepararPerfilNovo();
      perfis.criar.mockReturnValue(of(ok(ENVIO)));
      documento.enviar.mockResolvedValue({ ok: false, mensagem: 'Falha ao enviar o arquivo.' });

      await edicao.salvar();

      expect(escrita.erroDaAcao()).toContain('Abra o perfil e envie o documento.');
      expect(notificacoes.success).not.toHaveBeenCalled();
      expect(edicao.formAberto()).toBe(false);
    });

    it('depois de falha sem desfecho conhecido, repete o mesmo envio', async () => {
      prepararPerfilNovo();
      perfis.criar.mockReturnValueOnce(of(recusa('uniplus.erro', 503)));
      perfis.criar.mockReturnValueOnce(of(ok(ENVIO)));

      await edicao.salvar();
      expect(edicao.envioEmAberto()).toBe(true);
      expect(edicao.erroDoForm()).toContain('Não foi possível saber se o perfil foi criado.');

      preencher({ nome: 'Outro nome' });
      await edicao.salvar();

      const [primeira, segunda] = perfis.criar.mock.calls.map(([corpo]) => corpo);
      expect(segunda).toEqual(primeira);
      expect(edicao.envioEmAberto()).toBe(false);
    });
  });

  describe('versão nova de um perfil que existe', () => {
    beforeEach(() => {
      edicao.abrirProposta(perfil([LEITE, ESCREVER]));
      TestBed.tick();
    });

    it('parte das permissões em vigor e não propõe nada enquanto nada muda', async () => {
      expect([...edicao.marcadas()].sort()).toEqual([ESCREVER, LEITE]);
      expect(edicao.destino()).toBe('nada');

      await edicao.salvar();

      expect(edicao.erroDoForm()).toBe(
        'Nada mudou. Altere o nome, a descrição, as permissões ou o documento para enviar.',
      );
      expect(versoes.propor).not.toHaveBeenCalled();
    });

    it('propõe versão quando só o protocolo ou o documento mudam, sem mexer nas permissões', async () => {
      preencher({ protocolo: 'P-9/2026' });
      expect(edicao.destino()).toBe('versao');
      expect(edicao.diferenca()).toEqual({ acrescimo: [], remocao: [] });

      edicao.documento.set(PDF);
      versoes.propor.mockReturnValue(of(ok(ENVIO)));
      await edicao.salvar();

      expect(versoes.propor).toHaveBeenCalledWith(
        'p1',
        expect.objectContaining({ protocolo: 'P-9/2026', permissoes: [ESCREVER, LEITE].sort() }),
        expect.anything(),
      );
    });

    it('com o documento escolhido e sem protocolo, aponta o campo em vez de dizer que nada mudou', async () => {
      edicao.documento.set(PDF);
      TestBed.tick();

      await edicao.salvar();

      expect(edicao.destino()).toBe('versao');
      expect(edicao.erroDoForm()).toBeNull();
      expect(edicao.form.controls.protocolo.invalid).toBe(true);
      expect(versoes.propor).not.toHaveBeenCalled();
    });

    it('destaca o que foi acrescentado e o que foi removido', () => {
      edicao.alternar(APROVAR);
      edicao.alternar(LEITE);

      expect(edicao.diferenca()).toEqual({ acrescimo: [APROVAR], remocao: [LEITE] });
    });

    it('com acréscimo, pede o documento e propõe a versão sem remoção', async () => {
      edicao.alternar(APROVAR);
      preencher({ protocolo: 'P-2' });
      edicao.documento.set(PDF);
      versoes.propor.mockReturnValue(of(ok(ENVIO)));

      await edicao.salvar();

      expect(versoes.propor).toHaveBeenCalledWith(
        'p1',
        expect.objectContaining({
          permissoes: [APROVAR, ESCREVER, LEITE].sort(),
          protocolo: 'P-2',
        }),
        expect.anything(),
      );
      const corpo = versoes.propor.mock.calls[0]?.[1];
      expect(corpo).not.toHaveProperty('motivoDaRemocao');
      expect(corpo).not.toHaveProperty('categoriaDaRemocao');
      expect(notificacoes.success).toHaveBeenCalledWith('Versão proposta');
    });

    it('com acréscimo e remoção juntos, exige motivo e categoria da remoção', async () => {
      edicao.alternar(APROVAR);
      edicao.alternar(LEITE);
      preencher({ protocolo: 'P-2' });
      edicao.documento.set(PDF);

      await edicao.salvar();

      expect(edicao.exigeRemocao()).toBe(true);
      expect(versoes.propor).not.toHaveBeenCalled();
      expect(edicao.form.controls.motivoDaRemocao.invalid).toBe(true);
      expect(edicao.form.controls.categoriaDaRemocao.invalid).toBe(true);

      preencher({
        motivoDaRemocao: ' Excesso de acesso. ',
        categoriaDaRemocao: CategoriaDaRemocao.MUDANCA_DE_FUNCAO,
      });
      versoes.propor.mockReturnValue(of(ok(ENVIO)));
      await edicao.salvar();

      expect(versoes.propor).toHaveBeenCalledWith(
        'p1',
        expect.objectContaining({
          motivoDaRemocao: 'Excesso de acesso.',
          categoriaDaRemocao: CategoriaDaRemocao.MUDANCA_DE_FUNCAO,
        }),
        expect.anything(),
      );
    });

    it('só removendo, vale na hora e dispensa o documento', async () => {
      edicao.alternar(LEITE);
      preencher({
        motivoDaRemocao: 'Excesso de acesso.',
        categoriaDaRemocao: CategoriaDaRemocao.INCIDENTE,
      });
      perfis.remover.mockReturnValue(of(ok(perfil([ESCREVER]))));

      expect(edicao.exigeDocumento()).toBe(false);
      await edicao.salvar();

      expect(perfis.remover).toHaveBeenCalledWith(
        'p1',
        {
          permissoes: [LEITE],
          motivo: 'Excesso de acesso.',
          categoria: CategoriaDaRemocao.INCIDENTE,
        },
        expect.anything(),
      );
      expect(versoes.propor).not.toHaveBeenCalled();
      expect(notificacoes.success).toHaveBeenCalledWith('Permissões removidas');
    });

    it('trocar só o texto também é uma versão e pede o documento', async () => {
      preencher({ descricao: 'Nova descrição.' });

      expect(edicao.destino()).toBe('versao');
      await edicao.salvar();

      expect(edicao.erroDoDocumento()).toBe('Anexe o PDF do documento instituidor.');
    });

    it('marca todas as causas de cada campo e leva ao resumo as que o formulário não tem', async () => {
      edicao.alternar(APROVAR);
      preencher({ protocolo: 'P-2' });
      edicao.documento.set(PDF);
      const permissoes = { field: 'permissoes', code: 'p', message: 'Permissão recusada.' };
      const errors = [...duasCausasDoCampo('Protocolo'), permissoes, ...CAUSAS_SEM_LUGAR_NA_TELA];
      versoes.propor.mockReturnValue(of(recusaComCausas(errors)));

      await edicao.salvar();

      expect(mensagensDoControle(edicao.form.controls.protocolo)).toEqual(MENSAGENS_DO_CAMPO);
      expect(edicao.erroDasPermissoes()).toBe('Permissão recusada.');
      for (const causa of CAUSAS_SEM_LUGAR_NA_TELA) {
        expect(edicao.erroDoForm()).toContain(causa.message);
      }
      expect(edicao.formAberto()).toBe(true);
    });

    it('mostra no formulário a recusa de haver versão pendente', async () => {
      edicao.alternar(APROVAR);
      preencher({ protocolo: 'P-2' });
      edicao.documento.set(PDF);
      versoes.propor.mockReturnValue(
        of(recusa('uniplus.autorizacao.perfil.versao_pendente_existente', 409)),
      );

      await edicao.salvar();

      expect(edicao.erroDoForm()).toContain('O perfil já tem uma versão aguardando aprovação.');
      expect(edicao.formAberto()).toBe(true);
    });
  });
});
