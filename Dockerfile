FROM nginx:1.27-alpine
COPY vps/site.conf /etc/nginx/conf.d/default.conf
COPY public /usr/share/nginx/html
