# Bingo eletrônico

Sorteia e canta as pedras em voz alta. App web estático, sem dependências.

```bash
npm test     # regras do jogo
npm start    # abre em http://localhost:3000
```

**Bluetooth:** uma página web não consegue parear caixa de som. A caixa é conectada nos ajustes do aparelho e
o app fala nela. Controles Bluetooth que agem como teclado (passador de slides) avançam e repetem pedras.

**Voz:** usa as vozes em português instaladas no aparelho; nada é enviado pelo app a serviços de voz.
Algumas vozes do navegador (as "online") precisam de internet.

O jogo em andamento fica salvo no próprio aparelho, sem banco de dados.

## Uso local no iPhone

Abra o site no Safari, toque em Compartilhar → Adicionar à Tela de Início e abra o app uma vez com internet.
Depois ele funciona em modo avião. Fontes: Lilita One e Nunito (licença SIL OFL).

## Deploy na VPS

Para uma VPS com a infra compartilhada (`infra_nginx`, `infra_certbot` e rede `infra_net`).
Aponte antes o DNS do domínio para o IP do servidor e rode com o usuário que administra o Docker:

```bash
git clone https://github.com/camposri/bingo.git /opt/apps/bingo
cd /opt/apps/bingo
./vps/instalar.sh bingo.seudominio.com.br
```

O script sobe o container, cria o vhost e emite o certificado. Os outros sites não são alterados.

- **Atualizar:** `git pull && docker compose up -d --build`
- **Remover:** `docker compose down`, apague `bingo-eletronico.conf` da pasta de vhosts e rode
  `docker exec infra_nginx nginx -s reload`
