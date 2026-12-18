<?php
// CLI only: isolated status updates with no database or real cache.
if (PHP_SAPI !== 'cli') exit;
define('ABSPATH', __DIR__);
function add_action($name, $handler) { $GLOBALS['hooks'][$name] = $handler; }
function add_filter($name, $handler) {}
function get_post_type($id) { return $id === 10 ? 'property' : 'page'; }
function delete_transient($name) { $GLOBALS['cleared'][] = $name; }
function wp_cache_clear_cache() { $GLOBALS['purged'] = true; }
require dirname(__DIR__, 2).'/wp-mu-plugins/harmat-homepage-nocache.php';

$lists = array('harmat_unified_sales_front_data_v3', 'harmat_offer_apartment_picker_data_v3');
foreach (array('updated_post_meta', 'added_post_meta', 'deleted_post_meta') as $hook) {
    foreach (array(
        array(10, 'property_status', $lists, true),
        array(10, 'property_under_offer', $lists, true),
        array(10, 'property_price', array(), true),
        array(10, '_edit_lock', array(), false),
        array(11, 'property_status', array(), false),
    ) as [$id, $key, $expected, $shouldPurge]) {
        $cleared = array();
        $purged = false;
        unset($GLOBALS['harmat_public_page_cache_purge_pending']);
        $hooks[$hook](1, $id, $key);
        $hooks['shutdown']();
        if ($cleared !== $expected || $purged !== $shouldPurge) {
            throw new RuntimeException($hook.' '.$key.' id='.$id);
        }
    }
}
echo "Public property cache: 15 isolated cases passed.\n";
