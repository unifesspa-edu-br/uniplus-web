import { signal } from '@angular/core';
import { beforeEach, describe, expect, it } from 'vitest';

import { AcompanhamentoDaLista } from './acompanhamento-da-lista';
import type { DocumentoAvaliado, DocumentoEmDia } from './documentos-avaliados';
import { documento, e, ou } from './documentos-avaliados.testing';
import { arquivoVerificado } from './documentos-da-inscricao.testing';
import { COMPOSICAO_FAMILIAR, daPessoa, TRES_PESSOAS } from './documentos-por-pessoa.testing';
import type { SituacaoDoArquivo } from './envio-de-documentos';
import type { OcorrenciaSimulada } from './interpretador/regras-do-formulario';
import { regrasDeDocumentos } from './regras-de-documentos';
import { anuncioDasMudancas } from './textos-das-mudancas-na-lista';

const NAO_VALE = 'O arquivo anexado antes não vale para este pedido.';
const DE_NOVO = `${NAO_VALE} É preciso anexar de novo.`;
const SE_QUISER = `${NAO_VALE} Se quiser enviá-lo, anexe de novo.`;
const MANTIDO = 'O arquivo anexado antes foi mantido.';

type Ajustes = Parameters<typeof documento>[1];

/** O comprovante da pensão de Marina, pedido por uma ou por outra exigência. */
const comprovante = (exigenciaId: string, ajustes: Ajustes = {}): DocumentoAvaliado =>
  daPessoa('Comprovante de pensão', 'o2', { exigenciaId, ...ajustes });
const com = (situacao: SituacaoDoArquivo, id = 'a1') => ({
  arquivos: [{ ...arquivoVerificado(id), situacao }],
});
const COM_ARQUIVO = com('VERIFICADO');
const FACULTATIVO = { obrigatorio: false };

