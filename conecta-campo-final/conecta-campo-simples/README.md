# Conecta Campos (versão simples)

Encontre a máquina certa para a sua lavoura: aluguel de tratores, colheitadeiras e outras máquinas agrícolas no Oeste da Bahia.
Projeto acadêmico: pagamentos de teste e dados fictícios.

## Publicar no Vercel

1. Suba esta pasta para um repositório no GitHub e importe o repositório no Vercel (Framework: **Other**, sem comando de build).
2. **Para os dados serem os mesmos para todo mundo** (o produtor pede e o dono vê): no projeto do Vercel, abra **Storage → Create Database → Upstash for Redis** (plano grátis) e conecte ao projeto. O Vercel cria sozinho as variáveis `KV_REST_API_URL` e `KV_REST_API_TOKEN`.
3. Faça um novo deploy (Deployments → Redeploy) para ele usar o banco.
4. Entre com a conta da Ana (admin). O painel mostra "Dados salvos na nuvem" quando está tudo certo.

Sem o passo 2 o site abre e funciona, mas os dados ficam temporários: somem quando o Vercel reinicia e podem não aparecer para todo mundo. O painel do admin avisa quando isso acontece.

Opcional: crie a variável `SEGREDO` (qualquer texto longo) para assinar os logins. Se não criar, é usado o token do Upstash.

## Rodar no computador

Só precisa do Node.js 18 ou mais novo (nenhum `npm install`):

```bash
node server.js     # abre em http://localhost:3000 e grava em data/db.json
node testes.js     # 15 testes: permissões, pedido chegando ao dono, km, contas e nuvem
```

## Contas de teste

Na tela de entrar, toque em uma conta e você entra direto.

| Conta | Senha | O que vê |
| --- | --- | --- |
| joao@demo.conectacampo.app | campo123 | Produtor: aluga máquinas e vê só os aluguéis dele |
| marta@demo.conectacampo.app | campo123 | Outra produtora: não vê nada do João |
| ricardo@demo.conectacampo.app | campo123 | Dono de máquinas: anuncia e responde pedidos |
| edson@demo.conectacampo.app | campo123 | Outro dono de máquinas |
| ana@demo.conectacampo.app | admin123 | Administração: vê todos os usuários, máquinas e aluguéis |

Todo usuário comum pode alugar e também anunciar. A administração não aluga nem anuncia: acompanha tudo, dá o selo de verificado, bloqueia contas e pode **voltar aos dados de demonstração** antes de uma apresentação.

## Estrutura

```
index.html              página única
css/style.css           todo o estilo (celular primeiro)
js/                     telas: dados, regras, desenhos (fotos e ícones), maquinas, reservas, conta, admin, app
img/maquinas/           uma foto de exemplo por tipo de máquina (Wikimedia Commons, uso livre)
data/db-inicial.json    banco de demonstração: 65 máquinas, 8 tipos, 6 cidades
servidor/api.js         login, permissões e regras do servidor (igual no computador e no Vercel)
servidor/armazenamento.js  onde o banco fica: Upstash (Vercel), data/db.json (computador) ou temporário
api/index.js            entrada do Vercel para /api
server.js               servidor para rodar no computador
vercel.json             manda /api para api/index.js
testes.js               testes automáticos
```

## Segurança (o básico)

- Senhas guardadas com hash (scrypt), nunca em texto. Login assinado (vale 7 dias).
- O servidor só envia a cada pessoa o que ela pode ver. O telefone da outra parte só aparece depois que o dono aceita.
- O preço é recalculado no servidor; um valor alterado no navegador é ignorado.
- No Vercel, os arquivos de código e o banco de demonstração ficam públicos (são só exemplos, com senhas de teste conhecidas). Os dados de verdade ficam no Upstash.

## Regras principais

- Valor = dias × preço + operador + entrega (ida e volta: 2 × km × preço por km) + taxa de serviço de 5%.
- Pix tem 2% de desconto, tirado da taxa.
- Caução: 10% do aluguel com operador, 20% sem, até R$ 5.000; volta ao finalizar.
- Cancelamento: grátis com 2 dias ou mais; entre 1 e 2 dias fica 20% do aluguel e a taxa; menos de 1 dia (ou máquina já a caminho) fica metade de 1 dia, a ida da entrega e a taxa. Antes do aceite, ou se o dono cancelar, volta tudo.
- Distância em linha reta (fórmula de Haversine) a partir do centro da cidade escolhida ou do GPS do aparelho.

## Fotos

Uma foto ilustrativa por tipo de máquina, do Wikimedia Commons. Autores e licenças na página "Créditos das fotos" (link no rodapé do site).
