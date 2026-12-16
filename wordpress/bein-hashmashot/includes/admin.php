<?php
/**
 * Settings screen: Settings → בין השמשות.
 */

if (!defined('ABSPATH')) {
    exit;
}

add_action('admin_menu', function () {
    add_options_page('בין השמשות', 'בין השמשות', 'manage_options', 'bein-hashmashot', 'bein_hashmashot_settings_page');
});

add_filter('plugin_action_links_' . plugin_basename(dirname(__DIR__) . '/bein-hashmashot.php'), function ($links) {
    array_unshift($links, '<a href="' . esc_url(admin_url('options-general.php?page=bein-hashmashot')) . '">הגדרות</a>');
    return $links;
});

add_action('admin_init', function () {
    register_setting('bein_hashmashot', BEIN_HASHMASHOT_OPTION, [
        'type' => 'array',
        'sanitize_callback' => 'bein_hashmashot_sanitize',
    ]);
});

function bein_hashmashot_sanitize($input): array
{
    $input = is_array($input) ? $input : [];
    $clamp = function ($v, $default) {
        if (!is_numeric($v)) {
            return $default;
        }
        return max(0, min(720, (int) $v));
    };
    $city = isset($input['city']) ? sanitize_key($input['city']) : 'jerusalem';
    return [
        'enabled' => !empty($input['enabled']),
        'city' => isset(Bein_Hashmashot_Calc::CITIES[$city]) ? $city : 'jerusalem',
        'close_before' => $clamp($input['close_before'] ?? 60, 60),
        'open_after' => $clamp($input['open_after'] ?? 75, 75),
        'holidays' => !empty($input['holidays']),
        'site_name' => sanitize_text_field($input['site_name'] ?? ''),
        'title' => sanitize_text_field($input['title'] ?? ''),
        'message' => sanitize_text_field($input['message'] ?? ''),
        'server_block' => !empty($input['server_block']),
        'exclude' => sanitize_textarea_field($input['exclude'] ?? ''),
        'fonts' => !empty($input['fonts']),
    ];
}

