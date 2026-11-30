<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/conexion_bd.php";

try {
    // Usamos el prefijo dinámico para consultar la tabla correcta
    $stmt = $pdo->prepare("SELECT id, nombre, duracion_minutos, precio FROM {$prefix}servicios");
    $stmt->execute();
    
    $servicios = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    // Devolvemos los datos en formato JSON
    echo json_encode($servicios);
    
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(array("error" => "Error al obtener los servicios."));
}
?>