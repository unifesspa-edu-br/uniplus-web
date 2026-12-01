import { codigoComRotulo } from './dados-candidato.fixtures';
import {
  ClassificacaoDeProtecaoCodigo,
  FormatoTextoCodigo,
} from '@uniplus/shared-data/configuracao';
import { afterEach, describe, expect, it, beforeAll } from 'vitest';
import {
  Pagina,
  montarPagina,
  sucesso,
  urlDoDado,
  compilarPaginaUmaVez,
} from './dados-candidato.testing';
import {
  comDefinicao,
  comProtecao,
  corRaca,
  emManutencao,
  tipoTexto,
} from './dados-candidato.fixtures';
import { type DadoCandidatoDto } from '@uniplus/shared-data/configuracao';
import {
  campo,
  DEFINICAO,
  agregadoDeRenda,
  recusa,
  ConducaoDaDefinicao,
} from './dados-candidato.definicao.testing';

const CITACAO = {
  field: 'citacoes.modelos.MODELO_MEDICINA',
  code: 'x',
  message: 'O campo deixaria de aceitar a lista de valores.',
};
const CAUSA_GERAL = { code: 'bloqueado', message: 'O catálogo está bloqueado.' };
const recusaComCausas = (errors: object[]) =>
  recusa(422, { code: 'uniplus.validation_failed', traceId: 't', errors });

