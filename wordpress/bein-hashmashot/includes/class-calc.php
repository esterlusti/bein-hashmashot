<?php
/**
 * The closure calculation of bein-hashmashot, ported from src/core.js.
 * Same formulas, same results: test/php.test.js compares the two on thousands
 * of times and settings. Keep them in step when changing either.
 *
 * Every time here is an absolute instant in milliseconds since the Unix epoch
 * (as in JavaScript), so the server's time zone never matters.
 */

if (!defined('ABSPATH') && !defined('BEIN_HASHMASHOT_TESTING')) {
    exit;
}

final class Bein_Hashmashot_Calc
{
    const DAY_MS = 86400000;
    const MINUTE_MS = 60000;

    /** slug => [Hebrew name, latitude, longitude] */
    const CITIES = [
        'jerusalem' => ['ירושלים', 31.7683, 35.2137],
        'tel-aviv' => ['תל אביב', 32.0853, 34.7818],
        'bnei-brak' => ['בני ברק', 32.0807, 34.8338],
        'haifa' => ['חיפה', 32.794, 34.9896],
        'beer-sheva' => ['באר שבע', 31.2518, 34.7913],
        'ashdod' => ['אשדוד', 31.8044, 34.6553],
        'petah-tikva' => ['פתח תקווה', 32.0871, 34.8875],
        'netanya' => ['נתניה', 32.3215, 34.8532],
        'beit-shemesh' => ['בית שמש', 31.7497, 34.9881],
        'modiin-illit' => ['מודיעין עילית', 31.9322, 35.0424],
        'elad' => ['אלעד', 32.0523, 34.9512],
        'tiberias' => ['טבריה', 32.7959, 35.531],
        'safed' => ['צפת', 32.9646, 35.496],
        'eilat' => ['אילת', 29.5577, 34.9519],
    ];

    const FESTIVALS = [
        [-163, 'פסח'],
        [-157, 'שביעי של פסח'],
        [-113, 'שבועות'],
        [0, 'ראש השנה'],
        [1, 'ראש השנה'],
        [9, 'יום הכיפורים'],
        [14, 'סוכות'],
        [21, 'שמיני עצרת'],
    ];

    private $latitude;
    private $longitude;
    private $close_before;
    private $open_after;
    private $holidays;
    private $festival_cache = [];

    /**
     * @param array $o city|latitude+longitude, close_before (minutes), open_after (minutes), holidays (bool)
     */
    public function __construct(array $o = [])
    {
        $city = isset($o['city']) && $o['city'] !== '' ? strtolower((string) $o['city']) : 'jerusalem';
        $lat = isset($o['latitude']) && $o['latitude'] !== '' ? (float) $o['latitude'] : null;
        $lon = isset($o['longitude']) && $o['longitude'] !== '' ? (float) $o['longitude'] : null;
        if (($lat === null) !== ($lon === null)) {
            throw new InvalidArgumentException('bein-hashmashot: give both latitude and longitude, or neither');
        }
        if ($lat !== null) {
            if (!($lat >= 29 && $lat <= 34 && $lon >= 34 && $lon <= 36)) {
                throw new InvalidArgumentException('bein-hashmashot: latitude/longitude must be in Israel (29-34 N, 34-36 E)');
            }
            $this->latitude = $lat;
            $this->longitude = $lon;
        } else {
            if (!isset(self::CITIES[$city])) {
                throw new InvalidArgumentException('bein-hashmashot: unknown city "' . $city . '"');
            }
            $this->latitude = self::CITIES[$city][1];
            $this->longitude = self::CITIES[$city][2];
        }
        $before = isset($o['close_before']) && $o['close_before'] !== '' ? (float) $o['close_before'] : 60.0;
        $after = isset($o['open_after']) && $o['open_after'] !== '' ? (float) $o['open_after'] : 75.0;
        if (!($before >= 0 && $before <= 720) || !($after >= 0 && $after <= 720)) {
            throw new InvalidArgumentException('bein-hashmashot: close_before and open_after must be 0 to 720 minutes');
        }
        $this->close_before = $before;
        $this->open_after = $after;
        $this->holidays = !isset($o['holidays']) || ($o['holidays'] !== false && $o['holidays'] !== 'false' && $o['holidays'] !== '0' && $o['holidays'] !== 0);
    }

    private static function fmod_pos(float $a, float $b): float
    {
        return fmod(fmod($a, $b) + $b, $b);
    }

    private static function imod(int $a, int $b): int
    {
        return (($a % $b) + $b) % $b;
    }

    /** Sunset on a UTC calendar day (days since 1970-01-01), as epoch milliseconds. */
    public static function sunset_on_day(int $unix_day, float $latitude, float $longitude): float
    {
        $rad = M_PI / 180;
        $n = $unix_day - 10957;
        $j_star = $n - $longitude / 360;
        $m = self::fmod_pos(357.5291 + 0.98560028 * $j_star, 360);
        $c = 1.9148 * sin($m * $rad) + 0.02 * sin(2 * $m * $rad) + 0.0003 * sin(3 * $m * $rad);
        $lambda = self::fmod_pos($m + $c + 180 + 102.9372, 360);
        $j_transit = 2451545.0 + $j_star + 0.0053 * sin($m * $rad) - 0.0069 * sin(2 * $lambda * $rad);
        $sin_delta = sin($lambda * $rad) * sin(23.4397 * $rad);
        $cos_delta = cos(asin($sin_delta));
        $cos_omega = (sin(-0.833 * $rad) - sin($latitude * $rad) * $sin_delta) / (cos($latitude * $rad) * $cos_delta);
        $omega = acos($cos_omega) / $rad;
        $j_set = $j_transit + $omega / 360;
        // JavaScript's Math.round rounds .5 up; floor(x + .5) does the same.
        return floor(($j_set - 2440587.5) * self::DAY_MS + 0.5);
    }

