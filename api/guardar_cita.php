<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: POST");
header("Access-Control-Allow-Headers: Content-Type");

require_once 'config.php';

$data = json_decode(file_get_contents("php://input"));

// 1. Detectar exactamente QUÉ dato está llegando vacío
$faltantes = [];
if (empty($data->nombre_cliente)) $faltantes[] = "Nombre";
if (empty($data->id_servicio)) $faltantes[] = "Servicio";
if (empty($data->id_barbero)) $faltantes[] = "Barbero";
if (empty($data->fecha)) $faltantes[] = "Fecha";
if (empty($data->hora)) $faltantes[] = "Hora";

$telefonoRecibido = isset($data->telefono_cliente) ? $data->telefono_cliente : null;
if ($telefonoRecibido !== null && !is_string($telefonoRecibido)) {
    http_response_code(400);
    echo json_encode(array("error" => "El teléfono no es válido."));
    exit;
}
$telefono = $telefonoRecibido !== null ? preg_replace('/\D+/', '', $telefonoRecibido) : null;
if ($telefono !== null && (strlen($telefono) < 10 || strlen($telefono) > 15)) {
    http_response_code(400);
    echo json_encode(array("error" => "El teléfono debe contener entre 10 y 15 dígitos."));
    exit;
}

// Si no falta nada, procedemos a guardar
if (count($faltantes) === 0) {
    try {
        // Formateamos la fecha por seguridad (convierte DD/MM/YYYY a YYYY-MM-DD si es necesario)
        $fechaLimpia = str_replace('/', '-', $data->fecha);
        $fechaFormateada = date('Y-m-d', strtotime($fechaLimpia));

        // Consultamos la duración
        $stmtServicio = $pdo->prepare("SELECT duracion_minutos FROM {$prefix}servicios WHERE id = ?");
        $stmtServicio->execute([$data->id_servicio]);
        $servicio = $stmtServicio->fetch(PDO::FETCH_ASSOC);
        
        $duracion = $servicio ? intval($servicio['duracion_minutos']) : 30;

        // Calculamos hora_fin
        $horaInicio = $data->hora; 
        $timestampInicio = strtotime($horaInicio);
        $timestampFin = $timestampInicio + ($duracion * 60);
        $horaFin = date('H:i:s', $timestampFin);

        // Keep standard bookings compatible with the existing database schema.
        $columnas = "nombre_cliente, barbero_id, servicio_id, fecha, hora_inicio, hora_fin, estado";
        $valores = ":nombre_cliente, :barbero_id, :servicio_id, :fecha, :hora_inicio, :hora_fin, 'pendiente'";
        if ($telefono !== null) {
            $columnas = "nombre_cliente, telefono_cliente, barbero_id, servicio_id, fecha, hora_inicio, hora_fin, estado";
            $valores = ":nombre_cliente, :telefono_cliente, :barbero_id, :servicio_id, :fecha, :hora_inicio, :hora_fin, 'pendiente'";
        }
        $query = "INSERT INTO {$prefix}citas ($columnas) VALUES ($valores)";
        
        $stmt = $pdo->prepare($query);

        $stmt->bindParam(':nombre_cliente', $data->nombre_cliente);
        if ($telefono !== null) {
            $stmt->bindValue(':telefono_cliente', $telefono, PDO::PARAM_STR);
        }
        $stmt->bindParam(':barbero_id', $data->id_barbero);
        $stmt->bindParam(':servicio_id', $data->id_servicio);
        $stmt->bindParam(':fecha', $fechaFormateada);
        $stmt->bindParam(':hora_inicio', $horaInicio);
        $stmt->bindParam(':hora_fin', $horaFin);

        if ($stmt->execute()) {
            http_response_code(201);
            echo json_encode(array("mensaje" => "Cita agendada correctamente."));
        } else {
            http_response_code(503);
            echo json_encode(array("error" => "No se pudo registrar la cita."));
        }

    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode(array("error" => "Error en la base de datos: " . $e->getMessage()));
    }
} else {
    // Si falta algo, lanzamos el error 400 y avisamos QUÉ falta
    http_response_code(400);
    echo json_encode(array("error" => "Faltan estos datos: " . implode(", ", $faltantes)));
}
?>