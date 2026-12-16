# KSN Espanha — Kit de Regulación del Sistema Nervioso (checkout Stripe)

Página de vendas estática (ES/LATAM) da oferta **Kit de Regulación del Sistema Nervioso**.

Funil para **Espanha, em euro**, com checkout próprio no Stripe (produtos `ksn_es_*`).

| Item | Valor |
|---|---|
| Front | **19,90 €** (`ksn_es_kit`) |
| Back-redirect | **9,90 €** (`ksn_es_kit_back`), em `/back/` |
| Bumps / upsell | nenhum por enquanto |
| Checkout | `/checkout/` (Stripe Payment Element: cartão, Apple Pay, Google Pay) |
| Depois de pagar | `/gracias/`, com o botão de download (`js/entrega.js`) |
| Pixel | 1492934092753768 (o mesmo do CFAM ES), em `js/pixel.js` |
| Entrega por e-mail | app (`KSN_ES_LINK_DESCARGA`), metadata `funil: KSN` |

## Variáveis no Netlify (site ksnest2)

- `STRIPE_SECRET_KEY`: a mesma chave restrita do site do CFAM Espanha
- `STRIPE_PUBLISHABLE_KEY`: a chave publicável (pk_live_…)

## Comportamento dos CTAs

O botão da hero rola até a seção `#oferta` em vez de ir direto ao checkout — o lead
passa pela pilha de valor, bônus, prova e garantia antes de ver o preço.
Os CTAs dentro e depois do card de oferta vão para `/checkout/` (com as UTMs). O botão "voltar" do navegador na página de vendas leva a `/back/`.

## Deploy

Site estático, sem build. É só publicar a raiz do repositório.
No Netlify: build command vazio, publish directory `.`.

## Estrutura

```
index.html      página completa
css/index.css   Tailwind compilado
js/             pixel UTMify + rastreio de UTMs
images/         74 imagens (todas locais, sem dependência externa)
```
