import { ResultadoDoDocumentoCodigo, SituacaoDaEntregaCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { EstadoDoReexame } from './estado-do-reexame';
import {
  DOCUMENTO_AGUARDANDO_VERIFICACAO,
  DOCUMENTO_CONCLUIDO,
  reenviado,
  reexameAberto,
} from './reexame.testing';

const DOCUMENTO = 'Comprovante de renda';
const TEXTO = 'Continua ilegível.';

function decidirNaoAceito(estado: EstadoDoReexame, texto: string, itemId = 'i1'): void {
  estado.decisoes.campos.controls[itemId].patchValue({
    resultado: ResultadoDoDocumentoCodigo.NAO_ACEITO,
    motivoId: 'ilegivel',
    texto,
    itensDoEdital: ['9.14'],
  });
}

describe('estado do reexame', () => {
  it('separa pendentes de quem está em leitura e cobra a decisão só dos pendentes', () => {
    const estado = new EstadoDoReexame();
    estado.sincronizar(
      reexameAberto({
        itens: [
          reenviado(),
          reenviado({
            itemId: 'i2',
            exigencia: { id: 'x2', nome: 'Declaração' },
            situacaoDoReexame: DOCUMENTO_AGUARDANDO_VERIFICACAO,
          }),
          reenviado({
            itemId: 'i3',
            exigencia: { id: 'x3', nome: 'Histórico' },
            situacaoDoReexame: DOCUMENTO_CONCLUIDO,
          }),
        ],
      }),
    );

    expect(estado.pendentes().map(({ itemId }) => itemId)).toEqual(['i1']);
    expect(estado.emLeitura().map(({ itemId }) => itemId)).toEqual(['i2', 'i3']);
    expect(estado.decisoes.documentos()).toHaveLength(1);
  });

  it('não tem nada digitado até a pessoa escolher ou escrever', () => {
    const estado = new EstadoDoReexame();
    estado.sincronizar(reexameAberto());
    expect(estado.temDigitadoPorEnviar()).toBe(false);
    expect(estado.escritos()).toEqual([]);

    estado.decisoes.campos.controls['i1'].patchValue({
      resultado: ResultadoDoDocumentoCodigo.ACEITO,
    });
    expect(estado.temDigitadoPorEnviar()).toBe(true);
    expect(estado.escritos()).toEqual([]);
  });

  it('produz o texto e os itens digitados para copiar e esvazia o que foi registrado', () => {
    const estado = new EstadoDoReexame();
    estado.sincronizar(reexameAberto());
    decidirNaoAceito(estado, TEXTO);

    expect(estado.escritos()).toEqual([
      { titulo: `Texto da decisão: ${DOCUMENTO}`, linhas: [TEXTO] },
      { titulo: `Itens do edital: ${DOCUMENTO}`, linhas: ['9.14'] },
    ]);

    estado.esvaziar(['i1']);
    expect(estado.escritos()).toEqual([]);
    expect(estado.temDigitadoPorEnviar()).toBe(false);
  });

  it('guarda o digitado quando o documento sai da tela e o devolve se ele voltar', () => {
    const estado = new EstadoDoReexame();
    estado.sincronizar(reexameAberto());
    decidirNaoAceito(estado, TEXTO);

    estado.sincronizar(
      reexameAberto({
        itens: [reenviado({ situacaoDoReexame: DOCUMENTO_AGUARDANDO_VERIFICACAO })],
      }),
    );
    expect(estado.pendentes()).toEqual([]);
    expect(estado.escritosForaDoEnvio()).toHaveLength(2);
    expect(estado.escritos()).toHaveLength(2);

    estado.sincronizar(reexameAberto());
    expect(estado.decisoes.campos.controls['i1'].getRawValue().texto).toBe(TEXTO);
    expect(estado.escritosForaDoEnvio()).toEqual([]);
  });

  it('envia no pedido só os documentos pendentes decididos, com a data pedida', () => {
    const estado = new EstadoDoReexame();
    estado.sincronizar(
      reexameAberto({
        itens: [
          reenviado({
            situacao: { codigo: SituacaoDaEntregaCodigo.NAO_ENTREGUE, rotulo: 'Não entregue' },
            pedeDataDeEmissao: true,
          }),
          reenviado({
            itemId: 'i2',
            exigencia: { id: 'x2', nome: 'Declaração' },
            situacaoDoReexame: DOCUMENTO_CONCLUIDO,
          }),
        ],
      }),
    );
    expect(estado.pendentes()[0].datasQuandoAceito).toEqual(['dataDeEmissao']);

    estado.decisoes.campos.controls['i1'].patchValue({
      resultado: ResultadoDoDocumentoCodigo.ACEITO,
      dataDeEmissao: '2027-02-01',
    });
    estado.decisoes.campos.controls['i2']?.patchValue({
      resultado: ResultadoDoDocumentoCodigo.ACEITO,
    });

    expect(estado.pedido()).toEqual({
      itens: [
        {
          itemId: 'i1',
          resultado: ResultadoDoDocumentoCodigo.ACEITO,
          motivoId: null,
          texto: null,
          itensDoEdital: [],
          dataDeEmissao: '2027-02-01',
        },
      ],
    });
  });

  it('esvazia só os campos iguais aos enviados, mesmo fora dos pendentes', () => {
    const estado = new EstadoDoReexame();
    estado.sincronizar(
      reexameAberto({
        itens: [
          reenviado(),
          reenviado({ itemId: 'i2', exigencia: { id: 'x2', nome: 'Declaração' } }),
        ],
      }),
    );
    decidirNaoAceito(estado, TEXTO, 'i1');
    estado.decisoes.campos.controls['i2'].patchValue({
      resultado: ResultadoDoDocumentoCodigo.NAO_ACEITO,
      motivoId: 'ilegivel',
      texto: 'Outro texto.',
    });
    estado.guardarEnvio();
    estado.decisoes.campos.controls['i2'].patchValue({ texto: 'Texto novo.' });
    estado.sincronizar(
      reexameAberto({ itens: [reenviado({ situacaoDoReexame: DOCUMENTO_CONCLUIDO })] }),
    );
    estado.confirmarEnvio();

    expect(estado.decisoes.campos.controls['i1'].getRawValue().texto).toBe('');
    expect(estado.decisoes.campos.controls['i1'].getRawValue().resultado).toBe('');
    expect(estado.decisoes.campos.controls['i2'].getRawValue().texto).toBe('Texto novo.');
  });

  it('escolha sem texto só conta enquanto o documento pode voltar a ser decidido', () => {
    const estado = new EstadoDoReexame();
    estado.sincronizar(reexameAberto());
    estado.decisoes.campos.controls['i1'].patchValue({
      resultado: ResultadoDoDocumentoCodigo.ACEITO,
    });
    expect(estado.temDigitadoPorEnviar()).toBe(true);

    estado.sincronizar(
      reexameAberto({
        itens: [reenviado({ situacaoDoReexame: DOCUMENTO_AGUARDANDO_VERIFICACAO })],
      }),
    );
    expect(estado.temDigitadoPorEnviar()).toBe(true);

    estado.sincronizar(
      reexameAberto({ itens: [reenviado({ situacaoDoReexame: DOCUMENTO_CONCLUIDO })] }),
    );
    expect(estado.escritos()).toEqual([]);
    expect(estado.temDigitadoPorEnviar()).toBe(false);
  });

  it('retira os dados e mantém os escritos; limpar começa do zero', () => {
    const estado = new EstadoDoReexame();
    estado.sincronizar(reexameAberto());
    decidirNaoAceito(estado, TEXTO);

    estado.retirarDados();
    expect(estado.pendentes()).toEqual([]);
    expect(estado.escritos()).toHaveLength(2);
    expect(estado.temDigitadoPorEnviar()).toBe(true);

    estado.limpar();
    expect(estado.escritos()).toEqual([]);
    expect(estado.temDigitadoPorEnviar()).toBe(false);
    expect(estado.decisoes.campos.controls['i1'].getRawValue().texto).toBe('');
  });
});
