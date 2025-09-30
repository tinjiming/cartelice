<?php
function ecpay_generate_check_mac(array $params, $hashKey, $hashIV) {
    unset($params['CheckMacValue']);
    ksort($params); // 依照 key 排序

    $query = http_build_query($params);
    $query = urldecode($query);

    $raw = "HashKey={$hashKey}&{$query}&HashIV={$hashIV}";
    $raw = strtolower(urlencode($raw));
    // 置換為 .NET 的 UrlEncode 規則
    $search  = ['%2d','%5f','%2e','%21','%2a','%28','%29'];
    $replace = ['-'  ,'_'  ,'.'  ,'!'  ,'*'  ,'('  ,')'  ];
    $raw = str_replace($search, $replace, $raw);

    return strtoupper(hash('sha256', $raw));
}

function ecpay_valid_check_mac(array $params, $hashKey, $hashIV) {
    if (!isset($params['CheckMacValue'])) return false;
    $given = strtoupper($params['CheckMacValue']);
    $calc  = ecpay_generate_check_mac($params, $hashKey, $hashIV);
    return hash_equals($given, $calc);
}
