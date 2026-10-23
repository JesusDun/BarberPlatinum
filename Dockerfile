# Usar la imagen oficial de PHP con Apache
FROM php:8.2-apache

# Extensión necesaria para conectar con MySQL
RUN docker-php-ext-install pdo_mysql

# Habilitar mod_rewrite si planeas usar URLs amigables en el futuro
RUN a2enmod rewrite

# Render enruta el tráfico HTTP al puerto 10000
RUN sed -i 's/^Listen 80$/Listen 10000/' /etc/apache2/ports.conf \
    && sed -i 's/<VirtualHost \*:80>/<VirtualHost *:10000>/' /etc/apache2/sites-available/000-default.conf

# Copiar todos los archivos de tu proyecto al directorio público de Apache
COPY . /var/www/html/

# Fail the image build if frontend dependencies are missing from the build context.
RUN test -s /var/www/html/assets/js/vendor/jquery-1.12.4.min.js \
    && test -s /var/www/html/assets/js/vendor/modernizr-3.5.0.min.js

# Exponer el puerto HTTP utilizado por Render
EXPOSE 10000
