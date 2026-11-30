<?php
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    header("Allow: POST");
    echo json_encode(["error" => "Método no permitido."]);
    exit;
}

if (isset($_SERVER['CONTENT_LENGTH']) && (int) $_SERVER['CONTENT_LENGTH'] > 16384) {
    http_response_code(413);
    echo json_encode(["error" => "La solicitud es demasiado grande."]);
    exit;
}

require_once __DIR__ . "/conexion_bd.php";

$data = json_decode(file_get_contents("php://input"), true);
$telefonoRaw = is_array($data) && isset($data['telefono_cliente']) && is_string($data['telefono_cliente'])
    ? $data['telefono_cliente']
    : '';
$telefono = preg_replace('/\D+/', '', $telefonoRaw);
$suscripcion = isset($data['suscripcion']) && is_array($data['suscripcion']) ? $data['suscripcion'] : [];
$endpoint = isset($suscripcion['endpoint']) && is_string($suscripcion['endpoint'])
    ? trim($suscripcion['endpoint'])
    : '';
$keys = isset($suscripcion['keys']) && is_array($suscripcion['keys']) ? $suscripcion['keys'] : [];
$p256dh = isset($keys['p256dh']) && is_string($keys['p256dh']) ? $keys['p256dh'] : '';
$auth = isset($keys['auth']) && is_string($keys['auth']) ? $keys['auth'] : '';
$endpointParts = parse_url($endpoint);

if (!is_array($data) || empty($data['consentimiento']) || strlen($telefono) < 10 || strlen($telefono) > 15 ||
    !$endpointParts || empty($endpointParts['scheme']) || strtolower($endpointParts['scheme']) !== 'https' ||
    empty($endpointParts['host']) || strlen($endpoint) > 2048 ||
    !preg_match('/^[A-Za-z0-9_-]+$/', $p256dh) || !preg_match('/^[A-Za-z0-9_-]+$/', $auth)) {
    http_response_code(400);
    echo json_encode(["error" => "Los datos de consentimiento o suscripción no son válidos."]);
    exit;
}

try {
    $endpointHash = hash('sha256', $endpoint);
    $query = "INSERT INTO {$prefix}push_subscriptions
              (endpoint_hash, endpoint, telefono_cliente, p256dh, auth_token, consent_at)
              VALUES (:endpoint_hash, :endpoint, :telefono_cliente, :p256dh, :auth_token, NOW())
              ON DUPLICATE KEY UPDATE
                  endpoint = VALUES(endpoint),
                  telefono_cliente = VALUES(telefono_cliente),
                  p256dh = VALUES(p256dh),
                  auth_token = VALUES(auth_token),
                  consent_at = NOW(),
                  updated_at = NOW()";
    $stmt = $pdo->prepare($query);
    $stmt->execute([
        ':endpoint_hash' => $endpointHash,
        ':endpoint' => $endpoint,
        ':telefono_cliente' => $telefono,
        ':p256dh' => $p256dh,
        ':auth_token' => $auth
    ]);

    echo json_encode(["mensaje" => "Suscripción guardada correctamente."]);
} catch (PDOException $e) {
    error_log("Error guardando suscripción push: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["error" => "No se pudo guardar la suscripción."]);
}
?>
