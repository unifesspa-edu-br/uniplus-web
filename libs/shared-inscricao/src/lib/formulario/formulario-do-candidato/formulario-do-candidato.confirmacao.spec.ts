import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  campoApresentado,
  FORMULARIO_COM_CONFIRMACAO_DO_EMAIL,
  FORMULARIO_DA_FAMILIA_COM_CONFIRMACAO,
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
    ): { resposta: HTMLInputElement; confirmacao: HTMLInputElement } => ({
      resposta: tela.querySelector('[data-campo="EMAIL"] input') as HTMLInputElement,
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

    it('a confirmação ainda não digitada abre vazia, sem o texto "undefined"', () => {
      const tela = cenario.montar(FORMULARIO_COM_CONFIRMACAO_DO_EMAIL);

      expect(entradas(tela).confirmacao.value).toBe('');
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
      const { resposta, confirmacao } = entradas(tela);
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
      const { resposta, confirmacao } = entradas(tela);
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
      cenario.digitar(entradas(tela).confirmacao, EMAIL);

      expect(cenario.fixture.componentInstance.conferencia.concluirTodas()).toBe(0);
    });

    it('a confirmação que confere deixa enviar, e vale depois de trocar de seção', () => {
      const tela = cenario.montar(FORMULARIO_COM_CONFIRMACAO_DO_EMAIL);
      const { resposta, confirmacao } = entradas(tela);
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
        const { resposta, confirmacao } = entradas(tela);
        cenario.digitar(resposta, 'Fernanda@lhp.com.br');
        cenario.digitar(confirmacao, 'fernanda@lhp.com.br');

        expect(cenario.fixture.componentInstance.conferencia.concluirTodas()).toBe(pendencias);
        expect(resposta.value).toBe('Fernanda@lhp.com.br');
      },
    );

    it.each([
      { rotulo: 'Seu endereço de e-mail', esperado: 'Confirme seu endereço de e-mail' },
      { rotulo: 'CPF do responsável', esperado: 'Confirme CPF do responsável' },
    ])('o rótulo da confirmação de «$rotulo» é «$esperado»', ({ rotulo, esperado }) => {
      const campo = campoApresentado('EMAIL', rotulo, 'TEXTO', { pedirConfirmacao: true });
      const tela = cenario.montar({
        ...FORMULARIO_COM_CONFIRMACAO_DO_EMAIL,
        coleta: { itens: [campo], grupos: [] },
      });
      const { confirmacao } = entradas(tela);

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