describe('DadosCandidatoPage — recusas e concorrência da definição do dado', () => {
  beforeAll(compilarPaginaUmaVez);
  let p: Pagina;
  afterEach(() => {
    p.atenderApoios();
    p.atenderPendencias();
    p.http.verify();
  });

  const abrir = async (dado: DadoCandidatoDto): Promise<void> => {
    p = await montarPagina([dado]);
    await p.abrirEdicao(dado);
  };
  const { enviar, definir, entregar } = new ConducaoDaDefinicao(() => p);

  describe('as recusas', () => {
    it('a recusa de campo aparece junto do eixo, ligada por aria-describedby, e o foco vai a ele', async () => {
      await abrir(corRaca);
      await enviar();

      definir(corRaca).flush(
        ...recusa(422, {
          code: 'uniplus.validation_failed',
          errors: [
            {
              field: 'classificacaoProtecao',
              code: 'x',
              message: 'Classificação fora do tipo de dado.',
            },
          ],
        }),
      );
      await p.propagar();

      expect(p.texto('#cfg-dado-def-classificacaoProtecao-erro')).toContain(
        'Classificação fora do tipo de dado.',
      );
      const eixo = p.elemento(campo('classificacaoProtecao'));
      expect(eixo.getAttribute('aria-describedby')).toBe('cfg-dado-def-classificacaoProtecao-erro');
      expect(eixo.getAttribute('aria-invalid')).toBe('true');
      expect(document.activeElement).toBe(eixo);
      expect(p.erros).not.toHaveBeenCalled();
    });

    it('a recusa de um eixo que o tipo não edita aparece no alerta da definição, com o nome do eixo e o foco', async () => {
      await abrir(agregadoDeRenda);
      await enviar();

      definir(agregadoDeRenda).flush(
        ...recusa(422, {
          code: 'uniplus.validation_failed',
          errors: [{ field: 'dominio', code: 'x', message: 'Não pode mudar o tipo de dado.' }],
        }),
      );
      await p.propagar();

      const alerta = p.elemento('#cfg-dado-def-recusa');
      expect(alerta.getAttribute('role')).toBe('alert');
      expect(alerta.textContent).toContain('Tipo de dado: Não pode mudar o tipo de dado.');
      expect(document.activeElement).toBe(alerta);
    });

    it('o erro de campo que a tela não conhece vai ao alerta, mesmo quando outro erro coube num campo', async () => {
      await abrir(corRaca);
      await enviar();

      definir(corRaca).flush(
        ...recusa(422, {
          code: 'uniplus.validation_failed',
          errors: [
            {
              field: 'classificacaoProtecao',
              code: 'x',
              message: 'Classificação fora do tipo de dado.',
            },
            { field: 'campoDesconhecido', code: 'x', message: 'Algo que a tela não mostra.' },
          ],
        }),
      );
      await p.propagar();

      expect(p.texto('#cfg-dado-def-classificacaoProtecao-erro')).toContain('Classificação fora');
      expect(p.texto('#cfg-dado-def-recusa')).toContain('Algo que a tela não mostra.');
    });

    it('a citação que deixaria de valer é listada por tipo, com o foco nela, e nenhum campo leva a recusa', async () => {
      await abrir(corRaca);
      await enviar();

      definir(corRaca).flush(
        ...recusa(422, {
          code: 'uniplus.configuracao.dado_candidato.alteracao_quebra_modelo_de_formulario',
          errors: [
            {
              field: 'citacoes.modelos.MODELO_MEDICINA',
              code: 'x',
              message: 'O campo deixaria de aceitar a lista de valores.',
            },
            {
              field: 'citacoes.regrasPadrao.PERFIL',
              code: 'x',
              message: 'A condição deixaria de valer.',
            },
            {
              field: 'citacoes.agregados.escopo',
              code: 'x',
              message: 'O resumo deixaria de valer.',
            },
          ],
        }),
      );
      await p.propagar();

      const lista = p.elemento('#cfg-dado-def-citacoes');
      for (const esperado of [
        'Regras padrão de outros dados',
        'Modelos de formulário',
        'MODELO_MEDICINA',
        'O campo deixaria de aceitar a lista de valores.',
      ]) {
        expect(lista.textContent).toContain(esperado);
      }
      expect(p.existe(`${DEFINICAO} .field__error`)).toBe(false);
      expect(document.activeElement).toBe(lista);
    });

    it('a mesma causa de campo desconhecido, repetida, aparece uma vez no alerta', async () => {
      await abrir(corRaca);
      await enviar();
      const causa = {
        field: 'campoDesconhecido',
        code: 'x',
        message: 'Algo que a tela não mostra.',
      };

      definir(corRaca).flush(...recusaComCausas([causa, causa]));
      await p.propagar();

      const alerta = p.texto('#cfg-dado-def-recusa');
      expect(alerta.split('Algo que a tela não mostra.')).toHaveLength(2);
    });

    it('as citações recusadas saem no reenvio, antes da nova resposta', async () => {
      await abrir(corRaca);
      await enviar();
      definir(corRaca).flush(...recusaComCausas([CITACAO]));
      await p.propagar();

      await enviar();

      expect(p.existe('#cfg-dado-def-citacoes')).toBe(false);
      definir(corRaca).flush(...sucesso());
      await p.recarregarODado(corRaca);
    });

    it('editar a definição tira a causa geral da recusa anterior', async () => {
      await abrir(corRaca);
      await enviar();
      definir(corRaca).flush(...recusaComCausas([CAUSA_GERAL]));
      await p.propagar();
      expect(p.texto()).toContain('Não foi possível salvar');

      p.digitar(campo('finalidadeTratamento'), 'Classificar a reserva de vagas.');
      await p.propagar();

      expect(p.texto()).not.toContain('Não foi possível salvar');
    });

    it('a falha do servidor (5xx) avisa por toast e a 403 não', async () => {
      await abrir(corRaca);
      await enviar();
      definir(corRaca).flush(...recusa(500, { code: 'uniplus.internal.unexpected' }));
      await p.propagar();
      expect(p.erros).toHaveBeenCalledTimes(1);

      await enviar();
      definir(corRaca).flush(...recusa(403, { code: 'uniplus.auth.forbidden' }));
      await p.propagar();
      expect(p.erros).toHaveBeenCalledTimes(1);
    });

    it('a falha do servidor (5xx) com causa de campo não marca o eixo e mantém o texto genérico', async () => {
      await abrir(corRaca);
      await enviar();
      const causa = { field: 'classificacaoProtecao', code: 'x', message: 'Causa do 503.' };
      definir(corRaca).flush(
        ...recusa(503, { code: 'uniplus.indisponivel', traceId: 't-503', errors: [causa] }),
      );
      await p.propagar();

      expect(p.existe('#cfg-dado-def-classificacaoProtecao-erro')).toBe(false);
      expect(p.texto()).not.toContain('Causa do 503.');
      expect(p.texto()).toContain('Problema');
    });

    it('a recusa do servidor num controle não some quando outro campo muda', async () => {
      const texto = comProtecao(
        comDefinicao(corRaca, {
          dominio: tipoTexto,
          formato: codigoComRotulo(FormatoTextoCodigo.EMAIL, 'E-mail'),
          valores: { ...corRaca.definicao.valores, fonte: null },
        }),
        { classificacao: codigoComRotulo(ClassificacaoDeProtecaoCodigo.PESSOAL, 'Pessoal') },
      );
      await abrir(texto);
      await enviar();
      definir(texto).flush(
        ...recusa(422, {
          code: 'uniplus.validation_failed',
          errors: [{ field: 'formato', code: 'x', message: 'Formato não aceito.' }],
        }),
      );
      await p.propagar();

      p.digitar(campo('classificacaoProtecao'), 'SENSIVEL');
      await p.propagar();

      expect(p.texto('#cfg-dado-def-formato-erro')).toContain('Formato não aceito.');
    });

    it('depois da recusa num eixo, corrigir outro e salvar de novo envia: quem reconfere é a API', async () => {
      const texto = comProtecao(
        comDefinicao(corRaca, {
          dominio: tipoTexto,
          formato: codigoComRotulo(FormatoTextoCodigo.EMAIL, 'E-mail'),
          valores: { ...corRaca.definicao.valores, fonte: null },
        }),
        { classificacao: codigoComRotulo(ClassificacaoDeProtecaoCodigo.PESSOAL, 'Pessoal') },
      );
      await abrir(texto);
      await enviar();
      definir(texto).flush(
        ...recusa(422, {
          code: 'uniplus.validation_failed',
          errors: [{ field: 'formato', code: 'x', message: 'Formato não aceito.' }],
        }),
      );
      await p.propagar();
      p.digitar(campo('classificacaoProtecao'), 'SENSIVEL');

      await enviar();

      await entregar(texto);
    });
  });

  describe('concorrência e chaves', () => {
    it('a perda para outra escrita recarrega o dado, orienta a refazer e leva o foco ao botão', async () => {
      await abrir(corRaca);
      await enviar();

      definir(corRaca).flush(...recusa(409, { code: 'uniplus.concorrencia.conflito' }));
      await p.recarregarODado(corRaca, false);

      expect(p.texto()).toContain('Outra pessoa alterou');
      expect(document.activeElement?.id).toBe('cfg-dado-def-salvar');
    });

    it('a definição editada e recopiada do servidor mantém o aviso de que outra pessoa alterou', async () => {
      await abrir(corRaca);
      p.digitar(campo('finalidadeTratamento'), 'Classificar a reserva de vagas.');
      await enviar();

      definir(corRaca).flush(...recusa(409, { code: 'uniplus.concorrencia.conflito' }));
      await p.recarregarODado(corRaca, false);

      expect(p.texto()).toContain('Outra pessoa alterou');
    });

    it('a perda para outra escrita com causas mostra as causas antes da orientação', async () => {
      await abrir(corRaca);
      await enviar();
      const causa = { code: 'versao', message: 'A versão enviada é antiga.' };

      definir(corRaca).flush(
        ...recusa(409, { code: 'uniplus.concorrencia.conflito', traceId: 't', errors: [causa] }),
      );
      await p.recarregarODado(corRaca, false);

      expect(p.texto()).toContain('A versão enviada é antiga. Outra pessoa alterou');
    });

    it('o mesmo corpo noutro dado, depois de um 5xx, vai com outra chave de idempotência', async () => {
      const outro = { ...corRaca, id: 'outro-dado', codigo: 'OUTRO', nome: 'Outro' };
      p = await montarPagina([corRaca, outro]);
      await p.abrirEdicao(corRaca);
      await enviar();
      const primeira = definir(corRaca);
      const chave = primeira.request.headers.get('Idempotency-Key');
      primeira.flush(...recusa(503, { code: 'uniplus.internal.unexpected' }));
      await p.propagar();

      p.edicao.abrirEdicao(outro.id);
      await p.propagar();
      p.http.expectOne(urlDoDado(outro)).flush(emManutencao(structuredClone(outro)));
      p.atenderApoios();
      await p.propagar();
      await enviar();

      const segundo = definir(outro);
      expect(segundo.request.headers.get('Idempotency-Key')).not.toBe(chave);
      segundo.flush(...sucesso());
      await p.recarregarODado(outro);
    });
  });
});
