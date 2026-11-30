<?php
// Obtenemos los datos de conexión desde las variables de entorno (para Render/Docker).
// El operador "?:" (Elvis) permite usar los datos locales si la variable de entorno está vacía.
$host   = getenv('DB_HOST') ?: 'localhost';   //  // Servidor 
$dbname = getenv('DB_NAME') ?: 'barberias';     // Base de Datos
$user   = getenv('DB_USER') ?: 'root';          // Usuario
$pass   = getenv('DB_PASS') ?: '';              // Contraseña
$port   = getenv('DB_PORT') ?: '3306';

// Definimos el prefijo para la sucursal (Barber Platinum)
$prefix = 'bp_';

try {
    // Conexión usando PDO para mayor seguridad
    $pdo = new PDO(
        "mysql:host=$host;port=$port;dbname=$dbname;charset=utf8mb4",
        $user,
        $pass,
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );
    // Habilitar el manejo de errores
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
} catch (PDOException $e) {
    error_log("Error conectando a la base de datos: " . $e->getMessage());
    http_response_code(503);
    die(json_encode(array("error" => "No se pudo conectar con la base de datos.")));
}
?>
