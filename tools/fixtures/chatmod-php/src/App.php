<?php

declare(strict_types=1);

namespace Chatmod;

use GetStream\StreamChat\Client;

/**
 * Users, channels and messages: the surface a chat backend touches daily.
 *
 * PHP has no compiler, so only static analysis stands behind a migration here.
 * Responses are read, not discarded, because reading them is where the shape
 * change bites.
 */
final class App
{
    private Client $client;

    public function __construct(Client $client)
    {
        $this->client = $client;
    }

    public function issueToken(string $userId): string
    {
        // Absolute expiry timestamp, the legacy convention.
        return $this->client->createToken($userId, time() + 86400);
    }

    public function onboard(): string
    {
        $response = $this->client->upsertUser([
            'id' => 'user-alice',
            'name' => 'Alice',
            'role' => 'user',
            'country' => 'NL',
        ]);

        $this->client->upsertUsers([
            ['id' => 'user-bob', 'name' => 'Bob'],
            ['id' => 'user-carol', 'name' => 'Carol'],
        ]);

        return $response['users']['user-alice']['id'];
    }

    /** @return array<int, array<string, mixed>> */
    public function admins(int $limit = 10): array
    {
        $response = $this->client->queryUsers(
            ['role' => ['$eq' => 'admin']],
            null,
            ['limit' => $limit],
        );

        return $response['users'];
    }

    public function rename(string $userId, string $name): void
    {
        $this->client->partialUpdateUser([
            'id' => $userId,
            'set' => ['name' => $name],
            'unset' => ['image'],
        ]);
    }

    public function openRoom(array $members): string
    {
        // Constructs a local Channel object. No request goes out here.
        $channel = $this->client->getChannel('messaging', 'general', ['members' => $members]);
        $created = $channel->create('user-alice');

        return $created['channel']['id'];
    }

    public function post(string $text, string $userId): string
    {
        $channel = $this->client->getChannel('messaging', 'general');
        $sent = $channel->sendMessage(['text' => $text], $userId);

        return $sent['message']['id'];
    }

    public function reply(string $parentId, string $text, string $userId): void
    {
        $channel = $this->client->getChannel('messaging', 'general');
        $channel->sendMessage(['text' => $text], $userId, $parentId);
    }

    public function react(string $messageId, string $userId): int
    {
        $channel = $this->client->getChannel('messaging', 'general');
        $channel->sendReaction($messageId, ['type' => 'like'], $userId);
        $reactions = $channel->getReactions($messageId, ['limit' => 10]);

        return count($reactions['reactions']);
    }

    public function messageText(string $messageId): string
    {
        return $this->client->getMessage($messageId)['message']['text'];
    }

    /** @return array<int, array<string, mixed>> */
    public function roomsFor(string $userId, int $limit = 10): array
    {
        $response = $this->client->queryChannels(
            ['members' => ['$in' => [$userId]]],
            null,
            ['limit' => $limit],
        );

        return $response['channels'];
    }

    public function archive(): void
    {
        $channel = $this->client->getChannel('messaging', 'general');
        $channel->truncate();
        $channel->delete();
    }

    public function retire(string $userId): void
    {
        $this->client->deactivateUser($userId, ['mark_messages_deleted' => true]);
        $this->client->deleteUser($userId, ['hard_delete' => true, 'mark_messages_deleted' => true]);
    }
}
