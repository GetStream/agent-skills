"""Moderation surface of the async integration.

Two shapes here are worth keeping intact: a sweep that gathers several
independent moderation calls, and a loop that awaits in sequence because the
order matters. A migration that flattens the second into a gather is as wrong
as one that serialises the first.
"""

import asyncio

from stream_chat import StreamChatAsync


async def moderate(chat: StreamChatAsync) -> None:
    channel = chat.channel("messaging", "general")

    await channel.add_moderators(["user-alice"])
    await channel.demote_moderators(["user-alice"])

    await chat.ban_user("user-bob", user_id="user-alice", reason="Spam", timeout=60)
    await chat.unban_user("user-bob")
    await chat.shadow_ban("user-carol", user_id="user-alice")
    await chat.remove_shadow_ban("user-carol")

    banned = await chat.query_banned_users(
        {"channel_cid": "messaging:general", "limit": 10}
    )
    print(len(banned["bans"]), "bans")


async def sweep(chat: StreamChatAsync) -> None:
    """Independent reads, so they go out together."""
    flags, blocked, devices = await asyncio.gather(
        chat.query_message_flags({"channel_cid": "messaging:general"}),
        chat.get_blocked_users("user-alice"),
        chat.get_devices("user-alice"),
    )
    print(len(flags["flags"]), "message flags")
    print(len(blocked["blocks"]), "blocked users")
    print(len(devices["devices"]), "devices")


async def escalate(chat: StreamChatAsync, message_id: str) -> None:
    """Ordered on purpose: the flag has to land before the mute is applied,
    and the unflag has to come last."""
    await chat.flag_message(message_id, user_id="user-alice")
    await chat.mute_user("user-carol", "user-alice", timeout=60)
    await chat.unmute_user("user-carol", "user-alice")
    await chat.unflag_message(message_id, user_id="user-alice")


async def configure_blocklists(chat: StreamChatAsync) -> None:
    await chat.create_blocklist("profanity", ["badword"])
    listing = await chat.get_blocklist("profanity")
    print(listing["blocklist"]["name"], "has", len(listing["blocklist"]["words"]), "words")

    await chat.update_blocklist("profanity", ["badword", "worse"])
    await chat.delete_blocklist("profanity")


async def register_devices(chat: StreamChatAsync) -> None:
    await chat.add_device("device-token-123", "firebase", "user-alice")
    await chat.delete_device("device-token-123", "user-alice")
