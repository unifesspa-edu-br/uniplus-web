import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CORPO_DO_PEDIDO_EM_PROCESSAMENTO,
  mensagensDoControle,
} from '../../shared/formulario/recusas.testing';
import { EdicaoDaModalidade } from './edicao-da-modalidade';
import { ModalidadeStore } from './modalidade.store';
import { BASE, URL_ADMIN, modalidade } from './modalidades-de-teste.testing';

describe('edição da modalidade', () => {
  const registro = modalidade({
    id: 'modalidade',
    nome: 'Modalidade fictícia',
    descricao: 'Descrição',
    baseLegal: 'Lei',
  });
  const navegar = vi.fn();
  const avisar = vi.fn();
  let edicao: EdicaoDaModalidade;
  let controller: HttpTestingController;
  const modalidadeLida = signal(registro);

  beforeEach(() => {
    navegar.mockReset();
    avisar.mockReset();
    modalidadeLida.set(registro);
    TestBed.configureTestingModule({
      providers: [
        EdicaoDaModalidade,
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
        { provide: ModalidadeStore, useValue: { id: registro.id, modalidade: modalidadeLida } },
        { provide: Router, useValue: { navigate: navegar } },
        {
          provide: NotificationService,
          useValue: { warning: avisar, success: vi.fn(), errorFromProblem: vi.fn() },
        },
      ],
    });
    edicao = TestBed.inject(EdicaoDaModalidade);
    controller = TestBed.inject(HttpTestingController);
    TestBed.tick();
  });
  afterEach(() => controller.verify());

  function enviar(): TestRequest {
    edicao.salvar();
    return controller.expectOne(`${URL_ADMIN}/${registro.id}`);
  }
  function recusar(requisicao: TestRequest, status: number, corpo: object): void {
    requisicao.flush(JSON.stringify({ type: 'about:blank', status, ...corpo }), {
      status,
      statusText: 'Erro',
      headers: { 'content-type': 'application/problem+json' },
    });
  }

  it('preenche o formulário com os dados da modalidade lida', () => {
    expect(edicao.form.getRawValue()).toEqual({
      nome: registro.nome,
      descricao: registro.descricao,
      baseLegal: registro.baseLegal,
    });
  });

  it('envia somente os campos editáveis com nome aparado e textos vazios nulos', () => {
    edicao.form.setValue({ nome: ' Nome ', descricao: ' ', baseLegal: '' });
    const requisicao = enviar();
    expect(requisicao.request.method).toBe('PUT');
    expect(requisicao.request.body).toEqual({
      id: registro.id,
      nome: 'Nome',
      descricao: null,
      baseLegal: null,
    });
    requisicao.flush(null, { status: 204, statusText: 'No Content' });
  });

  const recusasPorCampo = [
    ['Nome', 'nome', 'nome_obrigatorio'],
    ['Nome', 'nome', 'nome_tamanho'],
    ['Descricao', 'descricao', 'descricao_tamanho'],
    ['BaseLegal', 'baseLegal', 'base_legal_tamanho'],
  ] as const;
  it.each(recusasPorCampo)('mostra a recusa %s no campo %s: %s', (campo, controle, codigo) => {
    recusar(enviar(), 422, {
      title: 'Dados inválidos',
      code: 'uniplus.validacao',
      errors: [{ field: campo, code: codigo, message: 'Valor recusado.' }],
    });
    expect(mensagensDoControle(edicao.form.controls[controle])).toContain('Valor recusado.');
  });

  it('mostra o conflito de nome no campo nome', () => {
    recusar(enviar(), 409, {
      title: 'Nome já existe',
      code: 'uniplus.configuracao.modalidade.nome_ja_existe',
    });
    expect(mensagensDoControle(edicao.form.controls.nome)).toContain('Nome já existe');
  });

  it('mostra o conflito de nome e a recusa de descrição nos respectivos campos', () => {
    recusar(enviar(), 422, {
      title: 'Dados inválidos',
      code: 'uniplus.validacao',
      errors: [
        { field: 'Descricao', code: 'descricao_tamanho', message: 'Descrição recusada.' },
        { field: 'Nome', code: 'nome_ja_existe', message: 'Nome já existe.' },
      ],
    });
    expect(mensagensDoControle(edicao.form.controls.nome)).toContain('Nome já existe.');
    expect(mensagensDoControle(edicao.form.controls.descricao)).toContain('Descrição recusada.');
  });

  it('mostra o título da estrutura protegida no alerta geral', () => {
    recusar(enviar(), 422, {
      title: 'Estrutura protegida',
      code: 'uniplus.configuracao.modalidade.estrutura_protegida_nao_editavel',
      errors: [{ code: 'estrutura_protegida_nao_editavel', message: 'Estrutura protegida.' }],
    });
    expect(edicao.erro()).toBe('Estrutura protegida');
  });

  it('avisa e volta à lista quando a modalidade não existe no salvamento', () => {
    recusar(enviar(), 404, { title: 'Não encontrada', code: 'uniplus.nao_encontrado' });
    expect(avisar).toHaveBeenCalledOnce();
    expect(navegar).toHaveBeenCalledWith(['/modalidades']);
  });

  it('reenvia com a mesma chave quando o pedido ainda está em processamento', () => {
    const primeira = enviar();
    recusar(primeira, 409, CORPO_DO_PEDIDO_EM_PROCESSAMENTO);
    const segunda = enviar();
    expect(segunda.request.headers.get('Idempotency-Key')).toBe(
      primeira.request.headers.get('Idempotency-Key'),
    );
    segunda.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('trava o formulário enquanto aguarda o reenvio', () => {
    recusar(enviar(), 409, CORPO_DO_PEDIDO_EM_PROCESSAMENTO);
    expect(edicao.form.disabled).toBe(true);
  });

  it('reenvia o mesmo corpo enquanto o pedido está em processamento', () => {
    const primeira = enviar();
    recusar(primeira, 409, CORPO_DO_PEDIDO_EM_PROCESSAMENTO);
    const segunda = enviar();
    expect(segunda.request.body).toEqual(primeira.request.body);
    segunda.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('preserva os valores pendentes quando ocorre uma releitura', () => {
    edicao.form.controls.nome.setValue('Nome pendente');
    recusar(enviar(), 409, CORPO_DO_PEDIDO_EM_PROCESSAMENTO);
    modalidadeLida.set({ ...registro, nome: 'Nome relido' });
    TestBed.tick();
    expect(edicao.form.getRawValue().nome).toBe('Nome pendente');
  });

  it('soma recusas do servidor aos erros locais do campo', () => {
    const requisicao = enviar();
    edicao.form.controls.nome.setValue('');
    recusar(requisicao, 422, {
      title: 'Dados inválidos',
      code: 'uniplus.validacao',
      errors: [{ field: 'Nome', code: 'nome_obrigatorio', message: 'Nome recusado.' }],
    });
    expect(edicao.form.controls.nome.hasError('required')).toBe(true);
    expect(mensagensDoControle(edicao.form.controls.nome)).toContain('Nome recusado.');
  });
});
