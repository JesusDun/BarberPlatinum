<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");

require_once 'config.php';

try {
    // Consultamos usando el prefijo y solo los que están activos
    $stmt = $pdo->prepare("SELECT id, nombre, especialidad FROM {$prefix}barberos WHERE estado = 'activo'");
    $stmt->execute();
    
    $barberos = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    // Devolvemos los datos en formato JSON
    echo json_encode($barberos);
    
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(array("error" => "Error al obtener los barberos."));
}
?>