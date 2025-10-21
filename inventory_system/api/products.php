<?php
// api/products.php

require_once 'config.php';

require_auth(); // Protect this endpoint

/**
 * Validates product data from the request body.
 * @param object $data The decoded JSON data.
 * @return array An array of validation error messages.
 */
function validate_product_data(array $data, bool $isUpdate = false): array {
    $errors = [];
    if (empty(trim($data['name'] ?? ''))) $errors[] = 'Product name is required.';
    if (!isset($data['price']) || !is_numeric($data['price']) || $data['price'] < 0) $errors[] = 'A valid, non-negative price is required.';
    if (!isset($data['stock_quantity']) || !is_numeric($data['stock_quantity']) || $data['stock_quantity'] < 0 || floor($data['stock_quantity']) != $data['stock_quantity']) $errors[] = 'A valid, non-negative integer for stock quantity is required.';
    return $errors;
}
/**
 * Handles the file upload process for a product image.
 * @return string|null The new image path on success, null otherwise.
 *                     This function will exit with a 500 error if the file move fails.
 *                     It's designed to be called when an image is *expected* to be uploaded.
 *                     For optional uploads/updates, the caller should handle the null return.
 *                     For this implementation, it will return null if no file is provided or on error.
 */
function handle_product_image_upload(): ?string {
    if (isset($_FILES['image']) && $_FILES['image']['error'] === UPLOAD_ERR_OK) {
        $upload_dir = '../uploads/';
        if (!is_dir($upload_dir)) {
            mkdir($upload_dir, 0777, true);
        }
        $file_name = uniqid() . '-' . basename($_FILES['image']['name']);
        $target_file = $upload_dir . $file_name;

        if (move_uploaded_file($_FILES['image']['tmp_name'], $target_file)) {
            return 'uploads/' . $file_name;
        } else {
            error_log('Failed to move uploaded file: ' . $_FILES['image']['name']);
        }
    }
    return null; // No image uploaded
}

$method = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? (int)$_GET['id'] : null;
$sortBy = isset($_GET['sortBy']) ? $_GET['sortBy'] : 'name'; // Default sort
$sortOrder = isset($_GET['sortOrder']) ? strtoupper($_GET['sortOrder']) : 'ASC'; // Default order
$search = isset($_GET['search']) ? trim($_GET['search']) : null;
$categoryIdFilter = isset($_GET['category']) && $_GET['category'] !== '' ? (int)$_GET['category'] : null;
$page = isset($_GET['page']) ? (int)$_GET['page'] : 1;
$limit = 10; // Items per page

