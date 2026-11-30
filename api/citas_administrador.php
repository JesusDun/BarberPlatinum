<?php
require_once __DIR__ . "/funciones_administrador.php";
require_once __DIR__ . "/utilidades_citas.php";
admin_require_login();

if ($_SERVER["REQUEST_METHOD"] === "GET") {
    try {
        $stmt = $pdo->query(
            "SELECT c.id, c.nombre_cliente, c.fecha, c.hora_inicio, c.hora_fin, c.estado, " .
            "s.nombre AS servicio, s.precio, b.nombre AS barbero " .
            "FROM {$prefix}citas c " .
            "INNER JOIN {$prefix}servicios s ON s.id = c.servicio_id " .
            "INNER JOIN {$prefix}barberos b ON b.id = c.barbero_id " .
            "ORDER BY c.fecha DESC, c.hora_inicio DESC, c.id DESC"
        );
        admin_json_response(["appointments" => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    } catch (PDOException $error) {
        error_log("Error consultando citas del panel: " . $error->getMessage());
        admin_json_response(["error" => "No se pudieron cargar las citas."], 500);
    }
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    admin_json_response(["error" => "Método no permitido."], 405);
}

admin_require_csrf();
$data = json_decode(file_get_contents("php://input"), true);
if (!is_array($data)) {
    admin_json_response(["error" => "La solicitud no es válida."], 400);
}

if (isset($data["action"]) && $data["action"] === "create") {
    try {
        $appointmentId = bp_create_appointment($pdo, $prefix, [
            "nombre_cliente" => isset($data["nombre_cliente"]) ? $data["nombre_cliente"] : null,
            "telefono_cliente" => isset($data["telefono_cliente"]) ? $data["telefono_cliente"] : null,
            "servicio_id" => isset($data["servicio_id"]) ? $data["servicio_id"] : null,
            "barbero_id" => isset($data["barbero_id"]) ? $data["barbero_id"] : null,
            "fecha" => isset($data["fecha"]) ? $data["fecha"] : null,
            "hora_inicio" => isset($data["hora_inicio"]) ? $data["hora_inicio"] : null
        ], "confirmada");

        admin_json_response([
            "message" => "Cita registrada y confirmada.",
            "id" => $appointmentId
        ], 201);
    } catch (InvalidArgumentException $error) {
        admin_json_response(["error" => $error->getMessage()], 400);
    } catch (PDOException $error) {
        error_log("Error registrando cita desde el panel: " . $error->getMessage());
        admin_json_response(["error" => "No se pudo registrar la cita."], 500);
    }
}

$id = isset($data["id"]) ? filter_var($data["id"], FILTER_VALIDATE_INT) : false;
$status = isset($data["status"]) && is_string($data["status"]) ? $data["status"] : "";
$validStatuses = ["pendiente", "confirmada", "completada", "cancelada"];

if (!$id || !in_array($status, $validStatuses, true)) {
    admin_json_response(["error" => "La cita o el estado no son válidos."], 400);
}

try {
    $pdo->beginTransaction();
    $stmt = $pdo->prepare("UPDATE {$prefix}citas SET estado = :estado WHERE id = :id");
    $stmt->execute([":estado" => $status, ":id" => $id]);
    $check = $pdo->prepare("SELECT estado FROM {$prefix}citas WHERE id = :id");
    $check->execute([":id" => $id]);
    $appointment = $check->fetch(PDO::FETCH_ASSOC);

    if (!$appointment) {
        $pdo->rollBack();
        admin_json_response(["error" => "No se encontró la cita."], 404);
    }
    if ($appointment["estado"] !== $status) {
        $pdo->rollBack();
        admin_json_response([
            "error" => "La base de datos no guardó el estado seleccionado. Ejecuta la migración db/migrations/20261021_admin_status.sql."
        ], 409);
    }

    $pdo->commit();
    admin_json_response(["message" => "Estado de la cita actualizado."]);
} catch (PDOException $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log("Error actualizando estado de cita: " . $error->getMessage());
    admin_json_response(["error" => "No se pudo actualizar la cita."], 500);
}
