import { beforeEach, describe, expect, it } from 'vitest';

import {
  acrescentarComModelo as acrescentarComModeloEAguardar,
  ateOCabecalho,
  iniciarAcrescimo,
  iniciarAcrescimoComModelo,
  prepararCopiaEmAberto,
  prepararModelosEFases,
  responderCopia,
} from './formulario-recusas.testing';
import { formularioDoCodigo } from './formularios-do-rascunho';
import { AplicacaoDeModelo } from './servicos/aplicacao-de-modelo.service';
import {
  relato,
  ROTA_APLICACAO,
  usarPasso,
  type ContextoDoPasso,
} from './formulario-passo.testing';

describe('FormularioPassoComponent: acrescentar formulário partindo de um modelo', () => {
  let contexto: ContextoDoPasso;
  let fixture: ContextoDoPasso['fixture'];
  let store: ContextoDoPasso['store'];
  let controller: ContextoDoPasso['controller'];
  let host: ContextoDoPasso['host'];
  let servicoDeModelos: ContextoDoPasso['servicoDeModelos'];

  usarPasso((c) => {
    contexto = c;
    ({ fixture, store, controller, host, servicoDeModelos } = c);
  });

  beforeEach(() => {
    prepararModelosEFases(contexto);
    fixture.detectChanges();
  });

  const acrescentarComModelo = () => iniciarAcrescimoComModelo(contexto);
  const anuncio = (): string => host.querySelector('#form-anuncio')?.textContent ?? '';

  it('o formulário nasce como a cópia do modelo, gravado, e a região viva anuncia o resultado', async () => {
    const acrescimo = acrescentarComModelo();
    expect(store.operacaoEmAndamento(), 'um segundo pedido esperaria a cópia').toBe(true);
    await ateOCabecalho(contexto);
    controller.expectOne(ROTA_APLICACAO).flush(relato('HABILITACAO'));
    await responderCopia(contexto);
    await acrescimo;
    fixture.detectChanges();

    const formulario = formularioDoCodigo(store.draft().formulario, 'HABILITACAO');
    expect(formulario?.gravado).toBe(true);
    expect(formulario?.modeloOrigemCodigo).toBe('HAB');
    expect(store.operacaoEmAndamento()).toBe(false);
    expect(anuncio()).toContain('passou a ser a cópia do modelo');
    expect(anuncio()).not.toContain('com o modelo escolhido');
  });

  it('a cópia recusada deixa o formulário criado sem ela, com a recusa em texto e a aplicação na aba', async () => {
    await acrescentarComModeloEAguardar(contexto, true);

    expect(formularioDoCodigo(store.draft().formulario, 'HABILITACAO')?.modeloOrigemCodigo).toBe(
      null,
    );
    expect(anuncio()).toContain('O modelo não foi aplicado');
    expect(anuncio()).toContain('O servidor não está respondendo no momento');
    expect(host.querySelector('#form-1-recusa-modelo')?.textContent).toContain(
      'O modelo não foi aplicado',
    );
    expect(host.querySelector('#form-1-recusa-modelo')?.textContent).toContain(
      'O servidor não está respondendo no momento',
    );
    const aplicar = host.querySelector<HTMLButtonElement>('#form-1-aplicar-modelo');
    expect(aplicar?.disabled).toBe(false);
  });

  it('a cópia em aberto noutro formulário recusa a criação com cópia, sem chamar a API', async () => {
    prepararCopiaEmAberto(contexto);

    await acrescentarComModelo();
    fixture.detectChanges();

    expect(formularioDoCodigo(store.draft().formulario, 'HABILITACAO')).not.toBeNull();
    expect(anuncio()).toContain('INSCRICAO');
    expect(host.querySelector('#form-1-recusa-modelo')).not.toBeNull();
  });

  it('na inscrição, com outro formulário já gravado, a cópia pede a confirmação da aba', async () => {
    const modelo = servicoDeModelos()
      .modelos()
      .find((item) => item.id === 'insc');
    if (modelo === undefined) throw new Error('O modelo de inscrição não foi carregado.');

    await fixture.componentInstance.acrescentar({
      faseCodigo: 'INSCRICAO',
      codigo: 'INSCRICAO_COMPLEMENTAR',
      modelo,
    });

    expect(fixture.debugElement.injector.get(AplicacaoDeModelo).pendente()?.formulario.codigo).toBe(
      'INSCRICAO_COMPLEMENTAR',
    );
    expect(store.operacaoEmAndamento()).toBe(false);
  });

  it('sem modelo, nada é aplicado e o formulário só é criado ao gravar o passo', async () => {
    await iniciarAcrescimo(contexto, null);
    fixture.detectChanges();

    expect(formularioDoCodigo(store.draft().formulario, 'HABILITACAO')?.gravado).toBe(false);
    expect(anuncio()).toContain('criado no processo ao gravar o passo');
  });
});
