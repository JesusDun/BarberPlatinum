<?php
require_once __DIR__ . "/funciones_administrador.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    admin_json_response(["error" => "Método no permitido."], 405);
}

admin_require_csrf();
$data = json_decode(file_get_contents("php://input"), true);
if (!is_array($data) || !admin_setup_is_allowed(isset($data["setupKey"]) ? $data["setupKey"] : "")) {
    admin_json_response(["error" => "La configuración inicial solo se permite desde localhost o con la clave de configuración."], 403);
}

$username = isset($data["username"]) && is_string($data["username"]) ? trim($data["username"]) : "";
$email = isset($data["email"]) && is_string($data["email"]) ? trim($data["email"]) : "";
$password = isset($data["password"]) && is_string($data["password"]) ? $data["password"] : "";

if (!preg_match('/^[a-zA-Z0-9_.-]{3,50}$/', $username)) {
    admin_json_response(["error" => "El usuario debe tener entre 3 y 50 caracteres: letras, números, punto, guion o guion bajo."], 400);
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) {
    admin_json_response(["error" => "Escribe un correo válido."], 400);
}
if (strlen($password) < 10 || strlen($password) > 4096) {
    admin_json_response(["error" => "La contraseña debe tener al menos 10 caracteres."], 400);
}

try {
    $pdo->beginTransaction();
    $existingUser = $pdo->query("SELECT id FROM {$prefix}usuarios LIMIT 1 FOR UPDATE")->fetchColumn();
    if ($existingUser !== false) {
        $pdo->rollBack();
        admin_json_response(["error" => "La cuenta inicial ya fue creada. El registro está cerrado."], 409);
    }

    $stmt = $pdo->prepare(
        "INSERT INTO {$prefix}usuarios (usuario, correo, password_hash) VALUES (:usuario, :correo, :password_hash)"
    );
    $stmt->execute([
        ":usuario" => $username,
        ":correo" => $email,
        ":password_hash" => password_hash($password, PASSWORD_DEFAULT)
    ]);
    $pdo->commit();
    admin_json_response(["message" => "Cuenta creada. Ya puedes iniciar sesión."]);
} catch (PDOException $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log("Error creando la cuenta inicial del panel: " . $error->getMessage());
    admin_json_response(["error" => "No se pudo crear la cuenta. Comprueba que el usuario y correo no estén registrados."], 409);
}
