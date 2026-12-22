import { TestRequest } from '@angular/common/http/testing';
import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DIA_ESTADUAL,
  ESCRITA_DO_CALENDARIO,
  ESCRITA_DO_DIA,
  LEITURA,
  PaginaDoDetalhe,
  calendarioCom,
  montarDetalhe,
  problema,
} from './calendario-dias-uteis.testing';

const MOTIVO = 'Aguarde a atualização do calendário terminar.';
const AVISO = '[data-testid="aviso-da-atualizacao"]';
const ADICIONAR = 'cfg-ocorrencias-do-dia .btn--primary';
const DIA = '16 de setembro de 2026';
const OUTRO_ID = '019f41cf-69fd-759a-ac6d-09acabc1b200';
const LEITURA_DO_OUTRO = LEITURA.replace(/[^/]+$/, OUTRO_ID);
const ESCRITA_NO_OUTRO = `${ESCRITA_DO_CALENDARIO}/${OUTRO_ID}/dias-nao-uteis`;
const OUTRO_CALENDARIO = { ...calendarioCom([]), id: OUTRO_ID };

describe('CalendarioDiasUteisDetalhePage — releitura depois de incluir', () => {
  let p: PaginaDoDetalhe;
  const aviso = () => p.elemento(AVISO).textContent?.trim() ?? '';
  const adicionar = () => p.elemento<HTMLButtonElement>(ADICIONAR);

  beforeEach(async () => {
    ligarRelogioControlado();
    p = await montarDetalhe([DIA_ESTADUAL]);
  });
  afterEach(() => {
    vi.useRealTimers();
    p.http.verify();
  });

  async function incluir(): Promise<TestRequest> {
    await p.abrirCadastro(DIA);
    p.escrever(p.campo('descricao') as HTMLTextAreaElement, 'Data nova');
    await p.propagar();
    (await p.enviar()).flush(calendarioCom([DIA_ESTADUAL]));
    await p.propagar();
    return p.http.expectOne(LEITURA);
  }

  async function responder(releitura: TestRequest): Promise<void> {
    releitura.flush(calendarioCom([DIA_ESTADUAL]));
    await p.propagar();
  }

  async function abrirODia(): Promise<void> {
    p.botaoDoDia(DIA).click();
    await p.propagar();
  }

  it('«Adicionar feriado» fica indisponível com o motivo e não abre o formulário', async () => {
    const releitura = await incluir();
    await abrirODia();

    const id = adicionar().getAttribute('aria-describedby');
    expect(adicionar().getAttribute('aria-disabled')).toBe('true');
    expect(p.fixture.nativeElement.querySelector(`[id="${id}"]`)?.textContent?.trim()).toBe(MOTIVO);
    adicionar().click();
    await p.propagar();
    expect(p.edicao.aberto()).toBe(false);

    await responder(releitura);
    expect(adicionar().getAttribute('aria-disabled')).toBeNull();
  });

  it('um envio durante a releitura não parte', async () => {
    const releitura = await incluir();
    p.edicao.form.controls.data.setValue('2026-09-17');
    p.edicao.form.controls.descricao.setValue('Outro feriado');
    expect(p.edicao.form.valid).toBe(true);

    p.edicao.salvar();
    await p.propagar();

    p.http.expectNone(ESCRITA_DO_DIA);
    await responder(releitura);
  });

  it('a página avisa a atualização numa região que já existia, sem desmontar a grade', async () => {
    const regiao = p.elemento(AVISO);
    const dia = p.botaoDoDia(DIA);
    expect(regiao.getAttribute('role')).toBe('status');
    expect(aviso()).toBe('');

    const releitura = await incluir();
    expect(p.elemento(AVISO)).toBe(regiao);
    expect(aviso()).toBe('Atualizando o calendário');
    expect(p.botaoDoDia(DIA)).toBe(dia);

    await responder(releitura);
    expect(aviso()).toBe('');
    expect(p.botaoDoDia(DIA)).toBe(dia);
  });

  it('a falha na releitura libera a inclusão e esvazia o aviso', async () => {
    const releitura = await incluir();

    releitura.flush(...problema(503));
    await p.propagar();

    expect(aviso()).toBe('');
    expect(p.edicao.gravando()).toBe(false);
    p.store.tentarNovamente();
    await p.propagar();
    await responder(p.http.expectOne(LEITURA));
    await abrirODia();
    expect(adicionar().getAttribute('aria-disabled')).toBeNull();
  });

  describe('ao trocar de calendário com a releitura pendente', () => {
    async function trocarDeCalendario(): Promise<TestRequest> {
      const releituraDoAnterior = await incluir();
      p.parametros.next({ id: OUTRO_ID });
      await p.propagar();
      expect(releituraDoAnterior.cancelled).toBe(true);
      expect(aviso()).toBe('Atualizando o calendário');
      return p.http.expectOne(LEITURA_DO_OUTRO);
    }

    async function incluirNoOutro(): Promise<void> {
      await p.abrirCadastro(DIA);
      p.escrever(p.campo('descricao') as HTMLTextAreaElement, 'Data do outro');
      await p.propagar();
      p.salvar().click();
      await p.propagar();
      p.http.expectOne(ESCRITA_NO_OUTRO).flush(OUTRO_CALENDARIO);
      await p.propagar();
      p.http.expectOne(LEITURA_DO_OUTRO).flush(OUTRO_CALENDARIO);
      await p.propagar();
    }

    function esperarEsperaLiberada(): void {
      expect(aviso()).toBe('');
      expect(p.edicao.gravando()).toBe(false);
    }

    it('a resposta do outro calendário libera a inclusão nele', async () => {
      const leitura = await trocarDeCalendario();

      leitura.flush(OUTRO_CALENDARIO);
      await p.propagar();

      esperarEsperaLiberada();
      await incluirNoOutro();
    });

    it('a falha na leitura do outro calendário também libera a espera', async () => {
      const leitura = await trocarDeCalendario();

      leitura.flush(...problema(503));
      await p.propagar();

      esperarEsperaLiberada();
      p.store.tentarNovamente();
      await p.propagar();
      p.http.expectOne(LEITURA_DO_OUTRO).flush(OUTRO_CALENDARIO);
      await p.propagar();
      await incluirNoOutro();
    });
  });

  it('a consulta que não segue uma inclusão não avisa', async () => {
    p.store.recarregar();
    await p.propagar();

    expect(aviso()).toBe('');
    await responder(p.http.expectOne(LEITURA));
  });
});