    private static function elapsed_days(int $year): int
    {
        $months = intdiv(235 * $year - 234, 19);
        $parts = 12084 + 13753 * $months;
        $days = 29 * $months + intdiv($parts, 25920);
        if (self::imod(3 * ($days + 1), 7) < 3) {
            $days += 1;
        }
        return $days;
    }

    private static function year_length_correction(int $year): int
    {
        $ny0 = self::elapsed_days($year - 1);
        $ny1 = self::elapsed_days($year);
        $ny2 = self::elapsed_days($year + 1);
        if ($ny2 - $ny1 === 356) {
            return 2;
        }
        if ($ny1 - $ny0 === 382) {
            return 1;
        }
        return 0;
    }

    /** 1 Tishrei of a Hebrew year, as days since 1970-01-01. */
    public static function rosh_hashana_day(int $hebrew_year): int
    {
        return -1373427 + self::elapsed_days($hebrew_year) + self::year_length_correction($hebrew_year) - 719163;
    }

    /** Festival name of a day (days since 1970-01-01), or null. */
    public function festival_on_day(int $unix_day)
    {
        $g_year = (int) gmdate('Y', $unix_day * 86400);
        if (!isset($this->festival_cache[$g_year])) {
            $rh = self::rosh_hashana_day($g_year + 3761);
            $map = [];
            foreach (self::FESTIVALS as $f) {
                $map[$rh + $f[0]] = $f[1];
            }
            $this->festival_cache[$g_year] = $map;
        }
        return $this->festival_cache[$g_year][$unix_day] ?? null;
    }

    /** ['shabbat' => bool, 'festival' => string|null] or null for an ordinary day. */
    public function closed_day_info(int $unix_day)
    {
        $shabbat = self::imod($unix_day + 4, 7) === 6;
        $festival = $this->holidays ? $this->festival_on_day($unix_day) : null;
        return ($shabbat || $festival) ? ['shabbat' => $shabbat, 'festival' => $festival] : null;
    }

    private function day_window(int $unix_day): array
    {
        return [
            self::sunset_on_day($unix_day - 1, $this->latitude, $this->longitude) - $this->close_before * self::MINUTE_MS,
            self::sunset_on_day($unix_day, $this->latitude, $this->longitude) + $this->open_after * self::MINUTE_MS,
        ];
    }

    private function block_around(int $unix_day): array
    {
        $first = $unix_day;
        $last = $unix_day;
        while ($this->closed_day_info($first - 1)) {
            $first--;
        }
        while ($this->closed_day_info($last + 1)) {
            $last++;
        }
        $shabbat = false;
        $festivals = [];
        $ends_on_shabbat = false;
        for ($d = $first; $d <= $last; $d++) {
            $info = $this->closed_day_info($d);
            $shabbat = $shabbat || $info['shabbat'];
            if ($info['festival'] && !in_array($info['festival'], $festivals, true)) {
                $festivals[] = $info['festival'];
            }
            $ends_on_shabbat = $info['shabbat'];
        }
        return [
            'closesAt' => $this->day_window($first)[0],
            'opensAt' => $this->day_window($last)[1],
            'shabbat' => $shabbat,
            'festivals' => $festivals,
            'endsOnShabbat' => $ends_on_shabbat,
        ];
    }

    /**
     * Is the site closed at $now_ms (default: now)?
     * @return array ['closed' => true, closesAt, opensAt, shabbat, festivals, endsOnShabbat]
     *               or ['closed' => false, 'nextClosure' => array|null]
     */
    public function status($now_ms = null): array
    {
        $t = $now_ms === null ? floor(microtime(true) * 1000) : (float) $now_ms;
        $today = (int) floor($t / self::DAY_MS);
        for ($d = $today - 1; $d <= $today + 1; $d++) {
            if (!$this->closed_day_info($d)) {
                continue;
            }
            $w = $this->day_window($d);
            if ($t >= $w[0] && $t < $w[1]) {
                $block = $this->block_around($d);
                if ($t >= $block['closesAt'] && $t < $block['opensAt']) {
                    return ['closed' => true] + $block;
                }
            }
        }
        for ($d = $today; $d <= $today + 400; $d++) {
            if (!$this->closed_day_info($d)) {
                continue;
            }
            $block = $this->block_around($d);
            if ($block['closesAt'] > $t) {
                return ['closed' => false, 'nextClosure' => $block];
            }
            $d = max($d, (int) floor($block['opensAt'] / self::DAY_MS));
        }
        return ['closed' => false, 'nextClosure' => null];
    }

    /** "HH:MM" in Israel time. */
    public static function israel_time(float $ms): string
    {
        $dt = new DateTime('@' . (int) floor($ms / 1000));
        $dt->setTimezone(new DateTimeZone('Asia/Jerusalem'));
        return $dt->format('H:i');
    }

    /** "יום ראשון, 13 בספטמבר" in Israel time. */
    public static function israel_date(float $ms): string
    {
        $days = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
        $months = ['', 'בינואר', 'בפברואר', 'במרץ', 'באפריל', 'במאי', 'ביוני', 'ביולי', 'באוגוסט', 'בספטמבר', 'באוקטובר', 'בנובמבר', 'בדצמבר'];
        $dt = new DateTime('@' . (int) floor($ms / 1000));
        $dt->setTimezone(new DateTimeZone('Asia/Jerusalem'));
        return 'יום ' . $days[(int) $dt->format('w')] . ', ' . $dt->format('j') . ' ' . $months[(int) $dt->format('n')];
    }
}
