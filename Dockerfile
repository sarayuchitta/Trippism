
FROM php:8.3-cli

RUN docker-php-ext-install pdo_mysql

WORKDIR /var/www/html

COPY public/ /var/www/html/

EXPOSE 10000

CMD ["sh", "-c", "php -S 0.0.0.0:${PORT:-10000} -t /var/www/html"]