try {
    switch ($method) {
        case 'GET':
            if ($id) {
                // Get a single product
                $stmt = $pdo->prepare("SELECT p.*, c.name AS category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = ?");
                $stmt->execute([$id]);
                $product = $stmt->fetch();
                if ($product) {
                    send_json_response(200, $product);
                } else {
                    send_json_response(404, ['message' => 'Product not found.']);
                }
            } else {
                // --- Start building the query ---
                $baseSql = "FROM products p LEFT JOIN categories c ON p.category_id = c.id";
                $whereClauses = [];
                $queryParams = [];
                
                if ($search) {
                    $whereClauses[] = "p.name LIKE ?";
                    $queryParams[] = "%{$search}%";
                }

                if ($categoryIdFilter) {
                    $whereClauses[] = "p.category_id = ?";
                    $queryParams[] = $categoryIdFilter;
                }

                $whereSql = '';
                if (!empty($whereClauses)) {
                    $whereSql = " WHERE " . implode(" AND ", $whereClauses);
                }

                // 1. Get total count for pagination
                $countSql = "SELECT COUNT(p.id) as total " . $baseSql . $whereSql;
                $countStmt = $pdo->prepare($countSql);
                $countStmt->execute($queryParams);
                $totalItems = $countStmt->fetchColumn();

                // 2. Get paginated data
                $dataSql = "SELECT p.*, c.name AS category_name " . $baseSql . $whereSql;

                // --- Sorting ---
                // Whitelist columns for sorting to prevent SQL injection
                $allowedSortColumns = ['id', 'name', 'price', 'stock_quantity'];
                if (!in_array($sortBy, $allowedSortColumns)) {
                    $sortBy = 'name'; // Default to a safe column
                }

                // Whitelist sort order
                if ($sortOrder !== 'ASC' && $sortOrder !== 'DESC') {
                    $sortOrder = 'ASC';
                }

                $dataSql .= " ORDER BY p.{$sortBy} {$sortOrder}";

                // --- Pagination ---
                $offset = ($page - 1) * $limit;
                $dataSql .= " LIMIT ? OFFSET ?";
                
                $dataStmt = $pdo->prepare($dataSql);
                
                // Bind the WHERE clause parameters (which are strings or ints)
                foreach ($queryParams as $key => $value) {
                    $dataStmt->bindValue($key + 1, $value);
                }
                
                // Bind the LIMIT and OFFSET parameters as integers
                $dataStmt->bindValue(count($queryParams) + 1, $limit, PDO::PARAM_INT);
                $dataStmt->bindValue(count($queryParams) + 2, $offset, PDO::PARAM_INT);
                
                $dataStmt->execute();
                $products = $dataStmt->fetchAll();

                send_json_response(200, ['total' => (int)$totalItems, 'page' => $page, 'limit' => $limit, 'data' => $products]);
            }
            break;

        case 'POST':
            $data = $_POST; // For multipart/form-data
            $image_file = $_FILES['image'] ?? null;

            $validation_errors = validate_product_data($data, (bool)$id);
            if (!empty($validation_errors)) {
                send_json_response(400, ['message' => implode(' ', $validation_errors)]);
            }

            $categoryId = !empty($data['category_id']) ? (int)$data['category_id'] : null;
            $productName = $data['name'];
            $productDescription = $data['description'] ?? null;
            $productPrice = $data['price'];
            $productStock = $data['stock_quantity'];

            if ($id) { // UPDATE existing product
                // Fetch current product to get existing image path
                $stmt = $pdo->prepare("SELECT name, image_path FROM products WHERE id = ?");
                $stmt->execute([$id]);
                $currentProduct = $stmt->fetch();
                $existingImagePath = $currentProduct['image_path'] ?? null;

                $newImagePath = $existingImagePath; // Assume existing image is kept by default

                // Handle image upload/replacement
                if ($image_file && $image_file['error'] === UPLOAD_ERR_OK) {
                    // Delete old image if a new one is uploaded
                    if ($existingImagePath && file_exists('../' . $existingImagePath)) {
                        unlink('../' . $existingImagePath);
                    }
                    $newImagePath = handle_product_image_upload();
                } else if (isset($data['remove_image']) && $data['remove_image'] === 'true') {
                    // Explicitly remove image
                    if ($existingImagePath && file_exists('../' . $existingImagePath)) {
                        unlink('../' . $existingImagePath);
                    }
                    $newImagePath = null;
                }
                // If no new image and not explicitly removed, $newImagePath remains $existingImagePath

                $sql = "UPDATE products SET name = ?, description = ?, price = ?, stock_quantity = ?, image_path = ?, category_id = ? WHERE id = ?";
                $stmt = $pdo->prepare($sql);
                $stmt->execute([$productName, $productDescription, $productPrice, $productStock, $newImagePath, $categoryId, $id]);

                if ($stmt->rowCount() > 0) {
                    log_activity($pdo, 'Updated Product', "Product '{$productName}' (ID: $id) was updated.");
                    send_json_response(200, ['message' => 'Product updated successfully.']);
                } else {
                    send_json_response(200, ['message' => 'Product data is the same, no update performed.']);
                }

            } else { // CREATE new product
                $image_path = handle_product_image_upload();

                $sql = "INSERT INTO products (name, description, price, stock_quantity, image_path, category_id) VALUES (?, ?, ?, ?, ?, ?)";
                $stmt = $pdo->prepare($sql);
                $stmt->execute([$productName, $productDescription, $productPrice, $productStock, $image_path, $categoryId]);

                $newProductId = $pdo->lastInsertId();
                log_activity($pdo, 'Created Product', "Product '{$productName}' (ID: $newProductId) was created.");
                send_json_response(201, ['message' => 'Product created successfully.', 'id' => $newProductId]);
            }
            break;

        case 'PUT':
            // PUT is not used for products as POST handles both create and update with FormData.
            send_json_response(405, ['message' => 'Method Not Allowed. Use POST for product creation/updates.']);
            break;
            
        case 'PATCH':
            if (!$id) {
                send_json_response(400, ['message' => 'Product ID is required for update.']);
            }

            $data = json_decode(file_get_contents('php://input'));

            if (!isset($data->stock_quantity) || !is_numeric($data->stock_quantity) || $data->stock_quantity < 0 || floor($data->stock_quantity) != $data->stock_quantity) {
                send_json_response(400, ['message' => 'A valid, non-negative integer for stock quantity is required.']);
            }

            $sql = "UPDATE products SET stock_quantity = ? WHERE id = ?";
            $stmt = $pdo->prepare($sql);
            $stmt->execute([(int)$data->stock_quantity, $id]);

            if ($stmt->rowCount() > 0) {
                send_json_response(200, ['message' => 'Stock quantity updated successfully.']);
            } else {
                send_json_response(404, ['message' => 'Product not found or stock quantity is already the same.']);
            }
            break;
            
        case 'DELETE':
            if (!$id) {
                send_json_response(400, ['message' => 'Product ID is required for deletion.']);
            }

            // First, get the image path to delete the file
            $stmt = $pdo->prepare("SELECT name, image_path FROM products WHERE id = ?");
            $stmt->execute([$id]);
            $productToDelete = $stmt->fetch();

            if (!$productToDelete) {
                send_json_response(404, ['message' => 'Product not found.']);
            }

            // Delete the image file if it exists
            if ($productToDelete['image_path'] && file_exists('../' . $productToDelete['image_path'])) {
                unlink('../' . $productToDelete['image_path']);
            }

            $stmt = $pdo->prepare("DELETE FROM products WHERE id = ?");
            $stmt->execute([$id]);

            if ($stmt->rowCount() > 0) {
                log_activity($pdo, 'Deleted Product', "Product '{$productToDelete['name']}' (ID: $id) was deleted.");
                send_json_response(200, ['message' => 'Product deleted successfully.']);
            } else {
                send_json_response(404, ['message' => 'Product not found.']);
            }
            break;

        default:
            send_json_response(405, ['message' => 'Method Not Allowed']);
            break;
    }
} catch (PDOException $e) {
    // In a production environment, you might want to log the detailed error
    // and show a more generic message to the user.
    send_json_response(500, ['message' => 'Database error.']);
}
?>