<?php
/* ==========================================================
   Simple MySQL Database Viewer (Tables + PK/FK + Records)
   Save as: db_viewer.php
   ========================================================== */

/* ---------- CONFIG ---------- */
$dbHost = "localhost";
$dbUser = "root";
$dbPass = "";                 // change this
$dbName = "naap_mis_inventory";

$maxRowsPerTable = 50;        // limit rows shown per table
/* ---------------------------- */

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

function h($str) {
  return htmlspecialchars((string)$str, ENT_QUOTES, 'UTF-8');
}

function formatCellValue($value) {
  if ($value === null) return "<em>NULL</em>";

  // BIT(1) often returns as 1-byte binary string
  if (is_string($value) && strlen($value) === 1) {
    $ord = ord($value);
    if ($ord === 0 || $ord === 1) return (string)$ord;
  }

  if (is_string($value) && strlen($value) > 200) {
    return h(substr($value, 0, 200)) . "… <em>(" . strlen($value) . " chars)</em>";
  }

  return h($value);
}

try {
  $conn = new mysqli($dbHost, $dbUser, $dbPass, $dbName);
  $conn->set_charset("utf8mb4");

  // Fetch all tables
  $tables = [];
  $res = $conn->query("SHOW TABLES");
  while ($row = $res->fetch_array()) {
    $tables[] = $row[0];
  }

} catch (Throwable $e) {
  http_response_code(500);
  echo "<h1>Database connection error</h1>";
  echo "<pre>" . h($e->getMessage()) . "</pre>";
  exit;
}

