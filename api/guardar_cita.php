<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: POST");
header("Access-Control-Allow-Headers: Content-Type");

require_once __DIR__ . "/conexion_bd.php";
require_once __DIR__ . "/utilidades_citas.php";

$data = json_decode(file_get_contents("php://input"), true);
if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(["error" => "La solicitud no es válida."]);
    exit;
}

try {
    $appointmentId = bp_create_appointment($pdo, $prefix, [
        "nombre_cliente" => isset($data["nombre_cliente"]) ? $data["nombre_cliente"] : null,
        "servicio_id" => isset($data["id_servicio"]) ? $data["id_servicio"] : null,
        "barbero_id" => isset($data["id_barbero"]) ? $data["id_barbero"] : null,
        "fecha" => isset($data["fecha"]) ? $data["fecha"] : null,
        "hora_inicio" => isset($data["hora"]) ? $data["hora"] : null,
        "telefono_cliente" => isset($data["telefono_cliente"]) ? $data["telefono_cliente"] : null
    ], "pendiente");

    http_response_code(201);
    echo json_encode([
        "mensaje" => "Cita agendada correctamente.",
        "id" => $appointmentId
    ], JSON_UNESCAPED_UNICODE);
} catch (InvalidArgumentException $error) {
    http_response_code(400);
    echo json_encode(["error" => $error->getMessage()], JSON_UNESCAPED_UNICODE);
} catch (PDOException $error) {
    error_log("Error registrando cita pública: " . $error->getMessage());
    http_response_code(500);
    echo json_encode(["error" => "No se pudo registrar la cita. Intenta de nuevo."]);
}
?>