<?php
require_once 'config.php';

// This endpoint is public, so no auth check needed.

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    send_json_response(405, ['message' => 'Method Not Allowed']);
}

$data = json_decode(file_get_contents("php://input"));

if (!isset($data->name) || !isset($data->username) || !isset($data->password)) {
    send_json_response(400, ['message' => 'Full name, username, and password are required.']);
}

$name = trim($data->name);
$username = trim($data->username);
$password = $data->password;

if (empty($name)) {
    send_json_response(400, ['message' => 'Full name cannot be empty.']);
}
if (strlen($username) < 3) {
    send_json_response(400, ['message' => 'Username must be at least 3 characters long.']);
}
if (strlen($password) < 6) {
    send_json_response(400, ['message' => 'Password must be at least 6 characters long.']);
}

// Check if username already exists
$stmt = $pdo->prepare("SELECT id FROM users WHERE username = ?");
$stmt->execute([$username]);
if ($stmt->fetch()) {
    send_json_response(409, ['message' => 'Username already taken.']);
}

// Hash the password
$hashed_password = password_hash($password, PASSWORD_DEFAULT);

// Insert the new user
$stmt = $pdo->prepare("INSERT INTO users (name, username, password) VALUES (?, ?, ?)");
if ($stmt->execute([$name, $username, $hashed_password])) {
    send_json_response(201, ['message' => 'User registered successfully.']);
} else {
    send_json_response(500, ['message' => 'Failed to register user.']);
}
?>