import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AVISO_DO_ENVIO_PENDENTE } from '../../../shared/escrita';
import { problema } from '../ofertas-curso.testing';
import { ValoresDaTurma, valoresDaTurma } from './turma-de-ingresso-form';
import {
  MEDICINA,
  PRIMEIRA_TURMA,
  PaginaDasTurmas,
  SEGUNDA_TURMA,
  URL_DA_ESCRITA,
  URL_DA_OFERTA,
  URL_DAS_TURMAS,
  abrirTurmas,
} from './turmas-de-ingresso.testing';

const TURMA = 'uniplus.configuracao.turma_de_ingresso.';
const OFERTA_NAO_ENCONTRADA = 'uniplus.configuracao.oferta_curso.nao_encontrada';
const TURMA_NAO_ENCONTRADA = `${TURMA}nao_encontrada`;
const URL_DA_PRIMEIRA = `${URL_DA_ESCRITA}/${PRIMEIRA_TURMA.id}`;
const INEXISTENTE = 'A turma não existe mais nesta oferta. A lista foi atualizada.';

const SEGUNDA: ValoresDaTurma = valoresDaTurma(SEGUNDA_TURMA);

const recusa = (campo: string, codigo: string, mensagem: string) => ({
  field: campo,
  code: `${TURMA}${codigo}`,
  message: mensagem,
});

const SOMA = recusa('totalDeVagas', 'vagas_do_ano_acima_das_autorizadas', 'A soma passa de 30.');
const NUMERO = recusa('numero', 'numero_ja_em_uso_no_ano', 'Número já usado em 2027.');
const NOME = recusa('nome', 'nome_ja_em_uso_no_periodo', 'Nome já usado no período.');

const criada = () => ['nova-id', { status: 201, statusText: 'Created' }] as const;
const alterada = () => [null, { status: 204, statusText: 'No Content' }] as const;