function bein_hashmashot_settings_page()
{
    if (!current_user_can('manage_options')) {
        return;
    }
    $o = bein_hashmashot_options();
    $name = BEIN_HASHMASHOT_OPTION;
    try {
        $status = bein_hashmashot_calc($o)->status();
    } catch (Exception $e) {
        $status = null;
    }
    $fmt = function ($ms) {
        return Bein_Hashmashot_Calc::israel_date($ms) . ' בשעה ' . Bein_Hashmashot_Calc::israel_time($ms);
    };
    ?>
    <div class="wrap" dir="rtl">
        <h1>בין השמשות</h1>
        <p>סוגר את האתר בשבת ובחגים לפי הזמנים בישראל. הגולשים רואים מסך סגירה, וכל בקשה לאתר מקבלת קוד 503 (סגור זמנית), כך שמנועי חיפוש לא נפגעים.</p>

        <?php if ($status) : ?>
            <div class="notice notice-info inline" style="padding:12px 16px">
                <?php if (!$o['enabled']) : ?>
                    <strong>הסגירה כבויה.</strong> האתר לא ייסגר עד שתפעילו אותה למטה.
                <?php elseif ($status['closed']) : ?>
                    <strong>האתר סגור עכשיו.</strong> ייפתח <?php echo esc_html($fmt($status['opensAt'])); ?>.
                <?php elseif ($status['nextClosure']) : ?>
                    <strong>האתר פתוח עכשיו.</strong>
                    הסגירה הבאה: <?php echo esc_html($fmt($status['nextClosure']['closesAt'])); ?>,
                    עד <?php echo esc_html($fmt($status['nextClosure']['opensAt'])); ?>.
                <?php endif; ?>
                <br>
                <a href="<?php echo esc_url(add_query_arg('bein-hashmashot-preview', '', home_url('/'))); ?>" target="_blank">תצוגה מקדימה של מסך הסגירה</a>
                ·
                <a href="<?php echo esc_url(add_query_arg('bein-hashmashot-server-preview', '', home_url('/'))); ?>" target="_blank">דף הסגירה מהשרת (למנהלים בלבד)</a>
            </div>
        <?php endif; ?>

        <form method="post" action="options.php">
            <?php settings_fields('bein_hashmashot'); ?>
            <table class="form-table" role="presentation">
                <tr>
                    <th scope="row">הפעלה</th>
                    <td><label><input type="checkbox" name="<?php echo esc_attr($name); ?>[enabled]" value="1" <?php checked($o['enabled']); ?>> לסגור את האתר בשבת ובחג</label></td>
                </tr>
                <tr>
                    <th scope="row"><label for="bh-city">עיר</label></th>
                    <td>
                        <select id="bh-city" name="<?php echo esc_attr($name); ?>[city]">
                            <?php foreach (Bein_Hashmashot_Calc::CITIES as $slug => $city) : ?>
                                <option value="<?php echo esc_attr($slug); ?>" <?php selected($o['city'], $slug); ?>><?php echo esc_html($city[0]); ?></option>
                            <?php endforeach; ?>
                        </select>
                        <p class="description">הזמנים מחושבים לפי השקיעה בעיר הזו.</p>
                    </td>
                </tr>
                <tr>
                    <th scope="row"><label for="bh-before">סגירה לפני השקיעה</label></th>
                    <td><input id="bh-before" type="number" min="0" max="720" name="<?php echo esc_attr($name); ?>[close_before]" value="<?php echo esc_attr($o['close_before']); ?>" class="small-text"> דקות, בערב שבת ובערב חג</td>
                </tr>
                <tr>
                    <th scope="row"><label for="bh-after">פתיחה אחרי השקיעה</label></th>
                    <td>
                        <input id="bh-after" type="number" min="0" max="720" name="<?php echo esc_attr($name); ?>[open_after]" value="<?php echo esc_attr($o['open_after']); ?>" class="small-text"> דקות, במוצאי שבת ובמוצאי חג
                        <p class="description">ברירות המחדל משאירות מרווח ביטחון נדיב. את מספר הדקות המדויק כדאי לקבוע לפי הוראת רב.</p>
                    </td>
                </tr>
                <tr>
                    <th scope="row">חגים</th>
                    <td><label><input type="checkbox" name="<?php echo esc_attr($name); ?>[holidays]" value="1" <?php checked($o['holidays']); ?>> לסגור גם בחגים (ראש השנה, יום הכיפורים, סוכות, שמיני עצרת, פסח, שביעי של פסח, שבועות)</label></td>
                </tr>
                <tr>
                    <th scope="row"><label for="bh-site">שם האתר</label></th>
                    <td><input id="bh-site" type="text" class="regular-text" name="<?php echo esc_attr($name); ?>[site_name]" value="<?php echo esc_attr($o['site_name']); ?>"><p class="description">מוצג בתחתית מסך הסגירה.</p></td>
                </tr>
                <tr>
                    <th scope="row"><label for="bh-title">כותרת</label></th>
                    <td><input id="bh-title" type="text" class="regular-text" placeholder="שבת שלום" name="<?php echo esc_attr($name); ?>[title]" value="<?php echo esc_attr($o['title']); ?>"><p class="description">ריק: "שבת שלום", "חג שמח" או "שנה טובה" לפי היום.</p></td>
                </tr>
                <tr>
                    <th scope="row"><label for="bh-message">הודעה</label></th>
                    <td><input id="bh-message" type="text" class="regular-text" placeholder="האתר סגור בשבת." name="<?php echo esc_attr($name); ?>[message]" value="<?php echo esc_attr($o['message']); ?>"></td>
                </tr>
                <tr>
                    <th scope="row">חסימה בשרת</th>
                    <td><label><input type="checkbox" name="<?php echo esc_attr($name); ?>[server_block]" value="1" <?php checked($o['server_block']); ?>> להחזיר קוד 503 לכל בקשה בזמן הסגירה, כולל ה-API (מומלץ)</label>
                        <p class="description">בלי זה מוצג רק מסך הסגירה בדפדפן, ומי שמכבה JavaScript יעבור אותו. מנהלי האתר יכולים תמיד להתחבר ולעבוד בלוח הבקרה.</p></td>
                </tr>
                <tr>
                    <th scope="row"><label for="bh-exclude">נתיבים שנשארים פתוחים</label></th>
                    <td><textarea id="bh-exclude" class="large-text code" rows="3" dir="ltr" placeholder="/wp-json/my-payment/callback" name="<?php echo esc_attr($name); ?>[exclude]"><?php echo esc_textarea($o['exclude']); ?></textarea>
                        <p class="description">נתיב אחד בכל שורה, למשל webhook של חברת סליקה. פתוחים תמיד: robots.txt, מפות האתר ו-wp-cron.</p></td>
                </tr>
                <tr>
                    <th scope="row">גופן</th>
                    <td><label><input type="checkbox" name="<?php echo esc_attr($name); ?>[fonts]" value="1" <?php checked($o['fonts']); ?>> לטעון את הגופן Bona Nova מ-Google Fonts בזמן הסגירה</label></td>
                </tr>
            </table>
            <?php submit_button('שמירה'); ?>
        </form>
        <p>קוד פתוח: <a href="https://github.com/esterlusti/bein-hashmashot" target="_blank" rel="noopener">github.com/esterlusti/bein-hashmashot</a></p>
    </div>
    <?php
}
