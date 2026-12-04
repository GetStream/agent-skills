# frozen_string_literal: true

# Moderation surface of the representative integration: bans, mutes, flags,
# blocklists and push devices.

require 'stream-chat'

module Chatmod

  class Moderation

    def initialize(client)
      @client = client
    end

    def ban(target_id, by:, reason:, timeout:)
      @client.ban_user(target_id, user_id: by, reason: reason, timeout: timeout)
    end

    def unban(target_id)
      @client.unban_user(target_id)
    end

    def shadow_ban(target_id, by:)
      @client.shadow_ban(target_id, user_id: by)
    end

    def mute(target_id, by:)
      @client.mute_user(target_id, by)
    end

    def unmute(target_id, by:)
      @client.unmute_user(target_id, by)
    end

    def bans_in(channel_cid, limit: 10)
      @client.query_banned_users({ channel_cid: channel_cid }, limit: limit)['bans']
    end

    def flag(message_id, by:)
      @client.flag_message(message_id, user_id: by)
    end

    def unflag(message_id, by:)
      @client.unflag_message(message_id, user_id: by)
    end

    def message_flags(channel_cid)
      @client.query_message_flags({ channel_cid: channel_cid })['flags']
    end

    def promote(channel, user_ids)
      channel.add_moderators(user_ids)
    end

    def block_words(name, words)
      @client.create_blocklist(name, words)
      @client.get_blocklist(name)['blocklist']['words']
    end

    def register_device(token, user_id)
      @client.add_device(token, 'firebase', user_id)
    end

    def unregister_device(token, user_id)
      @client.delete_device(token, user_id)
    end

  end

end
