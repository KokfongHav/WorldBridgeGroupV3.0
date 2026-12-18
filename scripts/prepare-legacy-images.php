<?php
/**
 * Makes web-sized copies of the old site's news and certificate images for importing.
 * The originals are never changed.
 *
 *   php -d extension=gd -d extension=exif scripts/prepare-legacy-images.php <old-site-folder> [out-folder]
 *
 * <old-site-folder> is the old project root (it contains public/assets/Images/News and .../Certificates).
 * Output goes to legacy-import/images/{News,Certificates}/ plus legacy-import/images/manifest.json.
 * Re-running only processes images that changed.
 */
declare(strict_types=1);

ini_set('memory_limit', '-1');

const RULES = [
    'News' => ['max' => 2000, 'quality' => 82],
    'Certificates' => ['max' => 2400, 'quality' => 88], // certificates have small text
];
const KEEP_IF_UNDER = 1_500_000;   // bytes: small enough to copy unchanged (when not too large in pixels)
const MAX_OUTPUT = 4_500_000;      // bytes: stay safely under the dashboard's 5 MB upload limit

if (!extension_loaded('gd')) {
    fwrite(STDERR, "The GD extension is needed: run with  php -d extension=gd -d extension=exif ...\n");
    exit(1);
}
$src = rtrim($argv[1] ?? '', '/\\');
$out = rtrim($argv[2] ?? dirname(__DIR__) . '/legacy-import/images', '/\\');
if (!is_dir("$src/public/assets/Images/News")) {
    fwrite(STDERR, "Usage: php scripts/prepare-legacy-images.php <old-site-folder> [out-folder]\n");
    exit(1);
}

$manifestFile = "$out/manifest.json";
$manifest = is_file($manifestFile) ? json_decode((string) file_get_contents($manifestFile), true) : [];
$stats = ['kept' => 0, 'resized' => 0, 'converted' => 0, 'skipped' => 0, 'failed' => 0, 'bytesIn' => 0, 'bytesOut' => 0];

foreach (RULES as $folder => $rule) {
    $inDir = "$src/public/assets/Images/$folder";
    $outDir = "$out/$folder";
    if (!is_dir($outDir)) {
        mkdir($outDir, 0777, true);
    }
    $files = array_values(array_filter(scandir($inDir), fn($f) => preg_match('/\.(jpe?g|png)$/i', $f)));
    foreach ($files as $i => $name) {
        $key = "$folder/$name";
        $in = "$inDir/$name";
        $stats['bytesIn'] += filesize($in);
        $prev = $manifest[$key] ?? null;
        if ($prev && is_file("$out/{$prev['file']}") && ($prev['srcMtime'] ?? 0) === filemtime($in) && ($prev['srcSize'] ?? 0) === filesize($in)) {
            $stats['skipped']++;
            $stats['bytesOut'] += filesize("$out/{$prev['file']}");
            continue;
        }
        fwrite(STDOUT, sprintf("\r%-13s %3d/%d  %-60s", $folder, $i + 1, count($files), substr($name, 0, 60)));
        try {
            $entry = process($in, $outDir, $folder, $name, $rule);
        } catch (Throwable $e) {
            $stats['failed']++;
            fwrite(STDERR, "\n  FAILED $key: {$e->getMessage()}\n");
            continue;
        }
        $entry += ['srcMtime' => filemtime($in), 'srcSize' => filesize($in)];
        $manifest[$key] = $entry;
        $stats[$entry['action']]++;
        $stats['bytesOut'] += $entry['bytes'];
    }
}
file_put_contents($manifestFile, json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));

$mb = fn($b) => number_format($b / 1048576, 1) . ' MB';
$largest = max(array_map(fn($e) => $e['bytes'], $manifest));
echo "\n\nDone. kept as-is: {$stats['kept']}, resized: {$stats['resized']}, converted PNG→JPG: {$stats['converted']}, unchanged since last run: {$stats['skipped']}, failed: {$stats['failed']}\n";
echo "Originals: {$mb($stats['bytesIn'])} → web copies: {$mb($stats['bytesOut'])}. Largest web copy: {$mb($largest)}\n";
echo "Output: $out\n";
exit($stats['failed'] ? 1 : 0);

/** Returns the manifest entry for one image. */
function process(string $in, string $outDir, string $folder, string $name, array $rule): array
{
    $info = @getimagesize($in);
    if ($info === false) {
        throw new RuntimeException('not a readable image');
    }
    [$w, $h, $type] = $info;
    $isJpeg = $type === IMAGETYPE_JPEG;
    $orientation = 1;
    if ($isJpeg && function_exists('exif_read_data')) {
        $exif = @exif_read_data($in);
        $orientation = (int) ($exif['Orientation'] ?? 1);
    }

    // Already web-friendly: copy unchanged.
    if (max($w, $h) <= $rule['max'] && filesize($in) <= KEEP_IF_UNDER && $orientation === 1) {
        copy($in, "$outDir/$name");
        return ['file' => "$folder/$name", 'action' => 'kept', 'width' => $w, 'height' => $h, 'bytes' => filesize($in)];
    }

    $img = $isJpeg ? imagecreatefromjpeg($in) : ($type === IMAGETYPE_PNG ? imagecreatefrompng($in) : false);
    if (!$img) {
        throw new RuntimeException('unsupported image type');
    }
    // Apply the camera's rotation so photos aren't sideways once the EXIF data is gone.
    $img = match ($orientation) {
        3 => imagerotate($img, 180, 0),
        6 => imagerotate($img, -90, 0),
        8 => imagerotate($img, 90, 0),
        default => $img,
    };
    $w = imagesx($img);
    $h = imagesy($img);
    $scale = min(1, $rule['max'] / max($w, $h));
    if ($scale < 1) {
        $nw = (int) round($w * $scale);
        $nh = (int) round($h * $scale);
        $dst = imagecreatetruecolor($nw, $nh);
        if (!$isJpeg) {
            imagealphablending($dst, false);
            imagesavealpha($dst, true);
        }
        imagecopyresampled($dst, $img, 0, 0, 0, 0, $nw, $nh, $w, $h);
        imagedestroy($img);
        $img = $dst;
        [$w, $h] = [$nw, $nh];
    }

    $base = pathinfo($name, PATHINFO_FILENAME);
    if ($isJpeg) {
        $file = "$folder/$name";
        imagejpeg($img, "$outDir/$name", $rule['quality']);
        $action = 'resized';
    } else {
        imagepng($img, "$outDir/$base.png", 9);
        $file = "$folder/$base.png";
        $action = 'resized';
        // Some scanned PNGs stay huge; a high-quality JPEG on white looks the same and is far smaller.
        if (filesize("$outDir/$base.png") > MAX_OUTPUT) {
            unlink("$outDir/$base.png");
            $flat = imagecreatetruecolor($w, $h);
            imagefill($flat, 0, 0, imagecolorallocate($flat, 255, 255, 255));
            imagecopy($flat, $img, 0, 0, 0, 0, $w, $h);
            imagejpeg($flat, "$outDir/$base.jpg", $rule['quality']);
            imagedestroy($flat);
            $file = "$folder/$base.jpg";
            $action = 'converted';
        }
    }
    imagedestroy($img);
    $bytes = filesize(dirname($outDir) . "/$file");
    if ($bytes > MAX_OUTPUT) {
        throw new RuntimeException('still larger than 4.5 MB after resizing');
    }
    return ['file' => $file, 'action' => $action, 'width' => $w, 'height' => $h, 'bytes' => $bytes];
}
