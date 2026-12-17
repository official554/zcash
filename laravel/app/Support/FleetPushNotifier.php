<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;
use Throwable;

class FleetPushNotifier
{
    public function publicKey(): ?string
    {
        $key = config('fleet.push.public_key');

        return is_string($key) && $key !== '' ? $key : null;
    }

    public function sendToAdmins(string $title, string $body, string $url, string $tag): bool
    {
        try {
            $adminIds = DB::table('users')->where('is_admin', true)->pluck('id')->all();
        } catch (Throwable $error) {
            Log::error('Could not find fleet administrators for push delivery.', [
                'message' => $error->getMessage(),
            ]);

            return false;
        }

        return $this->sendToUsers($adminIds, $title, $body, $url, $tag);
    }

    public function sendToUser(int $userId, string $title, string $body, string $url, string $tag): bool
    {
        return $this->sendToUsers([$userId], $title, $body, $url, $tag);
    }

    private function sendToUsers(array $userIds, string $title, string $body, string $url, string $tag): bool
    {
        $publicKey = $this->publicKey();
        $privateKey = config('fleet.push.private_key');
        $subject = config('fleet.push.subject');

        if (! $publicKey || ! is_string($privateKey) || $privateKey === '' || ! is_string($subject) || $subject === '') {
            Log::warning('Fleet push delivery skipped because VAPID credentials are not configured.');

            return false;
        }

        try {
            $devices = DB::table('push_devices')->whereIn('user_id', $userIds)->get();
        } catch (Throwable $error) {
            Log::error('Could not load fleet push subscriptions.', [
                'message' => $error->getMessage(),
            ]);

            return false;
        }
        if ($devices->isEmpty()) {
            return false;
        }

        try {
            $webPush = new WebPush([
                'VAPID' => [
                    'subject' => $subject,
                    'publicKey' => $publicKey,
                    'privateKey' => $privateKey,
                ],
            ], ['TTL' => 3600, 'urgency' => 'normal']);
            $payload = json_encode([
                'title' => $title,
                'body' => $body,
                'url' => $url,
                'tag' => $tag,
            ], JSON_THROW_ON_ERROR);
        } catch (Throwable $error) {
            Log::error('Fleet push delivery could not be initialized.', [
                'message' => $error->getMessage(),
            ]);

            return false;
        }
        $allSent = true;

        foreach ($devices as $device) {
            if (! $device->p256dh || ! $device->auth) {
                Log::warning('Fleet push subscription is missing encryption keys.', [
                    'user_id' => $device->user_id,
                    'endpoint_hash' => $device->endpoint_hash,
                ]);
                $allSent = false;

                continue;
            }

            try {
                $subscription = Subscription::create([
                    'endpoint' => $device->endpoint,
                    'keys' => ['p256dh' => $device->p256dh, 'auth' => $device->auth],
                    'contentEncoding' => $device->content_encoding ?: 'aes128gcm',
                ]);
                $report = $webPush->sendOneNotification($subscription, $payload);

                if ($report->isSubscriptionExpired()) {
                    DB::table('push_devices')->where('endpoint_hash', $device->endpoint_hash)->delete();
                }

                if (! $report->isSuccess()) {
                    Log::warning('Fleet push provider rejected a notification.', [
                        'user_id' => $device->user_id,
                        'endpoint_hash' => $device->endpoint_hash,
                        'reason' => $report->getReason(),
                    ]);
                    $allSent = false;
                }
            } catch (Throwable $error) {
                Log::error('Fleet push delivery failed.', [
                    'user_id' => $device->user_id,
                    'endpoint_hash' => $device->endpoint_hash,
                    'message' => $error->getMessage(),
                ]);
                $allSent = false;
            }
        }

        return $allSent;
    }
}