?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>DB Viewer - <?php echo h($dbName); ?></title>
  <style>
    body { font-family: Arial, sans-serif; margin: 20px; background: #fafafa; color: #111; }
    h1 { margin-bottom: 6px; }
    .meta { color: #444; margin-bottom: 18px; }
    .table-card { background: #fff; border: 1px solid #ddd; border-radius: 10px; padding: 16px; margin: 14px 0; }
    .table-title { display:flex; align-items:center; justify-content:space-between; gap:10px; }
    .pill { font-size: 12px; padding: 4px 10px; border-radius: 999px; background: #eee; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; }
    th, td { border: 1px solid #ddd; padding: 8px; font-size: 13px; vertical-align: top; }
    th { background: #f2f2f2; text-align: left; }
    .small { font-size: 12px; color: #555; }
    .toggle { cursor:pointer; color:#0b5; text-decoration: underline; }

    .badge { font-size: 11px; padding: 2px 8px; border-radius: 999px; display:inline-block; margin-right:6px; }
    .badge-pk { background: #ffe6a6; border: 1px solid #e1b84a; }
    .badge-fk { background: #dff3ff; border: 1px solid #6ab4e6; }
    .badge-pkfk { background: #eadcff; border: 1px solid #8a63d2; }

    .row-pk td { background: #fff7da; }
    .row-fk td { background: #f0fbff; }
    .row-pkfk td { background: #f6efff; }

    .records-wrap { overflow:auto; max-height: 420px; border: 1px solid #eee; border-radius: 8px; }
    code { background:#f3f3f3; padding:2px 6px; border-radius:6px; }
    .warn { color:#b00; }
    .section { margin-top: 12px; }
    .fklist { margin: 6px 0 0; padding-left: 18px; }
  </style>
  <script>
    function toggle(id) {
      const el = document.getElementById(id);
      if (!el) return;
      el.style.display = (el.style.display === "none") ? "block" : "none";
    }
  </script>
</head>
<body>
  <h1>Database Viewer</h1>
  <div class="meta">
    Database: <code><?php echo h($dbName); ?></code>
    &nbsp;|&nbsp; Tables: <code><?php echo count($tables); ?></code>
    &nbsp;|&nbsp; Max rows/table: <code><?php echo (int)$maxRowsPerTable; ?></code>
  </div>

  <?php if (empty($tables)): ?>
    <p class="warn">No tables found in this database.</p>
  <?php endif; ?>

  <?php foreach ($tables as $i => $tableName): ?>
    <?php
      $escaped = $conn->real_escape_string($tableName);

      // Count records
      $count = 0;
      try {
        $cntRes = $conn->query("SELECT COUNT(*) AS c FROM `{$escaped}`");
        $count = (int)$cntRes->fetch_assoc()['c'];
      } catch (Throwable $e) {
        $count = 0;
      }

      // Columns
      $cols = [];
      $colRes = $conn->query("SHOW FULL COLUMNS FROM `{$escaped}`");
      while ($c = $colRes->fetch_assoc()) $cols[] = $c;

      // PRIMARY KEY columns
      $pkCols = [];
      $pkSql = "
        SELECT k.COLUMN_NAME
        FROM information_schema.TABLE_CONSTRAINTS t
        JOIN information_schema.KEY_COLUMN_USAGE k
          ON t.CONSTRAINT_NAME = k.CONSTRAINT_NAME
         AND t.TABLE_SCHEMA = k.TABLE_SCHEMA
         AND t.TABLE_NAME = k.TABLE_NAME
        WHERE t.CONSTRAINT_TYPE = 'PRIMARY KEY'
          AND t.TABLE_SCHEMA = ?
          AND t.TABLE_NAME = ?
        ORDER BY k.ORDINAL_POSITION
      ";
      $pkStmt = $conn->prepare($pkSql);
      $pkStmt->bind_param("ss", $dbName, $tableName);
      $pkStmt->execute();
      $pkRes = $pkStmt->get_result();
      while ($r = $pkRes->fetch_assoc()) $pkCols[] = $r['COLUMN_NAME'];
      $pkStmt->close();

      // FOREIGN KEY columns + reference
      $fkMap = []; // col => [ref_table, ref_col, constraint]
      $fkSql = "
        SELECT
          k.COLUMN_NAME,
          k.CONSTRAINT_NAME,
          k.REFERENCED_TABLE_NAME,
          k.REFERENCED_COLUMN_NAME
        FROM information_schema.KEY_COLUMN_USAGE k
        WHERE k.TABLE_SCHEMA = ?
          AND k.TABLE_NAME = ?
          AND k.REFERENCED_TABLE_NAME IS NOT NULL
        ORDER BY k.COLUMN_NAME
      ";
      $fkStmt = $conn->prepare($fkSql);
      $fkStmt->bind_param("ss", $dbName, $tableName);
      $fkStmt->execute();
      $fkRes = $fkStmt->get_result();
      while ($r = $fkRes->fetch_assoc()) {
        $fkMap[$r['COLUMN_NAME']] = [
          'ref_table' => $r['REFERENCED_TABLE_NAME'],
          'ref_col' => $r['REFERENCED_COLUMN_NAME'],
          'constraint' => $r['CONSTRAINT_NAME']
        ];
      }
      $fkStmt->close();

      // Fetch first N rows
      $rows = [];
      try {
        $dataRes = $conn->query("SELECT * FROM `{$escaped}` LIMIT " . (int)$maxRowsPerTable);
        while ($r = $dataRes->fetch_assoc()) $rows[] = $r;
      } catch (Throwable $e) {
        $rows = [];
      }

      $structId = "struct_" . $i;
      $recordsId = "records_" . $i;

      // Determine column order based on SHOW FULL COLUMNS
      $headers = array_map(fn($c) => $c['Field'], $cols);

      // Build FK summary list
      $fkSummary = [];
      foreach ($fkMap as $col => $info) {
        $fkSummary[] = "{$col} → {$info['ref_table']}.{$info['ref_col']}";
      }
    ?>

    <div class="table-card">
      <div class="table-title">
        <h2 style="margin:0"><?php echo h($tableName); ?></h2>
        <div class="pill"><?php echo $count; ?> record(s)</div>
      </div>

      <div class="small" style="margin-top:6px">
        <?php if (!empty($pkCols)): ?>
          <span class="badge badge-pk">PK</span>
          <span>Primary Key: <code><?php echo h(implode(", ", $pkCols)); ?></code></span>
        <?php else: ?>
          <span class="warn">No primary key detected.</span>
        <?php endif; ?>
      </div>

      <div class="small" style="margin-top:6px">
        <?php if (!empty($fkSummary)): ?>
          <span class="badge badge-fk">FK</span>
          Foreign Keys:
          <ul class="fklist">
            <?php foreach ($fkSummary as $line): ?>
              <li><code><?php echo h($line); ?></code></li>
            <?php endforeach; ?>
          </ul>
        <?php else: ?>
          <span class="small"><em>No foreign keys for this table.</em></span>
        <?php endif; ?>
      </div>

      <div class="small" style="margin-top:8px">
        <span class="toggle" onclick="toggle('<?php echo $structId; ?>')">Toggle Structure</span>
        &nbsp;|&nbsp;
        <span class="toggle" onclick="toggle('<?php echo $recordsId; ?>')">Toggle Records</span>
        &nbsp;|&nbsp;
        Legend:
        <span class="badge badge-pk">PK</span>
        <span class="badge badge-fk">FK</span>
        <span class="badge badge-pkfk">PK+FK</span>
      </div>

      <!-- STRUCTURE -->
      <div class="section" id="<?php echo $structId; ?>">
        <h3 style="margin:10px 0 6px">Structure (Columns)</h3>
        <table>
          <thead>
            <tr>
              <th>Key</th>
              <th>Field</th>
              <th>Type</th>
              <th>Null</th>
              <th>Default</th>
              <th>Extra</th>
              <th>Foreign Key Reference</th>
            </tr>
          </thead>
          <tbody>
            <?php foreach ($cols as $c): ?>
              <?php
                $field = $c['Field'];
                $isPk = in_array($field, $pkCols, true);
                $isFk = array_key_exists($field, $fkMap);
                $rowClass = $isPk && $isFk ? "row-pkfk" : ($isPk ? "row-pk" : ($isFk ? "row-fk" : ""));
                $keyLabel = $isPk && $isFk ? "PK+FK" : ($isPk ? "PK" : ($isFk ? "FK" : ""));
                $refText = "";
                if ($isFk) {
                  $refText = $fkMap[$field]['ref_table'] . "." . $fkMap[$field]['ref_col']
                           . " (" . $fkMap[$field]['constraint'] . ")";
                }
              ?>
              <tr class="<?php echo $rowClass; ?>">
                <td>
                  <?php if ($keyLabel === "PK"): ?>
                    <span class="badge badge-pk">PK</span>
                  <?php elseif ($keyLabel === "FK"): ?>
                    <span class="badge badge-fk">FK</span>
                  <?php elseif ($keyLabel === "PK+FK"): ?>
                    <span class="badge badge-pkfk">PK+FK</span>
                  <?php else: ?>
                    <span class="small">—</span>
                  <?php endif; ?>
                </td>
                <td><?php echo h($field); ?></td>
                <td><?php echo h($c['Type']); ?></td>
                <td><?php echo h($c['Null']); ?></td>
                <td><?php echo h($c['Default']); ?></td>
                <td><?php echo h($c['Extra']); ?></td>
                <td><?php echo h($refText); ?></td>
              </tr>
            <?php endforeach; ?>
          </tbody>
        </table>
      </div>

      <!-- RECORDS -->
      <div class="section" id="<?php echo $recordsId; ?>">
        <h3 style="margin:10px 0 6px">Records (First <?php echo (int)$maxRowsPerTable; ?>)</h3>

        <?php if (empty($rows)): ?>
          <p class="small"><em>No rows found (or table is empty).</em></p>
        <?php else: ?>
          <div class="records-wrap">
            <table>
              <thead>
                <tr>
                  <?php foreach ($headers as $hcol): ?>
                    <th><?php echo h($hcol); ?></th>
                  <?php endforeach; ?>
                </tr>
              </thead>
              <tbody>
                <?php foreach ($rows as $r): ?>
                  <tr>
                    <?php foreach ($headers as $hcol): ?>
                      <td><?php echo formatCellValue($r[$hcol] ?? null); ?></td>
                    <?php endforeach; ?>
                  </tr>
                <?php endforeach; ?>
              </tbody>
            </table>
          </div>
        <?php endif; ?>
      </div>

    </div>
  <?php endforeach; ?>

</body>
</html>