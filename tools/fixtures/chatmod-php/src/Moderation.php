<?php

declare(strict_types=1);

namespace Chatmod;

use GetStream\StreamChat\Client;

/**
 * Moderation surface: moderators, bans, mutes, flags, blocklists and devices.
 */
final class Moderation
{
    private Client $client;

    public function __construct(Client $client)
    {
        $this->client = $client;
    }

    public function ban(string $targetId, string $by, string $reason, int $timeout): void
    {
        $this->client->banUser($targetId, [
            'user_id' => $by,
            'reason' => $reason,
            'timeout' => $timeout,
        ]);
    }

    public function unban(string $targetId): void
    {
        $this->client->unbanUser($targetId);
    }

    public function shadowBan(string $targetId, string $by): void
    {
        $this->client->shadowBan($targetId, ['user_id' => $by]);
        $this->client->removeShadowBan($targetId, ['user_id' => $by]);
    }

    public function mute(string $targetId, string $by): void
    {
        $this->client->muteUser($targetId, $by);
        $this->client->unmuteUser($targetId, $by);
    }

    /** @return array<int, array<string, mixed>> */
    public function bansIn(string $channelCid, int $limit = 10): array
    {
        $response = $this->client->queryBannedUsers(
            ['channel_cid' => $channelCid],
            ['limit' => $limit],
        );

        return $response['bans'];
    }

    public function flag(string $messageId, string $by): void
    {
        $this->client->flagMessage($messageId, ['user_id' => $by]);
    }

    /** @return array<int, array<string, mixed>> */
    public function messageFlags(string $channelCid): array
    {
        return $this->client->queryMessageFlags(['channel_cid' => $channelCid])['flags'];
    }

    public function promote(array $userIds): void
    {
        $channel = $this->client->getChannel('messaging', 'general');
        $channel->addModerators($userIds);
        $channel->demoteModerators($userIds);
    }

    /** @return array<int, string> */
    public function blockWords(string $name, array $words): array
    {
        $this->client->createBlocklist(['name' => $name, 'words' => $words]);
        $listing = $this->client->getBlocklist($name);

        $this->client->updateBlocklist($name, ['words' => array_merge($words, ['worse'])]);

        return $listing['blocklist']['words'];
    }

    public function registerDevice(string $token, string $userId): int
    {
        $this->client->addDevice($token, 'firebase', $userId);
        $devices = $this->client->getDevices($userId);
        $this->client->deleteDevice($token, $userId);

        return count($devices['devices']);
    }
}
