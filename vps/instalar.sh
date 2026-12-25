#!/usr/bin/env bash
# Instala ou atualiza o bingo numa VPS com a infra compartilhada (infra_nginx, infra_certbot, infra_net).
# Só cria o container "bingo-eletronico" e o arquivo "bingo-eletronico.conf"; os outros sites não são alterados.
#
# Uso, na pasta do repositório:  ./vps/instalar.sh bingo.seudominio.com.br
set -euo pipefail

DOMINIO="${1:?Uso: ./vps/instalar.sh <dominio>}"
APP=bingo-eletronico
cd "$(dirname "$0")/.."

erro() { echo "ERRO: $*" >&2; exit 1; }

[[ "$DOMINIO" =~ ^[a-z0-9]([a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$ ]] || erro "domínio inválido: $DOMINIO (só o nome, sem https://)"
for c in infra_nginx infra_certbot; do
  [ "$(docker inspect -f '{{.State.Running}}' "$c" 2>/dev/null)" = true ] || erro "o container $c não está rodando"
done

# A pasta dos vhosts é a que o Nginx da infra realmente usa, onde quer que ela esteja.
VHOSTS="$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/etc/nginx/conf.d"}}{{.Source}}{{end}}{{end}}' infra_nginx)"
[ -n "$VHOSTS" ] && [ -w "$VHOSTS" ] || erro "sem permissão para escrever na pasta de vhosts do Nginx (${VHOSTS:-não encontrada})"
CONF="$VHOSTS/$APP.conf"

for f in "$VHOSTS"/*.conf; do
  [ -e "$f" ] && [ "$f" != "$CONF" ] || continue
  # Sem comentários e em uma linha só, para valer com qualquer formatação do arquivo.
  if sed 's/#.*//' "$f" | tr '\n' ' ' | grep -qE "server_name[^;]*[[:space:]]${DOMINIO//./\\.}[[:space:];]"; then
    erro "$DOMINIO já é usado por $(basename "$f")"
  fi
done
docker exec infra_nginx nginx -t 2>/dev/null || erro "a configuração atual do Nginx já está com problema; corrija antes (docker exec infra_nginx nginx -t)"

echo "==> Subindo o container"
docker compose up -d --build

# O endereço em variável é resolvido a cada acesso: se o bingo cair, só ele sai do ar.
# Com o nome fixo no proxy_pass, o Nginx inteiro se recusaria a iniciar.
proxy() {
  cat <<'EOF'
        resolver 127.0.0.11 valid=10s;
        set $destino http://bingo-eletronico:80;
        proxy_pass $destino;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
EOF
}

vhost() { # $1: http | https
  echo "# Gerado por vps/instalar.sh do repositório do bingo."
  echo "server {"
  echo "    listen 80;"
  echo "    server_name $DOMINIO;"
  echo "    location /.well-known/acme-challenge/ { root /var/www/certbot; }"
  if [ "$1" = http ]; then
    echo "    location / {"; proxy; echo "    }"
  else
    echo '    location / { return 301 https://$host$request_uri; }'
  fi
  echo "}"
  [ "$1" = https ] || return 0
  echo "server {"
  echo "    listen 443 ssl;"
  echo "    server_name $DOMINIO;"
  echo "    ssl_certificate     /etc/letsencrypt/live/$DOMINIO/fullchain.pem;"
  echo "    ssl_certificate_key /etc/letsencrypt/live/$DOMINIO/privkey.pem;"
  echo "    ssl_protocols TLSv1.2 TLSv1.3;"
  echo "    location / {"; proxy; echo "    }"
  echo "}"
}

# Troca o vhost e recarrega; se o Nginx não aceitar, volta ao que estava.
aplica() {
  local antes=""
  [ -f "$CONF" ] && antes="$(cat "$CONF")"
  vhost "$1" > "$CONF"
  if ! docker exec infra_nginx nginx -t; then
    if [ -n "$antes" ]; then printf '%s\n' "$antes" > "$CONF"; else rm -f "$CONF"; fi
    erro "o Nginx recusou o vhost; nada foi alterado nos sites"
  fi
  docker exec infra_nginx nginx -s reload
}

tem_certificado() { docker exec infra_nginx test -f "/etc/letsencrypt/live/$DOMINIO/fullchain.pem"; }

if ! tem_certificado; then
  echo "==> Publicando em HTTP para validar o domínio"
  aplica http
  sleep 2
  echo "==> Emitindo o certificado"
  docker exec infra_certbot certbot certonly --webroot -w /var/www/certbot -d "$DOMINIO" \
    --register-unsafely-without-email --agree-tos --non-interactive ||
    erro "certificado não emitido. Confira se o DNS de $DOMINIO aponta para esta VPS e rode de novo. Por enquanto o bingo responde só em http://"
fi

echo "==> Ativando HTTPS"
aplica https
sleep 1
if docker exec infra_nginx wget -qO- "http://$APP/" | grep -q "Bingo eletrônico"; then
  echo "==> Pronto: https://$DOMINIO"
else
  erro "o container subiu, mas não respondeu. Veja: docker logs $APP"
fi
