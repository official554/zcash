<?php

return [
    'receipts_disk' => env('FLEET_RECEIPTS_DISK', 'local'),
    'push' => [
        'subject' => env('VAPID_SUBJECT', 'mailto:admin@example.com'),
        'public_key' => env('VAPID_PUBLIC_KEY'),
        'private_key' => env('VAPID_PRIVATE_KEY'),
    ],
];
