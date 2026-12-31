import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CORPO_DO_PEDIDO_EM_PROCESSAMENTO,
  TITULO_DA_FALHA_DO_SERVIDOR,
  falhaDoServidorComCausa,
} from '../../shared/formulario/recusas.testing';
import { EdicaoDoConteudoDoModelo } from './edicao-do-conteudo-do-modelo';
import { ModeloFormularioEdicaoPage } from './modelo-formulario-edicao.page';
import { ModeloFormularioEdicaoStore } from './modelo-formulario-edicao.store';
import {
  MODELO,
  PROBLEMA,
  modelo,
  montarTelaDeEdicao,
  propagarAlteracoes,
  responderCarga,
  salvar,
} from './modelo-formulario-edicao.page.testing';

describe('ModeloFormularioEdicaoPage — envio sem desfecho', () => {
  let fixture: ComponentFixture<ModeloFormularioEdicaoPage>;
  let controller: HttpTestingController;

  beforeEach(async () => {
    ({ fixture, controller } = montarTelaDeEdicao());
    responderCarga(controller);
    await propagarAlteracoes(fixture);
  });

  afterEach(() => controller.verify());

  async function enviar(): Promise<TestRequest> {
    salvar(fixture.nativeElement as HTMLElement);
    const gravacao = controller.expectOne((r) => r.method === 'PUT');
    await propagarAlteracoes(fixture);
    return gravacao;
  }

  async function responder(gravacao: TestRequest, status: number, corpo: object): Promise<void> {
    gravacao.flush(JSON.stringify({ status, ...corpo }), { ...PROBLEMA, status });
    await propagarAlteracoes(fixture);
    await propagarAlteracoes(fixture);
  }

  it('pedido em processamento trava os dados e o reenvio leva a mesma chave e o mesmo corpo', async () => {
    const primeira = await enviar();
    await responder(primeira, 409, CORPO_DO_PEDIDO_EM_PROCESSAMENTO);

    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.querySelector<HTMLFieldSetElement>('fieldset.form-grid')?.disabled).toBe(true);
    const segunda = await enviar();
    expect(segunda.request.headers.get('Idempotency-Key')).toBe(
      primeira.request.headers.get('Idempotency-Key'),
    );
    expect(segunda.request.body).toEqual(primeira.request.body);
    await responder(segunda, 503, { title: 'Serviço indisponível' });
  });

  it('a releitura com o envio pendente não troca os dados, e o reenvio repete os guardados', async () => {
    const primeira = await enviar();
    await responder(primeira, 409, CORPO_DO_PEDIDO_EM_PROCESSAMENTO);

    fixture.debugElement.injector.get(ModeloFormularioEdicaoStore).recarregar();
    await propagarAlteracoes(fixture);
    const relido = { ...modelo, descritivo: { ...modelo.descritivo, nome: 'Nome relido' } };
    controller.expectOne(MODELO).flush(relido);
    await propagarAlteracoes(fixture);

    const segunda = await enviar();
    expect(segunda.request.body).toEqual(primeira.request.body);
    await responder(segunda, 503, { title: 'Serviço indisponível' });
  });

  it('falha 503 com causa de campo não marca o campo e mostra o texto geral', async () => {
    await responder(await enviar(), 503, falhaDoServidorComCausa('Nome'));

    const edicao = fixture.debugElement.injector.get(EdicaoDoConteudoDoModelo);
    expect(edicao.form.controls.nome.errors).toBeNull();
    const resumo = (fixture.nativeElement as HTMLElement).querySelector('.cfg-modelo-resumo');
    expect(resumo?.textContent).toContain(TITULO_DA_FALHA_DO_SERVIDOR);
  });

  const tituloDoResumo = (): string | undefined =>
    (fixture.nativeElement as HTMLElement)
      .querySelector('.cfg-modelo-resumo .alert__title')
      ?.textContent?.trim();

  it('sem resposta, o resumo não afirma que a API recusou a gravação', async () => {
    const gravacao = await enviar();
    gravacao.error(new ProgressEvent('error'));
    await propagarAlteracoes(fixture);
    await propagarAlteracoes(fixture);

    expect(tituloDoResumo()).toBe('Sem resposta do servidor');
  });

  it('com a recusa da API, o resumo diz que ela recusou a gravação', async () => {
    await responder(await enviar(), 422, {
      type: 'about:blank',
      code: 'uniplus.validacao',
      title: 'O modelo não pode ser gravado.',
    });

    expect(tituloDoResumo()).toBe('A API recusou a gravação');
  });
});
