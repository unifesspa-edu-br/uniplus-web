import type { TestRequest } from '@angular/common/http/testing';
import { MENSAGEM_SEM_RESPOSTA } from '@uniplus/shared-core/http';
import { conteudoInicial } from '@uniplus/shared-inscricao/formulario';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  INSCRICAO_COPIADA,
  PROBLEM_JSON,
  PROCESSO_COM_DERIVACOES,
  proximoPasso,
  relato,
  ROTA_APLICACAO,
  ROTA_INSCRICAO,
  ROTA_PROCESSO,
  usarPasso,
  type ContextoDoPasso,
} from './formulario-passo.testing';
import { formularioDoRascunho } from './formulario-de-inscricao.testing';

describe('FormularioPassoComponent: modelo em respostas incertas', () => {
  let fixture: ContextoDoPasso['fixture'];
  let host: ContextoDoPasso['host'];
  let controller: ContextoDoPasso['controller'];
  let servicoDeModelos: ContextoDoPasso['servicoDeModelos'];
  let comModelosCarregados: ContextoDoPasso['comModelosCarregados'];
  let escolherEAplicar: ContextoDoPasso['escolherEAplicar'];

  usarPasso((contexto) => {
    ({ fixture, host, controller, servicoDeModelos, comModelosCarregados, escolherEAplicar } =
      contexto);
  });

  const pedirModelo = (codigo: string) =>
    servicoDeModelos().pedir(
      formularioDoRascunho(conteudoInicial(), { codigo, gravado: true }),
      codigo === 'INSCRICAO',
    );

  describe('partindo de um modelo', () => {
    beforeEach(() => comModelosCarregados());

    const RESPOSTA_DE_SERVICO_INDISPONIVEL = {
      type: 'about:blank',
      title: 'Serviço indisponível.',
      status: 503,
      traceId: '00000000000000000000000000000007',
    };
    const RESPOSTA_DE_MODELO_RECUSADO = {
      type: 'about:blank',
      title: 'O modelo não serve a este processo.',
      status: 422,
      code: 'uniplus.selecao.validacao',
      traceId: '00000000000000000000000000000009',
    };

    const MODELOS_DISPONIVEIS = [
      { id: 'insc', nome: 'Inscrição de Medicina' },
      { id: 'outro', nome: 'Outra inscrição' },
      { id: 'hab', nome: 'Habilitação padrão' },
    ];

    async function iniciarAplicacaoComRespostaIncerta(): Promise<void> {
      servicoDeModelos().modelos.set(MODELOS_DISPONIVEIS as never);
      const aplicacao = escolherEAplicar('INSCRICAO', 'insc');
      controller.expectOne(ROTA_PROCESSO).flush(PROCESSO_COM_DERIVACOES);
      await proximoPasso();
      controller.expectOne(ROTA_APLICACAO).flush(RESPOSTA_DE_SERVICO_INDISPONIVEL, {
        status: 503,
        statusText: 'Service Unavailable',
        headers: PROBLEM_JSON,
      });
      await aplicacao;
    }

    async function recusarNovaTentativaDeAplicacao(): Promise<void> {
      const nova = fixture.componentInstance.confirmarAplicacao();
      controller.expectOne(ROTA_PROCESSO).flush(PROCESSO_COM_DERIVACOES);
      await proximoPasso();
      controller.expectOne(ROTA_APLICACAO).flush(RESPOSTA_DE_MODELO_RECUSADO, {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: PROBLEM_JSON,
      });
      await nova;
      fixture.detectChanges();
    }

    async function confirmarAplicacaoEmAberto(): Promise<void> {
      servicoDeModelos().escolher('INSCRICAO', 'insc');
      pedirModelo('INSCRICAO');
      const resolvida = fixture.componentInstance.confirmarAplicacao();
      controller.expectOne(ROTA_PROCESSO).flush(PROCESSO_COM_DERIVACOES);
      await proximoPasso();
      controller.expectOne(ROTA_APLICACAO).flush(relato('INSCRICAO'));
      await proximoPasso();
      controller
        .expectOne(ROTA_PROCESSO)
        .flush({ ...PROCESSO_COM_DERIVACOES, formularios: [INSCRICAO_COPIADA] });
      await resolvida;
    }

    it('sem saber se a cópia aconteceu, o passo não grava o rascunho antigo por cima dela', async () => {
      const aplicacao = escolherEAplicar('INSCRICAO', 'insc');
      controller.expectOne(ROTA_PROCESSO).flush(PROCESSO_COM_DERIVACOES);
      await proximoPasso();
      controller.expectOne(ROTA_APLICACAO).flush(
        {
          type: 'about:blank',
          title: 'Serviço indisponível.',
          status: 503,
          traceId: '00000000000000000000000000000006',
        },
        { status: 503, statusText: 'Service Unavailable', headers: PROBLEM_JSON },
      );
      await aplicacao;

      const validacao = fixture.componentInstance.validar();
      expect(validacao.valid).toBe(false);
      expect(validacao.messages?.join(' ')).toContain(
        'Não foi possível confirmar se o modelo “Inscrição de Medicina” foi aplicado ao formulário INSCRICAO',
      );
      fixture.detectChanges();
      const naAba = host.querySelector('#form-0-recusa-modelo')?.textContent ?? '';
      expect(naAba, 'a aba não desmente a trava').toContain(
        'Não foi possível confirmar se o modelo “Inscrição de Medicina” foi aplicado',
      );
      expect(naAba).not.toContain('não foi aplicado');
    });

    function escolherEPedirModelo(codigo: string, modelo: string): void {
      servicoDeModelos().escolher(codigo, modelo);
      pedirModelo(codigo);
    }

    function conferirEscolhaDuranteRespostaIncerta(): void {
      escolherEPedirModelo('INSCRICAO', 'outro');
      expect(
        servicoDeModelos().pendente(),
        'outro modelo trocaria a chave, e a primeira cópia ainda pode chegar',
      ).toBeNull();
      escolherEPedirModelo('HABILITACAO', 'hab');
      expect(
        servicoDeModelos().pendente(),
        'nem em outra aba: as cópias mexem no que é do processo inteiro',
      ).toBeNull();

      escolherEPedirModelo('INSCRICAO', 'insc');
      expect(servicoDeModelos().pendente()?.modelo.id).toBe('insc');
    }

    it('sem saber se a cópia aconteceu, só o mesmo modelo pode ser aplicado de novo', async () => {
      await iniciarAplicacaoComRespostaIncerta();

      conferirEscolhaDuranteRespostaIncerta();

      // A nova tentativa recusada de vez não desfaz a cópia que a primeira pode ter feito.
      await recusarNovaTentativaDeAplicacao();
      const naAba = host.querySelector('#form-0-recusa-modelo')?.textContent ?? '';
      expect(naAba, 'o operador sabe o que corrigir').toContain(
        'A nova tentativa foi recusada: O modelo não serve a este processo.',
      );
      expect(naAba).toContain(
        'Não foi possível confirmar se o modelo “Inscrição de Medicina” foi aplicado',
      );
      // A cópia em aberto se resolve: a outra aba deixa de ser recusada por causa dela.
      await confirmarAplicacaoEmAberto();
      expect(
        servicoDeModelos().recusas().has('HABILITACAO'),
        'a recusa da habilitação era só o bloqueio',
      ).toBe(false);
    });

    it('a nova tentativa com a consulta do processo sem resposta não é chamada de recusa', async () => {
      await iniciarAplicacaoComRespostaIncerta();
      pedirModelo('INSCRICAO');
      const nova = fixture.componentInstance.confirmarAplicacao();
      controller.expectOne(ROTA_PROCESSO).error(new ProgressEvent('error'));
      await nova;
      fixture.detectChanges();

      const naAba = host.querySelector('#form-0-recusa-modelo')?.textContent ?? '';
      expect(naAba).toContain(MENSAGEM_SEM_RESPOSTA);
      expect(naAba).not.toContain('recusada');
    });

    it('a nova tentativa com o envio da cópia sem resposta não é chamada de recusa', async () => {
      await iniciarAplicacaoComRespostaIncerta();
      pedirModelo('INSCRICAO');
      const nova = fixture.componentInstance.confirmarAplicacao();
      controller.expectOne(ROTA_PROCESSO).flush(PROCESSO_COM_DERIVACOES);
      await proximoPasso();
      controller.expectOne(ROTA_APLICACAO).error(new ProgressEvent('error'));
      await nova;
      fixture.detectChanges();

      const naAba = host.querySelector('#form-0-recusa-modelo')?.textContent ?? '';
      expect(naAba).toContain(MENSAGEM_SEM_RESPOSTA);
      expect(naAba).toContain('Não foi possível confirmar se o modelo');
      expect(naAba).not.toContain('recusada');
    });

    /** A cópia chega sem a fase, e o cabeçalho é declarado de novo: `responder` atende esse envio. */
    async function copiarERedeclararCabecalho(
      responder: (envio: TestRequest) => void,
    ): Promise<string> {
      const aplicacao = escolherEAplicar('INSCRICAO', 'insc');
      controller.expectOne(ROTA_PROCESSO).flush(PROCESSO_COM_DERIVACOES);
      await proximoPasso();
      controller.expectOne(ROTA_APLICACAO).flush(relato('INSCRICAO'));
      await proximoPasso();
      const semFase = { ...INSCRICAO_COPIADA, faseId: null };
      controller
        .expectOne(ROTA_PROCESSO)
        .flush({ ...PROCESSO_COM_DERIVACOES, formularios: [semFase] });
      await proximoPasso();
      responder(controller.expectOne((r) => r.method === 'PUT' && r.url === ROTA_INSCRICAO));
      await aplicacao;
      return servicoDeModelos().resumos().get('INSCRICAO')?.join(' ') ?? '';
    }

    it('sem resposta ao declarar de novo o cabeçalho, não afirma que ele não foi gravado', async () => {
      const resumo = await copiarERedeclararCabecalho((envio) =>
        envio.error(new ProgressEvent('error')),
      );

      expect(resumo).toContain(
        `Não foi possível confirmar a gravação do cabeçalho do formulário. ${MENSAGEM_SEM_RESPOSTA} Grave o passo para declará-lo.`,
      );
      expect(resumo).not.toContain('não foi gravado');
    });

    it('com a recusa da API ao declarar de novo o cabeçalho, diz que ele não foi gravado', async () => {
      const resumo = await copiarERedeclararCabecalho((envio) =>
        envio.flush(RESPOSTA_DE_MODELO_RECUSADO, {
          status: 422,
          statusText: 'Unprocessable Entity',
          headers: PROBLEM_JSON,
        }),
      );

      expect(resumo).toContain(
        'O cabeçalho do formulário não foi gravado: O modelo não serve a este processo. Grave o passo para declará-lo.',
      );
    });

    it('com a cópia confirmada e a releitura falhando, a aba diz que o modelo foi aplicado e pede recarregar', async () => {
      const aplicacao = escolherEAplicar('INSCRICAO', 'insc');
      controller.expectOne(ROTA_PROCESSO).flush(PROCESSO_COM_DERIVACOES);
      await proximoPasso();
      controller.expectOne(ROTA_APLICACAO).flush(relato('INSCRICAO'));
      await proximoPasso();
      controller.expectOne(ROTA_PROCESSO).flush(
        {
          type: 'about:blank',
          title: 'Serviço indisponível.',
          status: 503,
          traceId: '00000000000000000000000000000008',
        },
        { status: 503, statusText: 'Service Unavailable', headers: PROBLEM_JSON },
      );
      await aplicacao;
      fixture.detectChanges();

      const naAba = host.querySelector('#form-0-recusa-modelo')?.textContent ?? '';
      expect(naAba).toContain(
        'foi aplicado ao formulário INSCRICAO, mas não foi possível reler o processo. Recarregue o processo',
      );
      expect(naAba).not.toContain('Não foi possível confirmar');
      expect(fixture.componentInstance.validar().valid).toBe(false);
    });
  });
});
