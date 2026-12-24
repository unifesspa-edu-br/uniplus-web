# shared-inscricao

Apresentação do domínio da inscrição, compartilhada entre os apps (ADR-0030).

- O corpo do comprovante recebe o DTO pronto; o container `insc-comprovante-do-envio` orquestra a leitura por uma fonte que o app entrega, porque a lib não importa valor da shared-data.
- Só importa **tipos** de `@uniplus/shared-data`.
- Cada conceito é um entry point secundário, como `@uniplus/shared-inscricao/comprovante`.

## Testes

```bash
npx nx run shared-inscricao:test -- --run
npx nx run shared-inscricao:lint
npx nx run shared-inscricao:build
```

O ponto `@uniplus/shared-inscricao/formulario` reúne a edição, a simulação e o preenchimento do formulário.

O ponto `@uniplus/shared-inscricao/situacao-da-inscricao` reúne a apresentação da situação da inscrição.

O ponto `@uniplus/shared-inscricao/resposta-da-inscricao` reúne a apresentação das respostas da inscrição.

O ponto `@uniplus/shared-inscricao/itens-de-conferencia` reúne a apresentação dos itens de conferência e das condições de cada um.
