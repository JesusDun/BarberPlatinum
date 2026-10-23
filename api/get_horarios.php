<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");

require_once 'config.php';

$id_barbero = isset($_GET['barbero']) ? $_GET['barbero'] : null;
$fecha = isset($_GET['fecha']) ? $_GET['fecha'] : null;

if (!$id_barbero || !$fecha) {
    echo json_encode(["error" => "Faltan datos para buscar horarios."]);
    exit;
}

try {
    // Horarios estándar
    $horarios_posibles = [
        "10:00:00", "10:30:00", "11:00:00", "11:30:00",
        "12:00:00", "12:30:00", "13:00:00", "13:30:00",
        "14:00:00", "14:30:00", "15:00:00", "15:30:00",
        "16:00:00", "16:30:00", "17:00:00", "17:30:00",
        "18:00:00", "18:30:00", "19:00:00", "19:30:00"
    ];

    $stmt = $pdo->prepare("SELECT hora_inicio, hora_fin FROM {$prefix}citas WHERE barbero_id = ? AND fecha = ? AND estado != 'cancelada'");
    $stmt->execute([$id_barbero, $fecha]);
    $citas_ocupadas = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $resultado = []; // Aquí guardaremos TODAS las horas con su estado

    foreach ($horarios_posibles as $hora_evaluar) {
        $timestamp_evaluar = strtotime($hora_evaluar);
        $disponible = true;

        foreach ($citas_ocupadas as $cita) {
            $inicio_cita = strtotime($cita['hora_inicio']);
            $fin_cita = strtotime($cita['hora_fin']);

            // Si choca con una cita, la marcamos como NO disponible
            if ($timestamp_evaluar >= $inicio_cita && $timestamp_evaluar < $fin_cita) {
                $disponible = false;
                break; 
            }
        }

        // Agregamos el objeto a la lista
        $resultado[] = [
            "hora" => $hora_evaluar,
            "disponible" => $disponible
        ];
    }

    echo json_encode($resultado);

} catch (PDOException $e) {
    echo json_encode(["error" => "Error interno: " . $e->getMessage()]);
}
?>