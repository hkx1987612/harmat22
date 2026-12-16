<?php
// Extend the original form regression in its CLI-only SQLite database. No mail or network.
if (PHP_SAPI !== 'cli' || defined('ABSPATH')) exit(1);
require __DIR__ . '/2026-11-30-test-meta42-offer.php';

function mobile_offer_fixture_reset() {
    $GLOBALS['wpdb'] = new OfferFixtureDB();
    $GLOBALS['fixture_transients'] = [];
    $GLOBALS['fixture_queue'] = [];
}

$short = array_replace($form, ['your-time'=>'', 'your-date'=>'']);
mobile_offer_fixture_reset();
foreach ([
    [['your-name'=>''], 'harmat_offer_required'],
    [['your-email'=>'', 'your-phone'=>''], 'harmat_offer_required'],
    [['your-email'=>'wrong-at'], 'harmat_offer_invalid_email'],
    [['your-phone'=>'invalid'], 'harmat_offer_invalid_phone'],
    [['privacy-acceptance'=>''], 'harmat_offer_required'],
    [['_harmat_offer_nonce'=>'expired'], 'harmat_offer_bad_nonce'],
] as [$override,$code]) {
    $response = $manager->submit_public_offer(new WP_REST_Request(array_replace($short,$override)));
    check(is_wp_error($response) && $response->code === $code, 'Unexpected result for ' . $code);
}
check(!$fixture_queue && !$wpdb->db->query('SELECT COUNT(*) FROM wp_posts')->fetchColumn(), 'Invalid lead saved');

foreach ([
    array_replace($short, ['your-email'=>'', 'your-phone'=>'+36 00 000 0001']),
    array_replace($short, ['your-phone'=>'']),
    $short,
    $form,
] as $input) {
    mobile_offer_fixture_reset();
    $response = $manager->submit_public_offer(new WP_REST_Request($input));
    check(is_array($response) && $response['success'] && $response['id'] > 0, 'Valid inquiry rejected');
    $saved = get_post_meta($response['id'], '_harmat_offer_posted', true);
    foreach (['your-email','your-phone','your-date','your-time','selected-apartment','utm_campaign'] as $field) {
        check($input[$field] === $saved[$field], 'Changed inquiry field: ' . $field);
    }
    $retry = $manager->submit_public_offer(new WP_REST_Request($input));
    check(is_wp_error($retry) && $retry->code === 'harmat_offer_duplicate_limited', 'Duplicate accepted');
    $read = Harmat_CRM_Attribution_Report::load($day, $day, '');
    check(count($read['rows']) === 1 && count($fixture_queue) === 1, 'Expected one lead and one queued notification');
}
echo "PASS: phone, email, both, optional visit date, invalid fields and duplicate prevention\n";