describe('o acompanhamento da lista de documentos', () => {
  const documentos = signal<readonly DocumentoAvaliado[] | null>(null);
  const emDia = signal<readonly DocumentoEmDia[]>([]);
  const pessoas = signal<Readonly<Record<string, readonly OcorrenciaSimulada[]>>>({});
  let lista: AcompanhamentoDaLista;

  beforeEach(() => {
    documentos.set(null);
    emDia.set([]);
    pessoas.set(TRES_PESSOAS);
    lista = new AcompanhamentoDaLista({
      documentos,
      emDia,
      emRegras: (lidos) => regrasDeDocumentos(lidos, [COMPOSICAO_FAMILIAR], pessoas()),
    });
  });

  /** O que a tela diz depois de a avaliação trazer estes documentos. */
  const avaliar = (...lidos: DocumentoAvaliado[]): string => {
    documentos.set(lidos);
    emDia.set(lidos);
    return anuncioDasMudancas(lista.mudancas());
  };

  it('a primeira avaliação não é mudança', () => {
    expect(avaliar(comprovante('e1'))).toBe('');
    expect(lista.ultimaMudanca()).toBeNull();
  });

  it('a dispensa pelo conjunto, sozinha, não é mudança', () => {
    avaliar(comprovante('e1'));

    expect(avaliar(comprovante('e1', { dispensadoPeloGrupo: true }))).toBe('');
    expect(lista.ultimaMudanca()).toBeNull();
  });

  describe('o arquivo já anexado', () => {
    it('não vale para a outra exigência do mesmo documento, e o aviso guarda o campo dela', () => {
      avaliar(comprovante('e1', COM_ARQUIVO));

      expect(avaliar(comprovante('e2', FACULTATIVO))).toBe(
        `Passou a ser facultativo: Comprovante de pensão — Marina Exemplo. ${SE_QUISER}`,
      );
      expect(lista.mudancas()[0].campo).toBe('documentos.e2.o2');
    });

    it('é pedido de novo também quando a obrigatoriedade não muda', () => {
      avaliar(comprovante('e1', COM_ARQUIVO));

      expect(avaliar(comprovante('e2'))).toBe(
        `Continua pedido: Comprovante de pensão — Marina Exemplo (obrigatório). ${DE_NOVO}`,
      );
    });

    it('é lembrado depois de uma resposta em que o documento não é pedido', () => {
      avaliar(comprovante('e1', COM_ARQUIVO));
      avaliar();

      expect(avaliar(comprovante('e2'))).toBe(
        `Passou a ser pedido: Comprovante de pensão — Marina Exemplo (obrigatório). ${DE_NOVO}`,
      );
    });

    it('na volta à resposta anterior, foi mantido e não se pede outro', () => {
      avaliar(comprovante('e1', com('EM_VERIFICACAO')));
      expect(avaliar(comprovante('e2', FACULTATIVO))).toContain(SE_QUISER);

      expect(avaliar(comprovante('e1', COM_ARQUIVO))).toBe(
        `Passou a ser obrigatório: Comprovante de pensão — Marina Exemplo. ${MANTIDO}`,
      );
      expect(lista.mudancas()[0].campo).toBeNull();
    });

    it('com arquivo nas duas exigências, a que volta a ser pedida mantém o dela', () => {
      avaliar(comprovante('e1', COM_ARQUIVO));
      avaliar(comprovante('e2', com('VERIFICADO', 'a2')));

      const naVolta = avaliar(comprovante('e1', com('EM_VERIFICACAO')));

      expect(naVolta).toContain(MANTIDO);
      expect(naVolta).not.toContain(NAO_VALE);
    });

    it.each<SituacaoDoArquivo>(['RECUSADO', 'RETIRADO', 'PENDENTE'])(
      'na situação %s não conta como anexado',
      (situacao) => {
        avaliar(comprovante('e1', com(situacao)));

        expect(avaliar(comprovante('e2', FACULTATIVO))).toBe(
          'Passou a ser facultativo: Comprovante de pensão — Marina Exemplo.',
        );
      },
    );

    it('retirado antes da mudança, deixa de ser lembrado', () => {
      avaliar(comprovante('e1', COM_ARQUIVO));
      emDia.set([comprovante('e1', com('RETIRADO'))]);
      lista.mudancas();

      expect(avaliar(comprovante('e2', FACULTATIVO))).not.toContain('arquivo');
    });

    it('de outra pessoa não conta', () => {
      avaliar(comprovante('e1', { ...COM_ARQUIVO, ocorrenciaId: 'o3' }));

      expect(avaliar(comprovante('e2'))).not.toContain('arquivo');
    });
  });

  describe('a nota do arquivo depois da mudança', () => {
    const PEDIDO = 'Passou a ser facultativo: Comprovante de pensão — Marina Exemplo.';
    const VOLTOU = 'Passou a ser obrigatório: Comprovante de pensão — Marina Exemplo.';
    const anexando = (situacao: SituacaoDoArquivo) =>
      avaliar(comprovante('e2', { ...FACULTATIVO, ...com(situacao, 'a2') }));
    const pedirDeNovo = () => {
      avaliar(comprovante('e1', COM_ARQUIVO));
      avaliar(comprovante('e2', FACULTATIVO));
    };
    const manter = () => {
      pedirDeNovo();
      avaliar(comprovante('e1', COM_ARQUIVO));
    };
    const naOriginal = (situacao: SituacaoDoArquivo) => avaliar(comprovante('e1', com(situacao)));

    it('deixa de pedir o envio quando o arquivo é anexado, sem repetir a mudança', () => {
      pedirDeNovo();
      const ultima = lista.ultimaMudanca();

      expect(anexando('PENDENTE')).toContain(SE_QUISER);
      expect(anexando('EM_VERIFICACAO')).toBe(PEDIDO);
      expect(lista.mudancas()[0].campo).toBeNull();
      expect(lista.ultimaMudanca()).toBe(ultima);
    });

    it('mantém a linha do documento pedido por outra exigência', () => {
      avaliar(comprovante('e1', COM_ARQUIVO));
      expect(avaliar(comprovante('e2'))).toContain(DE_NOVO);

      expect(avaliar(comprovante('e2', com('EM_VERIFICACAO', 'a2')))).toBe(
        'Continua pedido: Comprovante de pensão — Marina Exemplo (obrigatório).',
      );
    });

    it.each<SituacaoDoArquivo>(['RETIRADO', 'RECUSADO'])(
      'deixa de dizer mantido no arquivo %s, e não volta com outro anexado',
      (situacao) => {
        manter();

        expect(naOriginal(situacao)).toBe(VOLTOU);
        expect(avaliar(comprovante('e1', com('VERIFICADO', 'a3')))).toBe(VOLTOU);
      },
    );

    it('continua dizendo mantido quando a verificação termina', () => {
      pedirDeNovo();
      expect(naOriginal('EM_VERIFICACAO')).toContain(MANTIDO);

      expect(naOriginal('VERIFICADO')).toContain(MANTIDO);
    });
  });

  describe('o documento que usa o arquivo de outro', () => {
    const identidade = daPessoa('Identidade', 'o2', { exigenciaId: 'id', ...COM_ARQUIVO });
    const pelaIdentidade = { exigenciaDeEnvioId: 'id' };

    it('entra com o arquivo mantido quando o outro já o tem', () => {
      avaliar(identidade);

      expect(avaliar(identidade, comprovante('e1', pelaIdentidade))).toBe(
        `Passou a ser pedido: Comprovante de pensão — Marina Exemplo (obrigatório). ${MANTIDO}`,
      );
    });

    it('entra com o arquivo mantido quando a avaliação já o dá por atendido', () => {
      avaliar();

      const atendido = comprovante('e1', { ...pelaIdentidade, situacao: 'SATISFEITA' });

      expect(avaliar(atendido)).toContain(MANTIDO);
    });
  });

  describe('na escolha entre documentos', () => {
    const alternativa = (nome: string, ajustes: Ajustes = {}) =>
      documento(nome, { grupos: [ou('g1')], ...ajustes });
    const RG_SOLTO = documento('RG', { exigenciaId: 'rg-solto', ...COM_ARQUIVO });

    it('só pede de novo quando nenhuma alternativa tem arquivo', () => {
      avaliar(RG_SOLTO);
      expect(avaliar(alternativa('RG'), alternativa('CNH'))).toBe(
        'Passou a ser obrigatório enviar um destes documentos, à sua escolha: RG ou CNH. ' +
          `${DE_NOVO} Deixou de ser pedido: RG.`,
      );
      expect(lista.mudancas()[0].campo).toBe('documentos.exigencia-RG');

      avaliar(RG_SOLTO);
      const comCnh = avaliar(alternativa('RG'), alternativa('CNH', com('VERIFICADO', 'a2')));
      expect(comCnh).toContain(MANTIDO);
      expect(comCnh).not.toContain(NAO_VALE);
    });

    describe('que pede dois', () => {
      const deDois = (nome: string, ajustes: Ajustes = {}) =>
        alternativa(nome, { grupos: [ou('g1', 2)], ...ajustes });
      const CNH_ANEXADA = deDois('CNH', { exigenciaId: 'cnh', ...COM_ARQUIVO });

      it('pede o que falta quando só um arquivo continua valendo', () => {
        avaliar(RG_SOLTO, CNH_ANEXADA);

        const dito = avaliar(deDois('RG'), CNH_ANEXADA, deDois('Passaporte'));

        expect(dito).toContain(DE_NOVO);
        expect(lista.mudancas()[0].campo).toBe('documentos.exigencia-RG');
      });

      const tresOpcoes = (...anexados: readonly string[]) =>
        avaliar(
          ...['RG', 'CNH', 'Passaporte'].map((nome) =>
            deDois(nome, anexados.includes(nome) ? COM_ARQUIVO : {}),
          ),
        );

      it('continua pedindo o que não foi anexado quando outra alternativa recebe arquivo', () => {
        avaliar(RG_SOLTO);
        tresOpcoes();

        expect(tresOpcoes('Passaporte')).toContain(DE_NOVO);
        expect(lista.mudancas()[0].campo).toBe('documentos.exigencia-RG');
      });

      it.each([
        ['o próprio documento', ['RG']],
        ['os arquivos já cumprem a escolha', ['CNH', 'Passaporte']],
      ])('deixa de pedir quando %s', (_caso, anexados) => {
        avaliar(RG_SOLTO);
        tresOpcoes();

        expect(tresOpcoes(...anexados)).not.toContain(NAO_VALE);
      });

      it('não pede outro quando os dois arquivos já cumprem a escolha', () => {
        avaliar(RG_SOLTO, CNH_ANEXADA);
        const passaporte = deDois('Passaporte', COM_ARQUIVO);

        const dito = avaliar(deDois('RG'), CNH_ANEXADA, passaporte);

        expect(dito).toContain(MANTIDO);
        expect(dito).not.toContain(NAO_VALE);
      });
    });

    it('pede o que falta no conjunto que só tem arquivo em um dos documentos', () => {
      const noConjunto = (nome: string, ajustes: Ajustes = {}) =>
        documento(nome, { grupos: [ou('g1'), e('a-e-b')], ...ajustes });
      const semB = [noConjunto('A', COM_ARQUIVO), alternativa('C')];
      const bSolto = documento('B', { exigenciaId: 'b-solto', ...COM_ARQUIVO });
      avaliar(bSolto, ...semB);

      expect(avaliar(...semB, noConjunto('B'))).toContain(DE_NOVO);
    });

    it('deixa de pedir o envio quando outra alternativa recebe arquivo', () => {
      avaliar(RG_SOLTO);
      avaliar(alternativa('RG'), alternativa('CNH'));

      const anexado = avaliar(alternativa('RG'), alternativa('CNH', COM_ARQUIVO));

      expect(anexado).not.toContain(NAO_VALE);
    });
  });

  describe('o que não é mudança', () => {
    it('enviar, retirar ou verificar um arquivo mantém a última mudança', () => {
      avaliar();
      const dito = avaliar(comprovante('e2'));
      const ultima = lista.ultimaMudanca();

      for (const situacao of ['EM_VERIFICACAO', 'VERIFICADO', 'RETIRADO'] as const) {
        expect(avaliar(comprovante('e2', com(situacao)))).toBe(dito);
        expect(lista.ultimaMudanca()).toBe(ultima);
      }
    });

    it('a troca de nome não é mudança, e a última usa o nome de agora', () => {
      avaliar();
      avaliar(comprovante('e1'));
      const ultima = lista.ultimaMudanca();
      const [voce, marina, caio] = TRES_PESSOAS['FAMILIA'];
      const respostas = { ...marina.respostas, NOME_MEMBRO_FAMILIA: 'Marina Exemplo Dias' };

      pessoas.set({ FAMILIA: [voce, { ...marina, respostas }, caio] });

      expect(lista.mudancas()[0].texto).toBe('Comprovante de pensão — Marina Exemplo Dias');
      expect(lista.ultimaMudanca()).toBe(ultima);
    });

    it('a pessoa tirada do formulário leva o que era dela na última mudança', () => {
      avaliar();
      avaliar(comprovante('e1'), documento('Laudo médico'));
      const ultima = lista.ultimaMudanca();
      const [voce, , caio] = TRES_PESSOAS['FAMILIA'];

      pessoas.set({ FAMILIA: [voce, caio] });

      expect(lista.mudancas().map((m) => m.texto)).toEqual(['Laudo médico']);
      avaliar(documento('Laudo médico'));
      expect(lista.ultimaMudanca()).toBe(ultima);
    });
  });
});
