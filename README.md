# Espetaria PDV

Sistema web completo para espetaria/lanchonete: **comanda digital, baixa de
estoque automática, caixa diário e painel administrativo completo**. Roda como
um único processo Node.js com banco **SQLite em arquivo** — não precisa instalar
nem configurar servidor de banco de dados.

## O que o sistema faz

- **Atendimento (PDV):** abre comandas por cliente (Mesa, Hotel, Delivery…),
  lança produtos com **adicionais** (bacon, queijo, molhos…), e fecha a conta
  escolhendo Dinheiro/PIX/Cartão.
- **Estoque automático:** cada venda baixa o estoque; remover item devolve;
  venda bloqueada quando o estoque zera.
- **Caixa diário:** entradas e saídas, com resultado do dia. Toda comanda paga
  entra no caixa automaticamente.
- **Painel Administrativo completo:** Visão geral, Produtos, **Adicionais**,
  Categorias, **Usuários** (um login por funcionário) e Configurações da loja.
- **Comandas:** lista de abertas e fechadas, com **total vendido no dia**.
- **Papéis:** Admin (configura tudo) e Funcionário (atende e recebe).

---

## 1. Rodar no seu computador (teste rápido)

Precisa do **Node.js 20+** (testado e recomendado nas LTS **Node 22 e Node 24**,
que têm binário pronto do banco — sem compilar).

```bash
npm install
npm start
```

> O `npm install` gera o `package-lock.json` automaticamente na sua máquina,
> com os hashes corretos das dependências para a sua versão do Node.

Abra **http://localhost:3000** e entre com:

- **Usuário:** `admin`
- **Senha:** `admin123`

O sistema já cria o banco e popula categorias, produtos e adicionais de
exemplo no primeiro start. Edite ou exclua tudo pelo Painel Admin.

---

## 2. Hospedar numa VPS Ubuntu (produção)

### 2.1. Instalar o Node.js

```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # deve mostrar v24.x
```

### 2.2. Enviar o projeto

Copie a pasta para a VPS (via `scp`, `git` ou painel da hospedagem):

```bash
scp -r espetaria-pdv usuario@SEU_IP:/home/usuario/
```

### 2.3. Instalar e configurar

```bash
cd /home/usuario/espetaria-pdv
npm install --omit=dev

cp .env.example .env
nano .env
```

No `.env`, ajuste pelo menos:
- `JWT_SECRET` → gere um valor forte: `openssl rand -hex 32`
- `ADMIN_PASS` → a senha do admin
- `COOKIE_SECURE=true` → quando usar HTTPS

### 2.4. Testar

```bash
npm start
curl http://localhost:3000/health   # deve responder: ok
```

Pare com `Ctrl+C` e siga para deixar rodando sempre.

---

## 3. Manter rodando sempre (systemd)

```bash
sudo nano /etc/systemd/system/espetaria.service
```

```ini
[Unit]
Description=Espetaria PDV
After=network.target

[Service]
Type=simple
User=usuario
WorkingDirectory=/home/usuario/espetaria-pdv
EnvironmentFile=/home/usuario/espetaria-pdv/.env
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now espetaria
sudo systemctl status espetaria
journalctl -u espetaria -f   # logs
```

---

## 4. Domínio + HTTPS (Nginx)

```bash
sudo apt install -y nginx
sudo nano /etc/nginx/sites-available/espetaria
```

```nginx
server {
    listen 80;
    server_name seudominio.com.br;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/espetaria /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d seudominio.com.br
```

Depois do HTTPS, deixe `COOKIE_SECURE=true` no `.env` e reinicie:
`sudo systemctl restart espetaria`.

---

## 5. Primeiro uso

1. Entre como **admin**.
2. **Painel Admin → Configurações**: nome e dados da loja.
3. **Produtos**: cadastre seus itens (ou edite os de exemplo).
4. **Adicionais**: ajuste bacon, queijo, molhos…
5. **Usuários**: crie um login para cada funcionário.
6. **Atendimento**: abra comanda, toque nos produtos (escolha adicionais),
   feche a conta.
7. **Comandas** e **Caixa**: acompanhe o total vendido no dia.

> **Troque a senha padrão do admin** antes de usar de verdade (`ADMIN_PASS`
> no `.env` antes do primeiro start, ou crie outro usuário admin e exclua o uso
> da senha padrão).

---

## 6. Backup

Tudo fica em **um único arquivo**: `data/espetaria.db`. Para backup, copie-o:

```bash
cp data/espetaria.db backup_$(date +%F).db
```

