import type { CodigoDoFormato } from '../codigos-do-contrato';
import type { FormularioDoCandidato } from './formulario-do-candidato.model';

import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  campoApresentado,
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_COM_CONFIRMACAO_DO_EMAIL,
  FORMULARIO_DA_FAMILIA_COM_CONFIRMACAO,
  grupoDasRegras,
  itemDasRegras,
} from './formularios-de-exemplo.testing';

describe('FormularioDoCandidatoComponent', () => {
  let cenario: CenarioDoFormularioDoCandidato;

  beforeEach(() => {
    cenario = CenarioDoFormularioDoCandidato.preparar();
  });

  describe('confirmação pedida no campo', () => {
    const EMAIL = 'fernanda_laura_drumond@lhp.com.br';
    const entradas = (
      tela: HTMLElement,
      codigo: string,
    ): { resposta: HTMLInputElement; confirmacao: HTMLInputElement } => ({
      resposta: tela.querySelector(`[data-campo="${codigo}"] input`) as HTMLInputElement,
      confirmacao: tela.querySelector('input[id$="-confirmacao"]') as HTMLInputElement,
    });

    function mensagemDaConfirmacao(
      tela: HTMLElement,
      confirmacao: HTMLInputElement,
    ): string | null | undefined {
      return tela.querySelector(`#${confirmacao.getAttribute('aria-describedby')}`)?.textContent;
    }

    function preencherEmailDaFamilia(): HTMLElement {
      const tela = cenario.montar(FORMULARIO_DA_FAMILIA_COM_CONFIRMACAO, {
        exigirSecaoValida: true,
        inicial: { grupos: { FAMILIA: [{ id: 'membro-1', respostas: {} }] } },
      });
      cenario.digitar(
        tela.querySelector('[data-campo="FAMILIA.membro-1.EMAIL"] input') as HTMLInputElement,
        EMAIL,
      );
      return tela;
    }

    /** Um formulário com um campo de texto que pede confirmação, pelo código do formato. */
    const formularioComCampoDe = (formato: CodigoDoFormato): FormularioDoCandidato => ({
      ...FORMULARIO_COM_CONFIRMACAO_DO_EMAIL,
      coleta: {
        itens: [campoApresentado(formato, formato, 'TEXTO', { pedirConfirmacao: true, formato })],
        grupos: [],
      },
      regras: { paginas: [{ codigo: 'Inscricao:CONTATO', itens: [itemDasRegras(formato)] }] },
    });

    /** O grupo da família, com o CPF do responsável pedindo confirmação. */
    const formularioDaFamiliaComCpf: FormularioDoCandidato = {
      ...FORMULARIO_DA_FAMILIA_COM_CONFIRMACAO,
      coleta: {
        itens: [],
        grupos: [
          {
            ...FORMULARIO_DA_FAMILIA_COM_CONFIRMACAO.coleta.grupos[0],
            subitens: [
              campoApresentado('CPF', 'CPF do responsável', 'TEXTO', {
                pedirConfirmacao: true,
                formato: 'CPF',
              }),
            ],
          },
        ],
      },
      regras: {
        paginas: [
          {
            codigo: CODIGO_DA_SECAO_DE_DADOS,
            grupos: [grupoDasRegras('FAMILIA', [itemDasRegras('CPF')])],
          },
        ],
      },
    };

    it('a confirmação ainda não digitada abre vazia, sem o texto "undefined"', () => {
      const tela = cenario.montar(FORMULARIO_COM_CONFIRMACAO_DO_EMAIL);

      expect(entradas(tela, 'EMAIL').confirmacao.value).toBe('');
    });

    it('a confirmação de uma ocorrência nova do grupo abre vazia', () => {
      const tela = cenario.montar(FORMULARIO_DA_FAMILIA_COM_CONFIRMACAO, {
        inicial: { grupos: { FAMILIA: [{ id: 'membro-1', respostas: {} }] } },
      });

      const confirmacao = tela.querySelector(
        '[data-campo="FAMILIA.membro-1.EMAIL"] input[id$="-confirmacao"]',
      ) as HTMLInputElement;
      expect(confirmacao.value).toBe('');
    });

    it('a confirmação que não confere com a resposta bloqueia o envio e leva o foco a ela', async () => {
      const tela = cenario.montar(FORMULARIO_COM_CONFIRMACAO_DO_EMAIL, { exigirSecaoValida: true });
      const { resposta, confirmacao } = entradas(tela, 'EMAIL');
      cenario.digitar(resposta, EMAIL);
      cenario.digitar(confirmacao, 'outro_valor@lhp.com.br');
      expect(cenario.fixture.componentInstance.conferencia.concluirTodas()).toBe(1);
      cenario.clicar(cenario.botao('Avançar para'));
      cenario.fixture.detectChanges();
      await cenario.fixture.whenStable();
      expect(document.activeElement).toBe(confirmacao);
      expect(confirmacao.getAttribute('aria-invalid')).toBe('true');
      expect(mensagemDaConfirmacao(tela, confirmacao)).toContain(
        'A confirmação não confere com a resposta.',
      );
    });

    it('a confirmação em branco depois de digitar a resposta bloqueia o envio e pede para confirmar', async () => {
      const tela = cenario.montar(FORMULARIO_COM_CONFIRMACAO_DO_EMAIL, { exigirSecaoValida: true });
      const { resposta, confirmacao } = entradas(tela, 'EMAIL');
      cenario.digitar(resposta, EMAIL);

      expect(cenario.fixture.componentInstance.conferencia.concluirTodas()).toBe(1);
      expect(cenario.simulacoes.at(-1)?.paginasConcluidas ?? []).toEqual([]);
      cenario.clicar(cenario.botao('Avançar para'));
      cenario.fixture.detectChanges();
      await cenario.fixture.whenStable();

      expect(document.activeElement).toBe(confirmacao);
    });

    it('a resposta gravada sem confirmação também bloqueia o envio, como a digitada', () => {
      cenario.montar(FORMULARIO_COM_CONFIRMACAO_DO_EMAIL, { inicial: { respostas: { EMAIL } } });

      expect(cenario.fixture.componentInstance.conferencia.concluirTodas()).toBe(1);
    });

    it('a resposta gravada deixa enviar quando a confirmação confere', () => {
      const tela = cenario.montar(FORMULARIO_COM_CONFIRMACAO_DO_EMAIL, {
        inicial: { respostas: { EMAIL } },
      });
      cenario.digitar(entradas(tela, 'EMAIL').confirmacao, EMAIL);

      expect(cenario.fixture.componentInstance.conferencia.concluirTodas()).toBe(0);
    });

    it('a confirmação que confere deixa enviar, e vale depois de trocar de seção', () => {
      const tela = cenario.montar(FORMULARIO_COM_CONFIRMACAO_DO_EMAIL);
      const { resposta, confirmacao } = entradas(tela, 'EMAIL');
      cenario.digitar(resposta, EMAIL);
      cenario.digitar(confirmacao, EMAIL);
      cenario.clicar(cenario.botao('Avançar para'));

      expect(cenario.fixture.componentInstance.conferencia.concluirTodas()).toBe(0);
    });

    it.each([
      { formato: 'EMAIL', pendencias: 0 },
      { formato: 'LIVRE', pendencias: 1 },
    ] as const)(
      'com formato $formato, a confirmação que difere só em maiúsculas deixa $pendencias pendência',
      ({ formato, pendencias }) => {
        const campo = campoApresentado('EMAIL', 'E-mail', 'TEXTO', {
          pedirConfirmacao: true,
          formato,
        });
        const tela = cenario.montar({
          ...FORMULARIO_COM_CONFIRMACAO_DO_EMAIL,
          coleta: { itens: [campo], grupos: [] },
        });
        const { resposta, confirmacao } = entradas(tela, 'EMAIL');
        cenario.digitar(resposta, 'Fernanda@lhp.com.br');
        cenario.digitar(confirmacao, 'fernanda@lhp.com.br');

        expect(cenario.fixture.componentInstance.conferencia.concluirTodas()).toBe(pendencias);
        expect(resposta.value).toBe('Fernanda@lhp.com.br');
      },
    );

    const CPF = '529.982.247-25';

    it.each([
      { formato: 'CPF', resposta: CPF, confirmacao: '52998224725', pendencias: 0 },
      { formato: 'CPF', resposta: '52998224725', confirmacao: CPF, pendencias: 0 },
      { formato: 'CPF', resposta: CPF, confirmacao: CPF, pendencias: 0 },
      { formato: 'CPF', resposta: CPF, confirmacao: '529.982.248-25', pendencias: 1 },
      { formato: 'CPF', resposta: 'abc', confirmacao: 'def', pendencias: 1 },
      { formato: 'CEP', resposta: '99999-000', confirmacao: '99999000', pendencias: 0 },
      { formato: 'CEP', resposta: '99999000', confirmacao: '99999-000', pendencias: 0 },
      { formato: 'CEP', resposta: '99999-000', confirmacao: '99998-000', pendencias: 1 },
      {
        formato: 'TELEFONE',
        resposta: '(94) 99999-0000',
        confirmacao: '94999990000',
        pendencias: 0,
      },
    ] as const)(
      'com formato $formato, a confirmação de «$confirmacao» para a resposta «$resposta» deixa $pendencias pendência',
      ({ formato, resposta, confirmacao, pendencias }) => {
        const tela = cenario.montar(formularioComCampoDe(formato));
        const { resposta: campoDaResposta, confirmacao: campoDaConfirmacao } = entradas(
          tela,
          formato,
        );
        cenario.digitar(campoDaResposta, resposta);
        cenario.digitar(campoDaConfirmacao, confirmacao);

        expect(cenario.fixture.componentInstance.conferencia.concluirTodas()).toBe(pendencias);
        expect(campoDaResposta.value).toBe(resposta);
      },
    );

    it('o rascunho retomado pede a confirmação, e ela confere com ou sem pontuação', () => {
      const tela = cenario.montar(formularioComCampoDe('CPF'), {
        inicial: { respostas: { CPF: '52998224725' } },
        gravadas: { respostas: { respostas: { CPF: '52998224725' } }, enviado: false },
      });
      const { confirmacao } = entradas(tela, 'CPF');

      expect(cenario.fixture.componentInstance.conferencia.concluirTodas()).toBe(1);
      cenario.digitar(confirmacao, CPF);
      expect(cenario.fixture.componentInstance.conferencia.concluirTodas()).toBe(0);
    });

    it('enviado, o campo não pede de novo a confirmação que difere da gravada só em pontuação', () => {
      const tela = cenario.montar(formularioComCampoDe('CPF'), {
        inicial: { respostas: { CPF: CPF } },
        gravadas: { respostas: { respostas: { CPF: '52998224725' } }, enviado: true },
      });

      expect(tela.querySelector('input[id$="-confirmacao"]')).toBeNull();
      expect(cenario.fixture.componentInstance.conferencia.concluirTodas()).toBe(0);
    });

    it('no grupo da família, o CPF confere com ou sem pontuação', () => {
      const tela = cenario.montar(formularioDaFamiliaComCpf, {
        exigirSecaoValida: true,
        inicial: { grupos: { FAMILIA: [{ id: 'membro-1', respostas: {} }] } },
      });
      const { resposta, confirmacao } = entradas(tela, 'FAMILIA.membro-1.CPF');
      cenario.digitar(resposta, CPF);
      cenario.digitar(confirmacao, '52998224725');

      expect(cenario.fixture.componentInstance.conferencia.concluirTodas()).toBe(0);
    });

    it.each([
      { rotulo: 'Seu endereço de e-mail', esperado: 'Confirme seu endereço de e-mail' },
      { rotulo: 'CPF do responsável', esperado: 'Confirme CPF do responsável' },
    ])('o rótulo da confirmação de «$rotulo» é «$esperado»', ({ rotulo, esperado }) => {
      const campo = campoApresentado('EMAIL', rotulo, 'TEXTO', { pedirConfirmacao: true });
      const tela = cenario.montar({
        ...FORMULARIO_COM_CONFIRMACAO_DO_EMAIL,
        coleta: { itens: [campo], grupos: [] },
      });
      const { confirmacao } = entradas(tela, 'EMAIL');

      expect(tela.querySelector(`label[for="${confirmacao.id}"]`)?.textContent?.trim()).toBe(
        esperado,
      );
    });

    it('a confirmação do campo de uma ocorrência do grupo também bloqueia o envio', async () => {
      const tela = preencherEmailDaFamilia();
      expect(cenario.fixture.componentInstance.conferencia.concluirTodas()).toBe(1);
      cenario.clicar(cenario.botao('Concluir'));
      cenario.fixture.detectChanges();
      await cenario.fixture.whenStable();

      expect(document.activeElement).toBe(
        tela.querySelector('[data-campo="FAMILIA.membro-1.EMAIL"] input[id$="-confirmacao"]'),
      );
    });

    it('enviado, o grupo não pede de novo o que foi enviado e cobra o da pessoa nova', () => {
      const enviada = { id: 'membro-1', respostas: { EMAIL } };
      const tela = cenario.montar(FORMULARIO_DA_FAMILIA_COM_CONFIRMACAO, {
        inicial: {
          grupos: { FAMILIA: [enviada, { id: 'membro-2', respostas: { EMAIL } }] },
        },
        gravadas: { respostas: { grupos: { FAMILIA: [enviada] } }, enviado: true },
      });
      const confirmacaoDe = (id: string): Element | null =>
        tela.querySelector(`[data-campo="FAMILIA.${id}.EMAIL"] input[id$="-confirmacao"]`);

      expect(confirmacaoDe('membro-1')).toBeNull();
      expect(confirmacaoDe('membro-2')).not.toBeNull();
      expect(cenario.fixture.componentInstance.conferencia.concluirTodas()).toBe(1);
    });
  });
});
