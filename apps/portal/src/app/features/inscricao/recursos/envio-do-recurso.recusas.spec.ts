import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { esperarUmTurno, mockCausaGeral, mockValidationError } from '@uniplus/shared-testing';

import {
  CLASSIFICACAO,
  CenarioDoRecurso,
  JUSTIFICATIVA,
  NOTA,
  PRAZO_TERMINADO,
  naLista,
  naListaComRecurso,
  preenchimento,
  recursoGravado,
} from './recurso.testing';

const PREFIXO = 'uniplus.selecao.recurso';
const TEXTO = 'Peço a revisão da nota de redação usada no cálculo.';
const NAO_ENVIADO =
  'O texto que está nesta página não foi enviado. Se precisar dele, copie-o antes de sair.';

describe('EnvioDoRecurso: recusas', () => {
  let cenario: CenarioDoRecurso;

  beforeEach(() => {
    cenario = CenarioDoRecurso.preparar();
  });

  afterEach(() => cenario.api.verify());

  async function enviarERecusar(status: number, codigo: string, extras = {}): Promise<void> {
    void cenario.envio.enviar(preenchimento(TEXTO));
    await cenario.recusarEnvio(status, `${PREFIXO}.${codigo}`, extras);
  }

  describe('outra versão gravada', () => {
    it.each([
      [412, 'precondicao_falhou'],
      [428, 'precondicao_requerida'],
      [409, 'conflito_de_concorrencia'],
    ])('%i %s: confere sozinho e avisa que outra aba enviou', async (status, codigo) => {
      cenario.abrirParaAlterar(1);
      await enviarERecusar(status, codigo);
      expect(cenario.envio.motivoDaIndisponibilidade()).toBe(
        'Estamos conferindo a última versão enviada.',
      );

      await cenario.responderConferencia(naListaComRecurso(2), recursoGravado(2));

      const texto =
        'Outra aba enviou a versão 2. Seu texto continua aqui e ainda não foi enviado; se enviar, ele substitui a versão 2.';
      const titulo = 'O recurso não foi enviado';
      expect(cenario.envio.aviso()).toEqual({ tipo: 'versaoGravada', titulo, texto, versao: 2 });
      expect(cenario.envio.anuncio.aviso().texto).toBe(texto);
      expect(cenario.envio.motivoDaIndisponibilidade()).toBeNull();
      expect(cenario.leitura.eTag()).toBe('"2"');
    });

    it('conflito sem nada gravado diz que não foi enviado e deixa enviar de novo', async () => {
      cenario.abrirParaApresentar();
      await enviarERecusar(409, 'conflito_de_concorrencia');

      cenario.responderLista(naLista());
      await esperarUmTurno();

      expect(cenario.envio.recusaGeral()).toEqual({
        titulo: 'O recurso não foi enviado',
        texto: 'Seu texto continua aqui. Envie de novo.',
      });
      expect(cenario.envio.motivoDaIndisponibilidade()).toBeNull();
    });

    it('o recurso já apresentado passa a ser alterado, com as decisões que ele contesta', async () => {
      cenario.abrirParaApresentar(naLista({ decisoesContestaveis: [CLASSIFICACAO, NOTA] }));
      await enviarERecusar(409, 'ja_apresentado');
      await cenario.responderConferencia(
        naListaComRecurso(1, { decisoesContestaveis: [CLASSIFICACAO, NOTA] }),
        recursoGravado(1, { decisoes: [NOTA.decisao] }),
      );

      void cenario.envio.enviar(preenchimento(TEXTO));
      const pedido = cenario.pedidoDeEnvio();

      expect(pedido.request.method).toBe('PUT');
      expect(pedido.request.headers.get('If-Match')).toBe('"1"');
      expect(pedido.request.body.decisoes).toEqual([NOTA.decisao, CLASSIFICACAO.decisao]);
      expect(cenario.envio.aviso()).toBeNull();
    });

    it('com a versão que a tela já conhecia, não diz que outra aba enviou', async () => {
      cenario.abrirParaAlterar(1);
      await enviarERecusar(428, 'precondicao_requerida');
      await cenario.responderConferencia(naListaComRecurso(1), recursoGravado(1));

      expect(cenario.envio.aviso()?.texto).toMatch(
        /^A última versão enviada continua sendo a versão 1\./,
      );
    });

    it('depois de um envio sem resposta, diz que a versão pode ser dele', async () => {
      cenario.abrirParaApresentar();
      void cenario.envio.enviar(preenchimento('Primeiro texto.'));
      cenario.pedidoDeEnvio().error(new ProgressEvent('error'));
      await esperarUmTurno();
      await enviarERecusar(409, 'ja_apresentado');
      await cenario.responderConferencia(naListaComRecurso(1), recursoGravado(1));

      const aviso = cenario.envio.aviso();
      expect(aviso?.titulo).toBe('Não conseguimos confirmar o envio');
      expect(aviso?.texto).toContain('pode ser do seu envio anterior');
      expect(aviso?.texto).toContain('Confira o comprovante dela antes de enviar de novo.');
      expect(aviso?.texto).not.toContain('ainda não foi enviado');
    });

    it('sem conseguir conferir, bloqueia o envio até a nova tentativa dar certo', async () => {
      cenario.abrirParaAlterar(1);
      await enviarERecusar(412, 'precondicao_falhou');
      cenario.pedidoDaLista().error(new ProgressEvent('error'));
      await esperarUmTurno();

      expect(cenario.envio.aviso()?.tipo).toBe('semConferencia');
      expect(cenario.envio.motivoDaIndisponibilidade()).toContain('Não conseguimos conferir');
      void cenario.envio.enviar(preenchimento(TEXTO));
      cenario.api.expectNone(({ method }) => method !== 'GET');

      void cenario.envio.tentarConferirDeNovo();
      await cenario.responderConferencia(naListaComRecurso(2), recursoGravado(2));
      expect(cenario.envio.aviso()?.tipo).toBe('versaoGravada');
      expect(cenario.envio.motivoDaIndisponibilidade()).toBeNull();
    });

    it('com o prazo terminado na conferência, encerra e diz a versão que vale', async () => {
      cenario.abrirParaAlterar(1);
      await enviarERecusar(412, 'precondicao_falhou');
      await cenario.responderConferencia(
        naListaComRecurso(2, PRAZO_TERMINADO),
        recursoGravado(2, { podeAlterar: false }),
      );

      expect(cenario.envio.aceitaEnvio()).toBe(false);
      expect(cenario.envio.aviso()).toEqual({
        tipo: 'encerrado',
        titulo: 'O recurso não foi enviado',
        texto: `O prazo do recurso terminou. Vale a versão 2, enviada em 27/01/2027, 11:05, horário de Belém. ${NAO_ENVIADO}`,
        outrasRecusas: [],
      });
    });
  });

  describe('fim do prazo durante o preenchimento', () => {
    it('sem recurso gravado, diz que nenhum foi enviado e tira o envio, sem perder a partida', async () => {
      cenario.abrirParaApresentar();
      const partida = cenario.leitura.partida();
      await enviarERecusar(422, 'fora_do_prazo');

      expect(cenario.envio.aviso()?.texto).toBe(
        `O prazo do recurso terminou. Nenhum recurso foi enviado. ${NAO_ENVIADO}`,
      );
      expect(cenario.envio.aceitaEnvio()).toBe(false);
      expect(cenario.leitura.partida()).toBe(partida);
    });

    it('mostra as outras recusas junto do aviso, sem levar o foco aos campos', async () => {
      cenario.abrirParaAlterar(1);
      await enviarERecusar(422, 'fora_do_prazo', {
        errors: [
          mockCausaGeral({ code: `${PREFIXO}.fora_do_prazo`, message: 'Fora do prazo.' }),
          mockValidationError({ field: JUSTIFICATIVA, message: 'Escreva por que você discorda.' }),
        ],
      });

      expect(cenario.envio.aviso()).toMatchObject({
        tipo: 'encerrado',
        outrasRecusas: ['Justificativa: Escreva por que você discorda.'],
      });
      expect(cenario.envio.errosDoServidor()).toEqual([]);
    });
  });

  describe('fim do prazo depois de um envio sem resposta', () => {
    async function apresentarSemRespostaEReenviarForaDoPrazo(): Promise<void> {
      cenario.abrirParaApresentar();
      void cenario.envio.enviar(preenchimento('Primeiro texto.'));
      cenario.pedidoDeEnvio().error(new ProgressEvent('error'));
      await esperarUmTurno();
      await enviarERecusar(422, 'fora_do_prazo');
    }

    it('confere o servidor antes de afirmar o que vale', async () => {
      await apresentarSemRespostaEReenviarForaDoPrazo();
      await cenario.responderConferencia(
        naListaComRecurso(1, PRAZO_TERMINADO),
        recursoGravado(1, { podeAlterar: false }),
      );

      const aviso = cenario.envio.aviso();
      expect(aviso?.titulo).toBe('Não conseguimos confirmar o envio');
      expect(aviso?.texto).toContain('Vale a versão 1,');
      expect(aviso?.texto).toContain('confira no comprovante');
      expect(aviso?.texto).not.toContain('Nenhum recurso foi enviado');
    });

    it('sem conseguir conferir, não afirma que nada foi enviado', async () => {
      await apresentarSemRespostaEReenviarForaDoPrazo();
      cenario.pedidoDaLista().error(new ProgressEvent('error'));
      await esperarUmTurno();

      const aviso = cenario.envio.aviso();
      expect(aviso?.titulo).toBe('Não conseguimos confirmar o envio');
      expect(aviso?.texto).toContain('não conseguimos conferir se ele foi recebido');
      expect(cenario.envio.aceitaEnvio()).toBe(false);
    });

    it('sem nada no servidor, diz que nada consta até agora e onde conferir', async () => {
      await apresentarSemRespostaEReenviarForaDoPrazo();
      cenario.responderLista(naLista(PRAZO_TERMINADO));
      await esperarUmTurno();

      const aviso = cenario.envio.aviso();
      expect(aviso?.titulo).toBe('Não conseguimos confirmar o envio');
      expect(aviso?.texto).toContain('Nenhum recurso consta como recebido até agora');
      expect(aviso?.texto).not.toContain('não foi enviado');
    });
  });

  describe('recusa depois de um envio sem resposta', () => {
    it.each([
      [401, 'sessao_encerrada'],
      [409, 'inscricao_cancelada'],
    ])('%i: não diz que o recurso não foi enviado', async (status, codigo) => {
      cenario.abrirParaApresentar();
      void cenario.envio.enviar(preenchimento('Primeiro texto.'));
      cenario.pedidoDeEnvio().error(new ProgressEvent('error'));
      await esperarUmTurno();

      await enviarERecusar(status, codigo);

      const recusa = cenario.envio.recusaGeral();
      expect(recusa?.titulo).toBe('Não conseguimos confirmar o envio');
      expect(recusa?.texto).toContain('Um envio anterior ficou sem resposta');
      expect(cenario.envio.anuncio.aviso().texto).not.toContain('não foi enviado');
    });
  });

  describe('o envio sem resposta continua em aberto', () => {
    async function perderAResposta(): Promise<void> {
      void cenario.envio.enviar(preenchimento('Primeiro texto.'));
      cenario.pedidoDeEnvio().error(new ProgressEvent('error'));
      await esperarUmTurno();
    }

    it('a recusa só de campo também diz onde conferir', async () => {
      cenario.abrirParaApresentar();
      await perderAResposta();
      await enviarERecusar(422, 'resposta_invalida', {
        errors: [mockValidationError({ field: JUSTIFICATIVA, message: 'Explique melhor.' })],
      });

      const recusa = cenario.envio.recusaGeral();
      expect(recusa?.titulo).toBe('Não conseguimos confirmar o envio');
      expect(recusa?.texto).toContain('confira nos recursos da inscrição');
      expect(cenario.envio.errosDoServidor()).toHaveLength(1);
    });

    it('com a conferência sem versão nova, não diz que o recurso não foi enviado', async () => {
      cenario.abrirParaAlterar(1);
      await perderAResposta();
      await enviarERecusar(409, 'conflito_de_concorrencia');
      await cenario.responderConferencia(naListaComRecurso(1), recursoGravado(1));

      const aviso = cenario.envio.aviso();
      expect(aviso?.titulo).toBe('Não conseguimos confirmar o envio');
      expect(aviso?.texto).toContain('Confira o comprovante dela');
      expect(aviso?.texto).not.toContain('ainda não foi enviado');
    });

    it('com a conferência sem recurso, diz onde conferir', async () => {
      cenario.abrirParaApresentar();
      await perderAResposta();
      await enviarERecusar(409, 'conflito_de_concorrencia');
      cenario.responderLista(naLista());
      await esperarUmTurno();

      const recusa = cenario.envio.recusaGeral();
      expect(recusa?.titulo).toBe('Não conseguimos confirmar o envio');
      expect(recusa?.texto).toContain('confira nos recursos da inscrição');
    });
  });

  describe('recusas do conteúdo', () => {
    it('mostra as de campo, as das decisões e a geral, e anuncia quantas são', async () => {
      cenario.abrirParaApresentar();
      await enviarERecusar(422, 'nao_participou_do_resultado', {
        errors: [
          mockCausaGeral({ message: 'Só recorre quem participou.' }),
          mockValidationError({ field: 'decisoes[0]', message: 'Não contestável.' }),
          mockValidationError({ field: JUSTIFICATIVA, message: 'Escreva por que você discorda.' }),
        ],
      });

      const { envio } = cenario;
      expect(envio.errosDoServidor().map((e) => e.campo)).toEqual([JUSTIFICATIVA]);
      expect(envio.recusasDasDecisoes()).toEqual([
        'Classificação (Resultado Final): Não contestável.',
      ]);
      expect(envio.recusaGeral()).toEqual({
        titulo: 'O recurso não foi enviado',
        texto: 'Só recorre quem participou.',
      });
      expect(envio.anuncio.aviso().texto).toBe(
        '2 respostas foram recusadas. Corrija e tente de novo. Leia também a mensagem de recusa.',
      );
      expect(envio.aceitaEnvio()).toBe(true);
    });

    it('mudar as decisões marcadas apaga a recusa delas', async () => {
      cenario.abrirParaApresentar();
      await enviarERecusar(422, 'sem_decisao_contestada', {
        errors: [mockValidationError({ field: 'decisoes', message: 'Informe ao menos uma.' })],
      });
      expect(cenario.envio.recusasDasDecisoes()).toHaveLength(1);

      cenario.envio.esquecerRecusasDasDecisoes();

      expect(cenario.envio.recusasDasDecisoes()).toEqual([]);
    });

    it('um novo envio limpa as recusas do anterior', async () => {
      cenario.abrirParaApresentar();
      await enviarERecusar(422, 'resultado_nao_desfavoravel', { detail: 'O edital não permite.' });
      expect(cenario.envio.recusaGeral()?.texto).toBe('O edital não permite.');

      void cenario.envio.enviar(preenchimento(TEXTO));

      expect(cenario.envio.recusaGeral()).toBeNull();
      await cenario.aceitarEnvio(1);
    });
  });
});
