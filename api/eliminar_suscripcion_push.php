<?php
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    header("Allow: POST");
    echo json_encode(["error" => "Método no permitido."]);
    exit;
}

require_once __DIR__ . "/conexion_bd.php";

$data = json_decode(file_get_contents("php://input"), true);
$endpoint = is_array($data) && isset($data['endpoint']) && is_string($data['endpoint'])
    ? trim($data['endpoint'])
    : '';
$endpointParts = parse_url($endpoint);

if (!is_array($data) || !$endpointParts || empty($endpointParts['scheme']) ||
    strtolower($endpointParts['scheme']) !== 'https' || empty($endpointParts['host']) ||
    strlen($endpoint) > 2048) {
    http_response_code(400);
    echo json_encode(["error" => "La suscripción no es válida."]);
    exit;
}

try {
    $stmt = $pdo->prepare("DELETE FROM {$prefix}push_subscriptions WHERE endpoint_hash = ?");
    $stmt->execute([hash('sha256', $endpoint)]);
    echo json_encode(["mensaje" => "Suscripción retirada correctamente."]);
} catch (PDOException $e) {
    error_log("Error retirando suscripción push: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["error" => "No se pudo retirar la suscripción."]);
}
?>
