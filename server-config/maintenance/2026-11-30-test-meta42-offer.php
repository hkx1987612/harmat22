<?php
// Run with CLI PHP and pdo_sqlite. All WordPress writes are to an in-memory fixture.
if (PHP_SAPI !== 'cli' || defined('ABSPATH')) exit(1);
define('ABSPATH', __DIR__ . '/');
define('ARRAY_A', 'ARRAY_A');
define('MINUTE_IN_SECONDS', 60);

final class OfferFixtureDB {
    public PDO $db;
    public string $posts = 'wp_posts', $postmeta = 'wp_postmeta', $options = 'wp_options', $last_error = '';
    public function __construct() {
        $this->db = new PDO('sqlite::memory:', null, null, array(PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION));
        $this->db->exec('CREATE TABLE wp_posts (ID INTEGER PRIMARY KEY, post_type TEXT, post_status TEXT, post_date TEXT, post_title TEXT, post_content TEXT);
            CREATE TABLE wp_postmeta (meta_id INTEGER PRIMARY KEY, post_id INTEGER, meta_key TEXT, meta_value TEXT, UNIQUE(post_id,meta_key));
            CREATE TABLE wp_options (option_name TEXT PRIMARY KEY, option_value TEXT)');
    }
    public function queryValues(string $sql, array $params = array()): PDOStatement {
        $statement = $this->db->prepare($sql);
        $statement->execute($params);
        return $statement;
    }
    public function prepare(string $sql, ...$args): string {
        return preg_replace_callback('/%s/', function () use (&$args) { return $this->db->quote(array_shift($args)); }, $sql);
    }
    public function get_results(string $sql, string $format): array {
        return $this->db->query($sql)->fetchAll(PDO::FETCH_ASSOC);
    }
}
final class WP_REST_Request {
    public function __construct(private array $body) {}
    public function get_param($key) { return $this->body[$key] ?? null; }
}
final class WP_Error { public function __construct(public string $code, public string $message, public array $data) {} }

function register_activation_hook(...$args) {}
function register_deactivation_hook(...$args) {}
function add_action(...$args) {}
function add_filter(...$args) {}
function rest_ensure_response($value) { return $value; }
function is_wp_error($value) { return $value instanceof WP_Error; }
function wp_unslash($value) { return $value; }
function wp_parse_url($value, $part) { return parse_url($value, $part); }
function home_url($path) { return 'https://harmat22.hu' . $path; }
function wp_get_referer() { return 'https://harmat22.hu/lakaskereso/'; }
function wp_verify_nonce($nonce, $action) { return $nonce === 'fixture-only-nonce' && $action === 'harmat_public_offer'; }
function sanitize_text_field($value) { return trim(strip_tags((string)$value)); }
function sanitize_textarea_field($value) { return sanitize_text_field($value); }
function sanitize_email($value) { return filter_var($value, FILTER_SANITIZE_EMAIL); }
function is_email($value) { return filter_var($value, FILTER_VALIDATE_EMAIL); }
function wp_json_encode($value) { return json_encode($value, JSON_THROW_ON_ERROR); }
function absint($value) { return abs((int)$value); }
function esc_url_raw($url) { return filter_var($url, FILTER_VALIDATE_URL) ?: ''; }
function current_time($format) { return date($format === 'mysql' ? 'Y-m-d H:i:s' : $format, strtotime('2026-11-30 12:00:00 UTC')); }
function get_transient($key) { return $GLOBALS['fixture_transients'][$key] ?? false; }
function set_transient($key, $value, $duration) { $GLOBALS['fixture_transients'][$key] = $value; }
function get_posts($args) {
    if ($args['post_type'] === 'property') return array((object)array('ID'=>500));
    if (isset($args['meta_key'])) {
        return $GLOBALS['wpdb']->queryValues('SELECT post_id FROM wp_postmeta WHERE meta_key=? AND meta_value=?',
            array($args['meta_key'], $args['meta_value']))->fetchAll(PDO::FETCH_COLUMN);
    }
    return array();
}
function get_the_title($post) { return 'A1-1-L6'; }
function get_post_type($id) { return $id === 500 ? 'property' : 'harmat_offer_lead'; }
function wp_insert_post($post, $error) {
    $wpdb = $GLOBALS['wpdb'];
    $wpdb->queryValues('INSERT INTO wp_posts (post_type,post_status,post_date,post_title,post_content) VALUES (?,?,?,?,?)',
        array($post['post_type'], $post['post_status'], current_time('mysql'), $post['post_title'], $post['post_content']));
    return (int)$wpdb->db->lastInsertId();
}
function get_post_meta($id, $key, $single) {
    $stored = $GLOBALS['wpdb']->queryValues('SELECT meta_value FROM wp_postmeta WHERE post_id=? AND meta_key=?',array($id,$key))->fetchColumn();
    return $stored === false ? '' : unserialize($stored, array('allowed_classes'=>false));
}
function update_post_meta($id, $key, $value) {
    $GLOBALS['wpdb']->queryValues('INSERT OR REPLACE INTO wp_postmeta (post_id,meta_key,meta_value) VALUES (?,?,?)', array($id,$key,serialize($value)));
}
function wp_next_scheduled(...$args) { return false; }
function wp_schedule_single_event($time, $hook, $args) { $GLOBALS['fixture_queue'][] = array($hook, $args); }
function spawn_cron($time) { /* Never run queued jobs. */ }
function wp_mail(...$args) { throw new RuntimeException('The isolated fixture must never send mail'); }
function check($condition, $message) { if (!$condition) throw new RuntimeException($message); }

date_default_timezone_set('Europe/Budapest');
$wpdb = new OfferFixtureDB();
$crm = __DIR__ . '/../../wp-plugins/harmat-sales-manager/';
require $crm . 'harmat-sales-manager.php';
require $crm . 'attribution-report.php';
$_SERVER['HTTP_USER_AGENT'] = 'Mozilla/5.0 Chromium';
$_SERVER['HTTP_ORIGIN'] = 'https://harmat22.hu';
$tag = 'harmat_meta_42s_20261130';
$source = 'https://harmat22.hu/property/a1-1-l6/';
$form = array('your-name'=>'Synthetic Local Fixture','your-email'=>'meta42@example.test','your-phone'=>'+36000000001',
    'your-date'=>'2026-12-01','your-time'=>'09:00-12:00','your-message'=>'Local isolated inquiry.',
    'selected-building'=>'A1','selected-floor'=>'1','selected-apartment'=>'A1-1-L6','selected-area'=>'35,83 m2',
    'selected-rooms'=>'1','selected-price'=>'Test-only value','selected-url'=>$source,'source_url'=>$source,
    'privacy-acceptance'=>'1','_harmat_offer_nonce'=>'fixture-only-nonce','utm_source'=>'facebook','utm_medium'=>'paid_social',
    'utm_campaign'=>$tag,'utm_content'=>'short_42s_hu_company_feed',
    'landing_page'=>'https://harmat22.hu/uj-otthonok/?utm_source=facebook&utm_medium=paid_social&utm_campaign='.$tag);
$manager = $GLOBALS['harmat_sales_manager'];
$invalid = $manager->submit_public_offer(new WP_REST_Request(array_replace($form, array('privacy-acceptance'=>''))));
check(is_wp_error($invalid) && $invalid->code==='harmat_offer_required', 'Missing consent must be rejected');
check((int)$wpdb->db->query('SELECT COUNT(*) FROM wp_posts')->fetchColumn()===0, 'Invalid request wrote a record');
$accepted = $manager->submit_public_offer(new WP_REST_Request($form));
check(is_array($accepted) && $accepted['success'] && $accepted['id'] > 0, 'Inquiry was not saved');
$id = $accepted['id'];
check($wpdb->db->query('SELECT post_status FROM wp_posts')->fetchColumn()==='private', 'Saved inquiry is not private');
check(get_post_meta($id,'_harmat_offer_tracking',true)['utm_campaign']===$tag, 'Missing campaign in saved metadata');
check(get_post_meta($id,'_harmat_offer_posted',true)['source']===$source, 'Detail page not preserved');
check($GLOBALS['fixture_queue']===array(array(Harmat_Sales_Manager::SALES_OFFER_MAIL_HOOK,array($id))), 'Expected queue, without dispatch');
$duplicate = $manager->submit_public_offer(new WP_REST_Request($form));
check(is_wp_error($duplicate) && $duplicate->code==='harmat_offer_duplicate_limited', 'Immediate duplicate must be rejected');
$day = Harmat_CRM_Attribution_Report::date('2026-11-30');
$report = Harmat_CRM_Attribution_Report::load($day,$day,'');
check(count($report['rows'])===1 && $report['rows'][0]['tag']===$tag, 'Saved inquiry was not read back by CRM');
check($report['counts']['facebook42']===array('records'=>1,'qualified'=>0), 'Synthetic inquiry must not be qualified');
check($report['counts']['facebook']['records']===0 && $report['counts']['unknown']['records']===0, 'Wrong campaign bucket');
echo "PASS: real offer handler wrote a private fixture inquiry and the CRM read it as Meta 42s; no network, mail or production data\n";
