<?php
/**
 * Plugin Name:       בין השמשות — סגירת האתר בשבת ובחג
 * Plugin URI:        https://github.com/esterlusti/bein-hashmashot
 * Description:       סוגר את האתר בשבת ובחגים לפי הזמנים בישראל: מסך סגירה לגולשים, וקוד 503 לכל בקשה בזמן הסגירה. Closes the site on Shabbat and Jewish festivals, by the times in Israel.
 * Version:           0.1.2
 * Requires at least: 5.8
 * Requires PHP:      7.4
 * Author:            bein-hashmashot contributors
 * License:           MIT
 * License URI:       https://opensource.org/licenses/MIT
 * Text Domain:       bein-hashmashot
 */

if (!defined('ABSPATH')) {
    exit;
}

define('BEIN_HASHMASHOT_VERSION', '0.1.2');
define('BEIN_HASHMASHOT_OPTION', 'bein_hashmashot_options');

require_once __DIR__ . '/includes/class-calc.php';

/** Saved settings merged over the defaults. */
function bein_hashmashot_options(): array
{
    $defaults = [
        'enabled' => true,
        'city' => 'jerusalem',
        'close_before' => 60,
        'open_after' => 75,
        'holidays' => true,
        'site_name' => get_bloginfo('name'),
        'title' => '',
        'message' => '',
        'server_block' => true,
        'exclude' => '',
        'fonts' => true,
    ];
    $saved = get_option(BEIN_HASHMASHOT_OPTION, []);
    return array_merge($defaults, is_array($saved) ? $saved : []);
}

function bein_hashmashot_calc(array $o): Bein_Hashmashot_Calc
{
    return new Bein_Hashmashot_Calc([
        'city' => $o['city'],
        'close_before' => $o['close_before'],
        'open_after' => $o['open_after'],
        'holidays' => (bool) $o['holidays'],
    ]);
}

/** The options for the browser script, as the JavaScript library names them. */
function bein_hashmashot_browser_config(array $o): array
{
    $config = [
        'city' => $o['city'],
        'closeBeforeSunset' => (int) $o['close_before'],
        'openAfterSunset' => (int) $o['open_after'],
        'holidays' => (bool) $o['holidays'],
        'siteName' => (string) $o['site_name'],
        'fonts' => (bool) $o['fonts'],
    ];
    if ($o['title'] !== '') {
        $config['title'] = (string) $o['title'];
    }
    if ($o['message'] !== '') {
        $config['message'] = (string) $o['message'];
    }
    return $config;
}

/**
 * The browser script: the settings as a global first (caching and minifying
 * plugins may move or merge script tags and drop their data- attributes), then
 * the script itself, served from the plugin so it checks the time against this
 * site's own server.
 */
function bein_hashmashot_script_tags(array $o): string
{
    $src = plugins_url('assets/bein-hashmashot.js', __FILE__) . '?ver=' . BEIN_HASHMASHOT_VERSION;
    return '<script data-no-optimize="1" data-cfasync="false">window.BeinHashmashotConfig = '
        . wp_json_encode(bein_hashmashot_browser_config($o), JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP)
        . ";</script>\n"
        . '<script src="' . esc_url($src) . '" data-no-optimize="1" data-cfasync="false"></script>' . "\n";
}

add_action('wp_head', function () {
    $o = bein_hashmashot_options();
    if (!$o['enabled']) {
        return;
    }
    echo bein_hashmashot_script_tags($o); // phpcs:ignore WordPress.Security.EscapeOutput -- built from escaped parts
}, 1);

/** Paths that always stay open: crawler files, sitemaps, cron and the ones in the settings. */
function bein_hashmashot_is_excluded(string $path, array $o): bool
{
    $paths = ['/robots.txt', '/.well-known/', '/wp-sitemap', '/sitemap', '/wp-cron.php', '/favicon.ico'];
    foreach (preg_split('/\R/', (string) $o['exclude']) as $line) {
        $line = trim($line);
        if ($line !== '') {
            $paths[] = $line[0] === '/' ? $line : '/' . $line;
        }
    }
    foreach ($paths as $p) {
        if (strpos($path, $p) === 0) {
            return true;
        }
    }
    return false;
}