describe('turmas de ingresso — cadastro e alteração', () => {
  let pagina: PaginaDasTurmas;

  beforeEach(async () => {
    pagina = await abrirTurmas();
    await pagina.responder([PRIMEIRA_TURMA]);
  });
  afterEach(() => pagina.http.verify());

  async function abrirCadastroPreenchido(): Promise<void> {
    await pagina.clicar(pagina.nova());
    await pagina.preencher(SEGUNDA);
  }

  it('cadastra a turma 2 de Medicina, avisa, relê a lista e devolve o foco', async () => {
    const sucesso = vi.spyOn(TestBed.inject(NotificationService), 'success');
    await abrirCadastroPreenchido();

    const envio = await pagina.enviar(URL_DA_ESCRITA);
    expect(envio.request.method).toBe('POST');
    expect(envio.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(envio.request.body).toEqual({
      numero: 2,
      nome: 'Medicina 2027 — turma 2',
      anoDeIngresso: 2027,
      periodoDeIngresso: 4,
      totalDeVagas: 15,
      identificadorDoCurriculoNoSistemaAcademico: '6412',
    });
    envio.flush(...criada());
    await pagina.propagar();
    await pagina.responder();

    expect(sucesso).toHaveBeenCalledWith('Turma cadastrada');
    expect(pagina.drawer().open).toBe(false);
    expect(pagina.anuncioDaPagina()).toBe('Turma cadastrada.');
    expect(pagina.linhas()).toHaveLength(2);
    expect(document.activeElement).toBe(pagina.nova());
  });

  it('durante o envio, um segundo clique não grava de novo nem fecha o formulário', async () => {
    await abrirCadastroPreenchido();
    const envio = await pagina.enviar(URL_DA_ESCRITA);

    expect(pagina.salvar().textContent?.trim()).toBe('Salvando...');
    for (const botao of [pagina.salvar(), pagina.cancelar()]) {
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      expect(botao.disabled).toBe(false);
      const motivo = pagina.elemento(`#${botao.getAttribute('aria-describedby')}`);
      expect(motivo.textContent).toContain('a turma está sendo salva');
    }
    await pagina.clicar(pagina.salvar());
    await pagina.clicar(pagina.cancelar());
    pagina.http.expectNone(URL_DA_ESCRITA);
    expect(pagina.drawer().open).toBe(true);

    envio.flush(...criada());
    await pagina.propagar();
    await pagina.responder();
  });

  it('altera a turma 1 a partir dos dados dela e devolve o foco ao botão da linha', async () => {
    await pagina.clicar(pagina.editar(1));
    expect(pagina.drawer().textContent).toContain('Editar turma 1 de 2027');
    expect(pagina.campo('totalDeVagas').value).toBe('15');
    expect(pagina.campo('periodoDeIngresso').value).toBe('2');
    await pagina.preencher({ totalDeVagas: '14' });

    const envio = await pagina.enviar(URL_DA_PRIMEIRA);
    expect(envio.request.method).toBe('PUT');
    expect(envio.request.body.totalDeVagas).toBe(14);
    envio.flush(...alterada());
    await pagina.propagar();
    await pagina.responder([{ ...PRIMEIRA_TURMA, totalDeVagas: 14 }]);

    expect(pagina.anuncioDaPagina()).toBe('Turma alterada.');
    expect(document.activeElement).toBe(pagina.editar(1));
  });

  it('diz quanto a soma das turmas do ano pode alcançar', async () => {
    await pagina.clicar(pagina.nova());

    expect(pagina.drawer().textContent).toContain('não pode passar de 30');
  });

  it('não envia com campos em branco e leva o foco ao primeiro deles', async () => {
    await pagina.clicar(pagina.nova());
    await pagina.clicar(pagina.salvar());

    expect(pagina.erroDe('numero')).toBe('Campo obrigatório.');
    expect(pagina.erroDe('periodoDeIngresso')).toBe('Campo obrigatório.');
    expect(document.activeElement).toBe(pagina.campo('numero'));
  });

  it('mostra juntas as recusas de soma, número e nome, nos campos e no aviso', async () => {
    await abrirCadastroPreenchido();
    await pagina.preencher({ totalDeVagas: '100' });

    (await pagina.enviar(URL_DA_ESCRITA)).flush(
      ...problema(422, { code: SOMA.code, title: 'Recusada', errors: [SOMA, NUMERO, NOME] }),
    );
    await pagina.propagar();

    expect(pagina.erroDe('totalDeVagas')).toBe(SOMA.message);
    expect(pagina.erroDe('numero')).toBe(NUMERO.message);
    expect(pagina.erroDe('nome')).toBe(NOME.message);
    for (const { message } of [SOMA, NUMERO, NOME]) {
      expect(pagina.alertaDoFormulario()).toContain(message);
    }
    expect(pagina.drawer().open).toBe(true);
    expect(document.activeElement).toBe(pagina.campo('numero'));
  });

  it('depois da falha do servidor, trava os dados e reenvia com a mesma chave', async () => {
    await abrirCadastroPreenchido();
    const primeiro = await pagina.enviar(URL_DA_ESCRITA);
    primeiro.flush(...problema(500, { code: 'uniplus.internal.unexpected' }));
    await pagina.propagar();

    expect(pagina.alertaDoFormulario()).toContain(AVISO_DO_ENVIO_PENDENTE);
    expect(pagina.campo('nome').disabled).toBe(true);

    await pagina.clicar(pagina.cancelar());
    expect(pagina.drawer().open).toBe(false);
    await pagina.clicar(pagina.nova());
    expect(pagina.campo('nome').value).toBe(SEGUNDA.nome);
    expect(pagina.campo('nome').disabled).toBe(true);

    const segundo = await pagina.enviar(URL_DA_ESCRITA);
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    expect(segundo.request.body).toEqual(primeiro.request.body);
    segundo.flush(...criada());
    await pagina.propagar();
    await pagina.responder();
  });

  it('a falta de permissão na API aparece no aviso, e os dados seguem editáveis', async () => {
    await abrirCadastroPreenchido();
    (await pagina.enviar(URL_DA_ESCRITA)).flush(
      ...problema(403, { code: 'uniplus.auth.forbidden', title: 'Sem permissão' }),
    );
    await pagina.propagar();

    expect(pagina.alertaDoFormulario()).toContain('Sem permissão');
    expect(pagina.alertaDoFormulario()).not.toContain(AVISO_DO_ENVIO_PENDENTE);
    expect(pagina.campo('nome').disabled).toBe(false);
  });

  it.each([
    ['no próprio problema', problema(404, { code: TURMA_NAO_ENCONTRADA })],
    [
      'na última causa, sem campo',
      problema(422, {
        code: SOMA.code,
        errors: [SOMA, { code: TURMA_NAO_ENCONTRADA, message: 'Turma não encontrada.' }],
      }),
    ],
  ])('a turma inexistente %s fecha o formulário e atualiza a lista', async (_caso, resposta) => {
    const aviso = vi.spyOn(TestBed.inject(NotificationService), 'warning');
    await pagina.clicar(pagina.editar(1));
    (await pagina.enviar(URL_DA_PRIMEIRA)).flush(...resposta);
    await pagina.propagar();
    await pagina.responder([]);

    expect(pagina.drawer().open).toBe(false);
    expect(pagina.anuncioDaPagina()).toBe(INEXISTENTE);
    expect(aviso).toHaveBeenCalledWith(
      'A turma não existe mais nesta oferta',
      'A lista foi atualizada.',
    );
    expect(pagina.texto()).toContain('Nenhuma turma de ingresso cadastrada');
  });

  it('a oferta removida avisa, mostra o aviso dela e leva o foco ao título', async () => {
    const aviso = vi.spyOn(TestBed.inject(NotificationService), 'warning');
    await pagina.clicar(pagina.editar(1));
    (await pagina.enviar(URL_DA_PRIMEIRA)).flush(...problema(422, { code: OFERTA_NAO_ENCONTRADA }));
    await pagina.propagar();
    const inexistente = problema(404, { code: OFERTA_NAO_ENCONTRADA });
    pagina.http.expectOne(URL_DA_OFERTA).flush(...inexistente);
    pagina.http.expectOne(URL_DAS_TURMAS).flush(...inexistente);
    await pagina.propagar();

    expect(pagina.anuncioDaPagina()).toBe('A oferta de curso não existe mais.');
    expect(aviso).toHaveBeenCalledWith('A oferta de curso não existe mais', undefined);
    expect(pagina.texto()).toContain('Oferta de curso não encontrada');
    expect(document.activeElement).toBe(pagina.elemento('h1'));
  });

  it('a releitura que falha depois de salvar leva o foco ao título', async () => {
    await pagina.clicar(pagina.editar(1));
    (await pagina.enviar(URL_DA_PRIMEIRA)).flush(...alterada());
    await pagina.propagar();
    pagina.http.expectOne(URL_DA_OFERTA).flush(MEDICINA);
    pagina.http.expectOne(URL_DAS_TURMAS).flush(...problema(500));
    await pagina.propagar();

    expect(pagina.texto()).toContain('Não foi possível carregar as turmas de ingresso');
    expect(pagina.raiz.querySelector('table')).toBeNull();
    expect(document.activeElement).toBe(pagina.elemento('h1'));
  });

  it('o status 404 com outro código não é tratado como turma inexistente', async () => {
    await pagina.clicar(pagina.editar(1));
    (await pagina.enviar(URL_DA_PRIMEIRA)).flush(
      ...problema(404, { code: 'uniplus.rota.inexistente', title: 'Endereço inexistente' }),
    );
    await pagina.propagar();

    expect(pagina.drawer().open).toBe(true);
    expect(pagina.alertaDoFormulario()).toContain('Endereço inexistente');
    pagina.http.expectNone(URL_DA_OFERTA);
    pagina.http.expectNone(URL_DAS_TURMAS);
  });

  it.each([
    ['o formulário aberto', () => pagina.nova(), () => pagina.drawer()],
    ['a confirmação aberta', () => pagina.remover(1), () => pagina.confirmacao()],
  ])('passar para outra oferta fecha %s na anterior', async (_nome, acionar, sobreposicao) => {
    await pagina.clicar(acionar());
    expect(sobreposicao().open).toBe(true);

    await TestBed.inject(Router).navigateByUrl('/ofertas-curso/outra/turmas');
    await pagina.propagar();
    const urlDaOutra = URL_DA_OFERTA.replace(MEDICINA.id, 'outra');
    pagina.http.expectOne(urlDaOutra).flush({ ...MEDICINA, id: 'outra' });
    pagina.http.expectOne(`${urlDaOutra}/turmas`).flush([]);
    await pagina.propagar();

    expect(sobreposicao().open).toBe(false);
  });
});
