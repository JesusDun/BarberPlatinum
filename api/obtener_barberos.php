<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/conexion_bd.php";

try {
    $stmt = $pdo->prepare(
        "SELECT id, nombre, especialidad " .
        "FROM {$prefix}barberos WHERE estado = 'activo' ORDER BY id"
    );
    $stmt->execute();

    echo json_encode($stmt->fetchAll(PDO::FETCH_ASSOC), JSON_UNESCAPED_UNICODE);
} catch (PDOException $e) {
    error_log("Error consultando barberos: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["error" => "Error al obtener los barberos."]);
}
?>