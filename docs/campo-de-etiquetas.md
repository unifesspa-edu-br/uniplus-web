# Campo de etiquetas

Regra de como o Uni+ recebe uma lista de textos curtos digitados pela pessoa. A implementação é o componente `ui-campo-de-etiquetas`, em `libs/shared-ui/src/lib/components/campo-de-etiquetas/`, com o estilo em `libs/shared-ui/src/styles/components/64-campo-de-etiquetas.css`. O Uni+ DS não tem campo equivalente.

## Como usar

```html
<ui-campo-de-etiquetas
  formControlName="palavras"
  fieldLabel="Palavras-chave"
  [maximoPorItem]="30"
/>
```

| Entrada         | Para que serve                                       |
| --------------- | ---------------------------------------------------- |
| `fieldLabel`    | Rótulo visível do campo. Obrigatório.                |
| `maximoPorItem` | Máximo de caracteres de cada item. Obrigatório.      |
| `hint`          | Dica sob o campo. Sem ela, o campo diz como incluir. |
| `errorMessage`  | Erro que vem de quem usa o campo (recusa da API).    |

Com o campo desabilitado, os botões de retirar continuam no Tab, marcados como indisponíveis, com o motivo escrito (ADR-0034); `motivoDaIndisponibilidade` troca o texto do motivo.

O valor do controle é a lista dos itens aceitos; a lista vazia é o valor vazio. O campo é sempre opcional.

## A regra

1. **Enter ou «;» separam os itens**, inclusive no texto colado. Enter no campo não envia o formulário.
2. **Não há limite de quantidade.** Os caracteres que não se veem (como o espaço de largura zero que vem de um PDF) e os espaços das pontas saem, a tabulação vale um espaço, o item vazio é ignorado e o repetido é recusado. A comparação para a repetição não considera maiúsculas nem acentos; a pontuação conta.
3. **O campo não usa `maxlength`**, que cortaria o texto colado sem avisar. O item acima do máximo é recusado.
4. **O texto recusado continua no campo**, com o motivo abaixo dele. Os itens bons de uma mesma colagem entram.
5. **Ao sair do campo, o texto digitado vira item ou é recusado.** Enquanto há recusa, o controle tem o erro `itensRecusados`.
6. **Cada item tem um botão de retirar.** O foco vai ao botão do item seguinte, ao do anterior ou ao campo. Inclusão e retirada são anunciadas ao leitor de tela.
