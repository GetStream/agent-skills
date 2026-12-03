"""The async half of the representative integration, written against the
legacy stream-chat SDK's StreamChatAsync client.

It exists to exercise the rule that async stays async. Most of the migration
reads the same as the sync fixture, so what matters here is the structure
around the calls: a client held open by an async context manager, operations
fanned out with gather, a background task awaited later, and a bounded worker
loop. A migration that quietly drops an await, or swaps the async client for
the sync one, still imports and still reads plausibly, and every one of those
shapes stops working.
"""

import asyncio
import os
import time

from stream_chat import StreamChatAsync


def client() -> StreamChatAsync:
    return StreamChatAsync(
        api_key=os.environ["STREAM_KEY"],
        api_secret=os.environ["STREAM_SECRET"],
    )


def issue_token(chat: StreamChatAsync, user_id: str) -> str:
    """Token signing is local and synchronous even on the async client."""
    return chat.create_token(user_id, exp=int(time.time()) + 86400)


async def onboard(chat: StreamChatAsync) -> None:
    response = await chat.upsert_user(
        {
            "id": "user-alice",
            "name": "Alice",
            "role": "user",
            "country": "NL",
        }
    )
    print("upserted", response["users"]["user-alice"]["id"])

    await chat.upsert_users(
        [
            {"id": "user-bob", "name": "Bob"},
            {"id": "user-carol", "name": "Carol"},
        ]
    )

    admins = await chat.query_users({"role": {"$eq": "admin"}}, limit=10)
    print(len(admins["users"]), "admins")


async def seed_rooms(chat: StreamChatAsync, names: list[str]) -> list[str]:
    """Create several channels at once rather than one after another."""

    async def seed(name: str) -> str:
        channel = chat.channel("messaging", name, {"members": ["user-alice"]})
        created = await channel.create("user-alice")
        return created["channel"]["id"]

    return await asyncio.gather(*(seed(name) for name in names))


async def warm_up(chat: StreamChatAsync) -> None:
    """Kick off a slow query, do other work, then collect it."""
    pending = asyncio.create_task(
        chat.query_channels({"members": {"$in": ["user-alice"]}}, limit=30)
    )

    await chat.update_user_partial(
        {
            "id": "user-bob",
            "set": {"name": "Bob Updated"},
            "unset": ["image"],
        }
    )

    rooms = await pending
    print(len(rooms["channels"]), "channels")


async def backfill_tokens(chat: StreamChatAsync, user_ids: list[str]) -> None:
    """Bounded fan-out, so a large user list does not open one request each."""
    limit = asyncio.Semaphore(5)

    async def one(user_id: str) -> None:
        async with limit:
            await chat.upsert_user({"id": user_id, "name": user_id.title()})
            print(user_id, "token", issue_token(chat, user_id)[:12])

    await asyncio.gather(*(one(user_id) for user_id in user_ids))


async def run_room(chat: StreamChatAsync) -> None:
    channel = chat.channel("messaging", "general", {"members": ["user-alice", "user-bob"]})

    sent = await channel.send_message({"text": "Hello world"}, user_id="user-alice")
    message_id = sent["message"]["id"]

    await channel.send_message(
        {"text": "Replying in a thread", "parent_id": message_id},
        user_id="user-bob",
    )

    fetched, reactions = await asyncio.gather(
        chat.get_message(message_id),
        channel.get_reactions(message_id, limit=10),
    )
    print("text is", fetched["message"]["text"])
    print(len(reactions["reactions"]), "reactions")

    await chat.update_message_partial(
        message_id, {"set": {"pinned": True}}, user_id="user-alice"
    )
    await chat.delete_message(message_id)


async def archive(chat: StreamChatAsync) -> None:
    channel = chat.channel("messaging", "general")
    await channel.truncate()
    await channel.delete()


async def main() -> None:
    async with client() as chat:
        await onboard(chat)
        await seed_rooms(chat, ["general", "random", "support"])
        await warm_up(chat)
        await backfill_tokens(chat, ["user-dave", "user-erin", "user-frank"])
        await run_room(chat)
        await archive(chat)


if __name__ == "__main__":
    asyncio.run(main())
