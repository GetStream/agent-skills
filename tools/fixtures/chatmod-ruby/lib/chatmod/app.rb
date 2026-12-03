# frozen_string_literal: true

# A representative server-side Stream Chat integration written against the
# legacy stream-chat-ruby SDK.
#
# Ruby has no compiler, so the spec/ suite beside this is the only thing that
# can tell a correct migration from one that merely parses. Every method here
# is covered there.

require 'stream-chat'

module Chatmod

  class App

    def initialize(client)
      @client = client
    end

    def issue_token(user_id)
      # Absolute expiry timestamp, the legacy convention.
      @client.create_token(user_id, (Time.now + 86_400).to_i)
    end

    def onboard
      response = @client.upsert_user(
        id: 'user-alice',
        name: 'Alice',
        role: 'user',
      )

      @client.upsert_users(
        [
          { id: 'user-bob', name: 'Bob' },
          { id: 'user-carol', name: 'Carol' },
        ],
      )

      response['users']['user-alice']['id']
    end

    def admins(limit: 10)
      @client.query_users({ role: { '$eq' => 'admin' } }, limit: limit)['users']
    end

    def rename(user_id, name)
      @client.update_user_partial(
        id: user_id,
        set: { name: name },
        unset: ['image'],
      )
    end

    def open_room(members)
      channel = @client.channel('messaging', channel_id: 'general', data: { members: members })
      channel.create('user-alice')
      channel
    end

    def post(channel, text, user_id)
      sent = channel.send_message({ text: text }, user_id)
      sent['message']['id']
    end

    def pin(message_id, user_id)
      @client.update_message_partial(message_id, { set: { pinned: true } }, user_id: user_id)
    end

    def react(channel, message_id, user_id)
      channel.send_reaction(message_id, { type: 'like' }, user_id)
      channel.get_reactions(message_id, limit: 10)['reactions']
    end

    def message_text(message_id)
      @client.get_message(message_id)['message']['text']
    end

    def rooms_for(user_id, limit: 10)
      @client.query_channels({ members: { '$in' => [user_id] } }, limit: limit)['channels']
    end

    def archive(channel)
      channel.truncate
      channel.delete
    end

  end

end
