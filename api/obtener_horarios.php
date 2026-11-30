<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/conexion_bd.php";

$id_barbero = isset($_GET['barbero']) ? $_GET['barbero'] : null;
$fecha = isset($_GET['fecha']) ? $_GET['fecha'] : null;
$id_servicio = isset($_GET['servicio']) ? filter_var($_GET['servicio'], FILTER_VALIDATE_INT) : null;

if (!$id_barbero || !$fecha) {
    http_response_code(400);
    echo json_encode(["error" => "Faltan datos para buscar horarios."]);
    exit;
}

$id_barbero = filter_var($id_barbero, FILTER_VALIDATE_INT);
$dateValue = is_string($fecha) ? DateTimeImmutable::createFromFormat(
    "!Y-m-d",
    $fecha,
    new DateTimeZone("America/Matamoros")
) : false;
$dateErrors = DateTimeImmutable::getLastErrors();
if (!$id_barbero || !$dateValue || $dateValue->format("Y-m-d") !== $fecha ||
    ($dateErrors !== false && ($dateErrors["warning_count"] > 0 || $dateErrors["error_count"] > 0))) {
    http_response_code(400);
    echo json_encode(["error" => "La fecha o el barbero no son válidos."]);
    exit;
}
if ((int) $dateValue->format("w") === 0) {
    http_response_code(400);
    echo json_encode(["error" => "La barbería descansa los domingos."]);
    exit;
}
if (isset($_GET['servicio']) && (!$id_servicio || $id_servicio < 1)) {
    http_response_code(400);
    echo json_encode(["error" => "El servicio seleccionado no es válido."]);
    exit;
}

try {
    $duracion = 30;
    if ($id_servicio) {
        $stmtServicio = $pdo->prepare("SELECT duracion_minutos FROM {$prefix}servicios WHERE id = ?");
        $stmtServicio->execute([$id_servicio]);
        $duracionServicio = $stmtServicio->fetchColumn();
        if ($duracionServicio === false) {
            http_response_code(400);
            echo json_encode(["error" => "El servicio seleccionado no está disponible."]);
            exit;
        }
        $duracion = max(1, (int) $duracionServicio);
    }

    // Horarios estándar
    $horarios_posibles = [
        "10:00:00", "10:30:00", "11:00:00", "11:30:00",
        "12:00:00", "12:30:00", "13:00:00", "13:30:00",
        "14:00:00", "14:30:00", "15:00:00", "15:30:00",
        "16:00:00", "16:30:00", "17:00:00", "17:30:00",
        "18:00:00", "18:30:00", "19:00:00", "19:30:00"
    ];

    $stmt = $pdo->prepare(
        "SELECT hora_inicio, hora_fin FROM {$prefix}citas " .
        "WHERE barbero_id = ? AND fecha = ? AND estado != 'cancelada'"
    );
    $stmt->execute([$id_barbero, $fecha]);
    $citas_ocupadas = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $resultado = [];

    foreach ($horarios_posibles as $hora_evaluar) {
        $timestamp_evaluar = strtotime($hora_evaluar);
        $timestamp_fin = $timestamp_evaluar + ($duracion * 60);
        $disponible = true;

        foreach ($citas_ocupadas as $cita) {
            $inicio_cita = strtotime($cita['hora_inicio']);
            $fin_cita = strtotime($cita['hora_fin']);

            if ($timestamp_evaluar < $fin_cita && $timestamp_fin > $inicio_cita) {
                $disponible = false;
                break;
            }
        }

        $resultado[] = [
            "hora" => $hora_evaluar,
            "disponible" => $disponible
        ];
    }

    echo json_encode($resultado);

} catch (PDOException $e) {
    error_log("Error consultando horarios: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["error" => "No se pudieron consultar los horarios."]);
}
?>