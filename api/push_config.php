<?php
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    header("Allow: GET");
    echo json_encode(["error" => "Método no permitido."]);
    exit;
}

$publicKey = getenv('PUSH_VAPID_PUBLIC_KEY') ?: '';

echo json_encode([
    "public_key" => $publicKey !== '' ? $publicKey : null,
    "configured" => $publicKey !== ''
]);
?>
