import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CPF_DA_CONTA } from '../formulario/inscricao-do-candidato.page.testing';
import {
  ABERTO,
  FIM,
  OUTRA_CONVOCACAO,
  comEnvio,
  formularioAberto,
  recusaDaApi,
} from './convocacao.testing';
import {
  COM_FAMILIA,
  PaginaDaConvocacao,
  abertoComFamilia,
  corpoDe,
  semEspacos,
} from './formulario-da-convocacao.page.testing';

const SEM_RESPOSTA = 'O servidor não está respondendo no momento. Tente de novo em alguns minutos.';

describe('salvar o rascunho do formulário da convocação', () => {
  let pagina: PaginaDaConvocacao;

  beforeEach(() => {
    pagina = new PaginaDaConvocacao();
  });
  afterEach(() => pagina.encerrar());

  const alerta = (titulo: string): Element | undefined =>
    [...pagina.tela.querySelectorAll('.alert')].find(
      (a) => semEspacos(a.querySelector('.alert__title')) === titulo,
    );

  it('envia as respostas, o grupo inteiro e todos os termos aceitos, com a versão lida', () => {
    pagina.abrir();
    pagina.digitar('ESCOLA', 'Escola Nova');
    pagina.digitar('FAMILIA.um.RENDA', '150');

    const pedido = pagina.salvar();

    const [termo] = COM_FAMILIA.formulario.termos;
    expect(pedido.request.headers.get('If-Match')).toBe('"revisao-1"');
    expect(corpoDe(pedido)).toEqual({
      respostas: expect.objectContaining({
        CPF: CPF_DA_CONTA,
        DATA_NASCIMENTO: '1970-02-02',
        ESCOLA: 'Escola Nova',
      }),
      grupos: {
        FAMILIA: [
          { id: 'um', respostas: { RENDA: 150 } },
          { id: 'dois', respostas: { RENDA: 200 } },
        ],
      },
      aceites: [
        {
          formularioCodigo: 'HABILITACAO',
          codigo: 'VERACIDADE',
          versaoId: termo.versaoId,
          hashVersao: termo.conteudo.hashVersao,
        },
      ],
    });
    pagina.responder(pedido, abertoComFamilia(2));
  });

  it('a resposta apagada vai nula, para a API não manter a gravada', () => {
    pagina.abrir();
    pagina.digitar('ESCOLA', '');

    const pedido = pagina.salvar();

    expect(corpoDe(pedido).respostas).toHaveProperty('ESCOLA', null);
    pagina.responder(pedido, abertoComFamilia(2));
  });

  it('confirma na tela e ao leitor de tela, e o salvamento seguinte leva a versão nova', () => {
    pagina.abrir();
    pagina.digitar('ESCOLA', 'Escola Nova');
    pagina.responder(
      pagina.salvar(),
      abertoComFamilia(2, { respostas: { ESCOLA: 'Escola Nova' } }),
    );

    expect(semEspacos(alerta('Rascunho salvo'))).toContain('o formulário ainda não foi enviado');
    expect(pagina.anuncios()).toContain('Rascunho salvo.');
    expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');

    pagina.digitar('ESCOLA', 'Escola Mais Nova');
    expect(alerta('Rascunho salvo')).toBeUndefined();

    const seguinte = pagina.salvar();
    expect(seguinte.request.headers.get('If-Match')).toBe('"revisao-2"');
    pagina.responder(seguinte, abertoComFamilia(3));
  });

  it('continua no passo em que a pessoa estava depois de salvar', () => {
    pagina.abrir();
    pagina.irAoPasso('Revisão');
    pagina.responder(pagina.salvar(), abertoComFamilia(2));

    expect(pagina.tela.querySelector('[data-campo="Inscricao:VERACIDADE"]')).not.toBeNull();
  });

  it('enquanto salva, avisa, não aceita outro clique nem outra resposta', () => {
    pagina.abrir();
    const pedido = pagina.salvar();
    const botao = pagina.botao('Salvando o rascunho…');

    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(pagina.tela.querySelector('fieldset[role="none"]')?.hasAttribute('disabled')).toBe(true);
    botao?.click();
    pagina.responder(pedido, abertoComFamilia(2));

    expect(pagina.cenario.pedidos.filter((p) => p.method === 'PUT')).toHaveLength(1);
    expect(pagina.botao('Salvar rascunho')?.getAttribute('aria-disabled')).toBeNull();
  });

  it('o prazo adiado enquanto a página estava aberta aparece e é anunciado ao salvar', () => {
    pagina.abrir(
      abertoComFamilia(1, { resumo: { ...ABERTO, fimDoEnvio: '2027-02-03T21:00:00Z' } }),
    );
    pagina.responder(
      pagina.salvar(),
      abertoComFamilia(2, { resumo: { ...ABERTO, fimDoEnvio: FIM } }),
    );

    expect(semEspacos(alerta('O prazo de envio está aberto'))).toContain('04/02/2027');
    expect(pagina.anuncios()).toMatch(/04\/02\/2027.* Rascunho salvo\./);
  });

  it('enviado com o prazo aberto, mostra o formulário sem oferecer salvar', () => {
    pagina.abrir(abertoComFamilia(1, { resumo: comEnvio(ABERTO) }));

    expect(pagina.tela.querySelector('insc-formulario-do-candidato')).not.toBeNull();
    expect(pagina.botao('Salvar rascunho')).toBeUndefined();
    expect(pagina.botao('Salvar rascunho e sair')).toBeUndefined();
  });

  it('enviado em outra convocação da inscrição, diz isso, sem formulário nem envio', () => {
    const resumo = { ...ABERTO, jaEnviado: true, aceitaRascunho: false };
    pagina.abrir(abertoComFamilia(1, { resumo }));

    expect(pagina.alerta('Formulário enviado em outra convocação')).toBeDefined();
    expect(pagina.tela.querySelector('insc-formulario-do-candidato')).toBeNull();
    expect(pagina.botao('Enviar formulário')).toBeUndefined();
  });

  it('salvar e sair volta a «Minhas inscrições» só depois de salvar', () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    pagina.abrir();
    pagina.digitar('ESCOLA', 'Escola Nova');
    const pedido = pagina.salvar('Salvar rascunho e sair');
    expect(navegar).not.toHaveBeenCalled();

    pagina.responder(pedido, abertoComFamilia(2, { respostas: { ESCOLA: 'Escola Nova' } }));

    expect(navegar).toHaveBeenCalledExactlyOnceWith(['/inscricao'], {
      state: { rascunhoSalvo: true },
    });
    expect(pagina.fixture.componentInstance.confirmarSaida()).toBe(true);
  });

  it('salvar e sair fica na página quando a API recusa', () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate');
    pagina.abrir();
    const pedido = pagina.salvar('Salvar rascunho e sair');
    pagina.responder(pedido, ...recusaDaApi(422, 'A inscrição foi cancelada.'));

    expect(navegar).not.toHaveBeenCalled();
    expect(alerta('A inscrição foi cancelada.')).toBeDefined();
  });

  describe('falha sem recusa das respostas', () => {
    it('com o erro da API, mostra só o título dela e mantém o que foi digitado', () => {
      pagina.abrir();
      pagina.digitar('ESCOLA', 'Escola Nova');
      pagina.responder(pagina.salvar(), ...recusaDaApi(503, 'O sistema está ocupado.'));

      expect(semEspacos(pagina.resultado()?.querySelector('.alert__body'))).toBe(
        'O sistema está ocupado.',
      );
      expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');
      expect(alerta('Rascunho salvo')).toBeUndefined();
    });

    it('sem resposta, mostra a mensagem padrão, e a nova tentativa leva o mesmo conteúdo', () => {
      pagina.abrir();
      pagina.digitar('ESCOLA', 'Escola Nova');
      const pedido = pagina.salvar();
      pedido.error(new ProgressEvent('error'));
      pagina.fixture.detectChanges();

      expect(semEspacos(pagina.resultado()?.querySelector('.alert__body'))).toBe(SEM_RESPOSTA);
      expect(document.activeElement).toBe(pagina.resultado());

      const nova = pagina.salvar();
      expect(pagina.resultado()).toBeNull();
      expect(corpoDe(nova)).toEqual(corpoDe(pedido));
      expect(nova.request.headers.get('If-Match')).toBe('"revisao-1"');
      pagina.responder(nova, abertoComFamilia(2));
    });

    it('a resposta que a tela não sabe ler vira a mensagem padrão, sem dado da pessoa no registro', () => {
      pagina.abrir();
      pagina.digitar('ESCOLA', 'Escola Nova');
      pagina.responder(pagina.salvar(), { eTag: '"2"' });

      expect(alerta(SEM_RESPOSTA)).toBeDefined();
      expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');
      expect(pagina.errosRegistrados).toHaveBeenCalledExactlyOnceWith(
        new Error('Não foi possível ler a resposta da gravação da convocação.'),
      );
    });
  });

  it('ir para outra convocação abandona o salvamento e o resultado do anterior', () => {
    pagina.abrir();
    const pedido = pagina.salvar();

    pagina.fixture.componentRef.setInput('convocacaoId', OUTRA_CONVOCACAO.id);
    pagina.fixture.detectChanges();

    expect(pedido.cancelled).toBe(true);
    pagina.cenario.responder(formularioAberto(), OUTRA_CONVOCACAO.id);
    pagina.fixture.detectChanges();
    expect(pagina.botao('Salvar rascunho')?.getAttribute('aria-disabled')).toBeNull();
    expect(semEspacos(pagina.tela)).toContain('2ª chamada');
  });

  it('não apresenta violação de acessibilidade com o rascunho salvo', async () => {
    pagina.abrir();
    pagina.responder(pagina.salvar(), abertoComFamilia(2));

    const { violations } = await axe.run(pagina.tela, { rules: { region: { enabled: false } } });
    expect(violations).toEqual([]);
  });
});
