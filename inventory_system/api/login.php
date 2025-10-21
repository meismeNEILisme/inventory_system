<?php
require_once 'config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    send_json_response(405, ['message' => 'Method Not Allowed']);
}

$data = json_decode(file_get_contents("php://input"));

if (!isset($data->username) || !isset($data->password)) {
    send_json_response(400, ['message' => 'Username and password are required.']);
}

$username = $data->username;
$password = $data->password;

$stmt = $pdo->prepare("SELECT * FROM users WHERE username = ?");
$stmt->execute([$username]);
$user = $stmt->fetch();

if ($user && password_verify($password, $user['password'])) {
    // Password is correct, start a session
    $_SESSION['user_id'] = $user['id'];
    $_SESSION['username'] = $user['username'];
    
    send_json_response(200, [
        'message' => 'Login successful.',
        'username' => $user['username']
    ]);
} else {
    // Invalid credentials
    send_json_response(401, ['message' => 'Invalid username or password.']);
}
?>