Para restaurar, troque o arquivo e reinicie o serviço.

---

## 7. Estrutura do projeto

```
espetaria-pdv/
├── server.js                       # ponto de entrada (carrega .env, sobe o app)
├── package.json
├── .env.example                    # modelo de configuração (copie p/ .env)
├── .gitignore
├── README.md
├── src/
│   ├── app.js                      # monta o Express (middlewares, rotas, estático)
│   ├── config/
│   │   └── env.js                  # variáveis de ambiente centralizadas
│   ├── db/
│   │   ├── index.js                # conexão SQLite
│   │   ├── schema.js               # criação das tabelas
│   │   └── seed.js                 # dados iniciais (admin, exemplos)
│   ├── middleware/
│   │   ├── auth.js                 # login JWT + checagem de admin
│   │   └── errorHandler.js         # tratamento central de erros
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── lojaController.js
│   │   ├── categoriaController.js
│   │   ├── produtoController.js
│   │   ├── adicionalController.js
│   │   ├── usuarioController.js
│   │   ├── comandaController.js    # itens + adicionais + estoque atômico
│   │   ├── caixaController.js
│   │   └── relatorioController.js  # dashboard + relatórios
│   └── routes/
│       ├── index.js                # agrega tudo sob /api
│       ├── authRoutes.js
│       ├── lojaRoutes.js
│       ├── categoriaRoutes.js
│       ├── produtoRoutes.js
│       ├── adicionalRoutes.js
│       ├── usuarioRoutes.js
│       ├── comandaRoutes.js
│       ├── caixaRoutes.js
│       └── relatorioRoutes.js
├── public/                         # frontend (sem build)
│   ├── index.html
│   ├── css/
│   │   └── style.css
│   └── js/
│       └── app.js                  # toda a interface (PDV, comandas, caixa, admin)
└── data/                           # criado no 1º start — contém espetaria.db
```

---

## 8. Referência da API (sob `/api`)

Autenticação por cookie `token` (httpOnly), criado no login.

**Auth:** `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`
**Loja:** `GET /loja`, `PUT /loja` (admin)
**Categorias:** `GET /categorias`, `POST /categorias` (admin), `PUT /categorias/:id` (admin)
**Produtos:** `GET /produtos`, `POST /produtos` (admin), `PUT /produtos/:id` (admin), `DELETE /produtos/:id` (admin)
**Adicionais:** `GET /adicionais`, `POST /adicionais` (admin), `PUT /adicionais/:id` (admin), `DELETE /adicionais/:id` (admin)
**Usuários (admin):** `GET /usuarios`, `POST /usuarios`, `PUT /usuarios/:id`, `DELETE /usuarios/:id`
**Comandas:** `GET /comandas?status=ABERTA|FECHADA`, `POST /comandas`, `GET /comandas/:id`,
`POST /comandas/:id/itens`, `DELETE /comandas/:id/itens/:itemId`, `POST /comandas/:id/fechar`
**Caixa:** `GET /caixa/lancamentos`, `POST /caixa/lancamentos`, `GET /caixa/resumo`
**Painel:** `GET /dashboard`, `GET /relatorios` (admin)

---

## 9. Problemas comuns

| Sintoma | Solução |
|--------|---------|
| `npm install` falha em `better-sqlite3` | No Node 22/24 ele baixa binário pronto (sem compilar). Em outras plataformas/arquiteturas sem binário, instale as ferramentas de build: `sudo apt install -y build-essential python3` e rode `npm install` de novo. |
| Login não persiste | `COOKIE_SECURE=true` sem HTTPS. Use HTTPS ou `false` em teste local. |
| Porta ocupada | Mude `PORT` no `.env`. |
| Esqueci a senha do admin | Crie outro admin enquanto logado, **ou** pare o serviço e apague `data/espetaria.db` (perde os dados). |
| 502 no Nginx | App parado ou porta errada. Veja `journalctl -u espetaria -f`. |

---

## 10. Notas técnicas

- Valores em **centavos** (inteiros) — sem erro de ponto flutuante.
- Estoque em número decimal — suporta unidade, litro e kg.
- Baixa/devolução de estoque em **transação** no banco (sem furo de estoque).
- Senhas com **bcrypt**; login por **token em cookie httpOnly**.
- Backend modular (config / db / middleware / controllers / routes) e frontend
  sem build (HTML + CSS + JS puro).
- **Compatível com Node.js 24:** usa `better-sqlite3` v12, que fornece binários
  pré-compilados para as LTS Node 22 e 24 (instalação sem compilar).