/** Block the request with 503 during a closure. */
add_action('init', function () {
    $o = bein_hashmashot_options();
    if (!$o['enabled'] || !$o['server_block']) {
        return;
    }
    if ((defined('WP_CLI') && WP_CLI) || wp_doing_cron()) {
        return;
    }
    // The site owner can always log in and work in the dashboard.
    if (isset($GLOBALS['pagenow']) && $GLOBALS['pagenow'] === 'wp-login.php') {
        return;
    }
    $is_admin_user = current_user_can('manage_options');
    if ((is_admin() || wp_doing_ajax() || bein_hashmashot_is_rest()) && $is_admin_user) {
        return;
    }
    // Dashboard screens (not admin-ajax / admin-post, which visitors' forms use):
    // a logged-out visitor is sent to the login page by WordPress itself.
    $admin_screen = is_admin() && !wp_doing_ajax() && ($GLOBALS['pagenow'] ?? '') !== 'admin-post.php';
    if ($admin_screen && !is_user_logged_in()) {
        return;
    }
    $path = (string) wp_parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
    // WordPress in a subfolder (example.com/blog/): match paths from the site's root.
    $home = rtrim((string) wp_parse_url(home_url('/'), PHP_URL_PATH), '/');
    if ($home !== '' && strpos($path, $home . '/') === 0) {
        $path = substr($path, strlen($home));
    }
    if (bein_hashmashot_is_excluded($path, $o)) {
        return;
    }

    try {
        // The time can be set for testing: add_filter('bein_hashmashot_now', fn () => <epoch ms>);
        $status = bein_hashmashot_calc($o)->status(apply_filters('bein_hashmashot_now', null));
    } catch (Exception $e) {
        return; // bad settings: never close the site by mistake
    }
    // Admins can see the server's closed page on any day.
    $preview = $is_admin_user && isset($_GET['bein-hashmashot-server-preview']);
    if (!$status['closed'] && !($preview && $status['nextClosure'])) {
        return;
    }
    $closure = $status['closed'] ? $status : $status['nextClosure'];
    bein_hashmashot_send_closed($closure, $o);
}, 0);

function bein_hashmashot_is_rest(): bool
{
    $uri = $_SERVER['REQUEST_URI'] ?? '';
    return strpos($uri, '/wp-json/') !== false || isset($_GET['rest_route']);
}

function bein_hashmashot_send_closed(array $closure, array $o)
{
    if (!defined('DONOTCACHEPAGE')) {
        define('DONOTCACHEPAGE', true); // tell page-caching plugins not to store this
    }
    $retry = max(60, (int) ceil(($closure['opensAt'] - microtime(true) * 1000) / 1000));
    status_header(503);
    nocache_headers();
    header('Retry-After: ' . $retry);

    $json = wp_doing_ajax() || bein_hashmashot_is_rest()
        || (isset($_SERVER['HTTP_ACCEPT']) && strpos($_SERVER['HTTP_ACCEPT'], 'application/json') !== false && strpos($_SERVER['HTTP_ACCEPT'], 'text/html') === false);
    if ($json) {
        header('Content-Type: application/json; charset=utf-8');
        echo wp_json_encode([
            'error' => 'closed_for_shabbat',
            'closed' => true,
            'opensAt' => gmdate('Y-m-d\TH:i:s\Z', (int) floor($closure['opensAt'] / 1000)),
            'shabbat' => $closure['shabbat'],
            'festivals' => $closure['festivals'],
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    header('Content-Type: text/html; charset=utf-8');
    $when = $closure['endsOnShabbat'] ? 'במוצאי שבת' : 'במוצאי החג, ' . Bein_Hashmashot_Calc::israel_date($closure['opensAt']) . ',';
    $reopen = 'נשוב לפעילות ' . $when . ' בשעה ' . Bein_Hashmashot_Calc::israel_time($closure['opensAt']) . '.';
    // Same titles as describeClosure() in the JavaScript library.
    if ($o['title'] !== '') {
        $title = $o['title'];
    } elseif (in_array('יום הכיפורים', $closure['festivals'], true)) {
        $title = 'גמר חתימה טובה';
    } elseif (in_array('ראש השנה', $closure['festivals'], true)) {
        $title = $closure['shabbat'] ? 'שבת שלום ושנה טובה' : 'שנה טובה';
    } elseif ($closure['festivals']) {
        $title = $closure['shabbat'] ? 'שבת שלום וחג שמח' : 'חג שמח';
    } else {
        $title = 'שבת שלום';
    }
    $message = $o['message'] !== '' ? $o['message'] : 'האתר סגור ' . ($closure['shabbat'] && $closure['festivals'] ? 'בשבת ובחג' : ($closure['festivals'] ? 'בחג' : 'בשבת')) . '.';
    // The text below shows at once and without JavaScript; the script then
    // draws the full closed screen over it.
    ?><!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title><?php echo esc_html($title . ($o['site_name'] !== '' ? ' | ' . $o['site_name'] : '')); ?></title>
<style>html,body{margin:0;min-height:100%;background:#141A38;color:#F4EFE4;font-family:"Frank Ruhl Libre","David Libre",David,"Times New Roman",serif;text-align:center}
main{display:flex;min-height:100vh;flex-direction:column;justify-content:center;padding:24px;box-sizing:border-box}
h1{font-size:clamp(40px,9vw,80px);margin:0 0 .4em}p{font-size:20px;line-height:1.7;margin:0}</style>
<?php echo bein_hashmashot_script_tags($o); // phpcs:ignore WordPress.Security.EscapeOutput ?>
</head>
<body>
<main>
<h1><?php echo esc_html($title); ?></h1>
<p><?php echo esc_html($message); ?></p>
<p><?php echo esc_html($reopen); ?></p>
</main>
<script>(function(){var at=Date.now()+<?php echo (int) ($retry * 1000); ?>+Math.random()*60000;
function check(){if(Date.now()>=at)location.reload()}
setInterval(check,30000);document.addEventListener('visibilitychange',check);addEventListener('pageshow',check);addEventListener('focus',check);})();</script>
</body>
</html>
<?php
    exit;
}

if (is_admin()) {
    require_once __DIR__ . '/includes/admin.php';
}
