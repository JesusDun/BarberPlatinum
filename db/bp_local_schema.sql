-- Esquema local de Barber Platinum (prefijo bp_).
-- Generado sin registros: no contiene citas, clientes ni usuarios.
-- Revisar la base destino antes de ejecutar; no uses CREATE DATABASE.

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- Estructura de `bp_barberos`
CREATE TABLE `bp_barberos` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  `especialidad` varchar(100) DEFAULT NULL,
  `estado` enum('activo','inactivo') DEFAULT 'activo',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Estructura de `bp_citas`
CREATE TABLE `bp_citas` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre_cliente` varchar(100) NOT NULL,
  `telefono_cliente` varchar(20) DEFAULT NULL,
  `barbero_id` int(11) NOT NULL,
  `servicio_id` int(11) NOT NULL,
  `fecha` date NOT NULL,
  `hora_inicio` time NOT NULL,
  `hora_fin` time NOT NULL,
  `estado` enum('pendiente','confirmada','completada','cancelada') NOT NULL DEFAULT 'pendiente',
  `creado_en` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `barbero_id` (`barbero_id`),
  KEY `servicio_id` (`servicio_id`),
  CONSTRAINT `bp_citas_ibfk_1` FOREIGN KEY (`barbero_id`) REFERENCES `bp_barberos` (`id`),
  CONSTRAINT `bp_citas_ibfk_2` FOREIGN KEY (`servicio_id`) REFERENCES `bp_servicios` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Estructura de `bp_push_subscriptions`
CREATE TABLE `bp_push_subscriptions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `endpoint_hash` char(64) NOT NULL,
  `endpoint` text NOT NULL,
  `telefono_cliente` varchar(20) NOT NULL,
  `p256dh` varchar(128) NOT NULL,
  `auth_token` varchar(64) NOT NULL,
  `consent_at` datetime NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_bp_push_endpoint_hash` (`endpoint_hash`),
  KEY `idx_bp_push_telefono` (`telefono_cliente`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Estructura de `bp_servicios`
CREATE TABLE `bp_servicios` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  `precio` decimal(10,2) NOT NULL,
  `duracion_minutos` int(11) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Estructura de `bp_usuarios`
CREATE TABLE `bp_usuarios` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `usuario` varchar(50) NOT NULL,
  `correo` varchar(190) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_bp_usuarios_usuario` (`usuario`),
  UNIQUE KEY `uq_bp_usuarios_correo` (`correo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
