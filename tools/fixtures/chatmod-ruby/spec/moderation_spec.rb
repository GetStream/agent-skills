# frozen_string_literal: true

require 'spec_helper'

RSpec.describe Chatmod::Moderation do

  let(:client) { double('StreamChat::Client') }
  let(:channel) { double('StreamChat::Channel') }
  let(:moderation) { described_class.new(client) }

  it 'bans with the acting user, a reason and a timeout' do

    expect(client).to receive(:ban_user)
      .with('user-bob', user_id: 'user-alice', reason: 'Spam', timeout: 60)

    moderation.ban('user-bob', by: 'user-alice', reason: 'Spam', timeout: 60)

  end

  it 'unbans by target alone' do

    expect(client).to receive(:unban_user).with('user-bob')

    moderation.unban('user-bob')

  end

  it 'shadow bans through its own method, not a flag on ban' do

    expect(client).to receive(:shadow_ban).with('user-carol', user_id: 'user-alice')

    moderation.shadow_ban('user-carol', by: 'user-alice')

  end

  it 'mutes and unmutes with positional target and actor' do

    expect(client).to receive(:mute_user).with('user-carol', 'user-alice')
    expect(client).to receive(:unmute_user).with('user-carol', 'user-alice')

    moderation.mute('user-carol', by: 'user-alice')
    moderation.unmute('user-carol', by: 'user-alice')

  end

  it 'reads the bans collection off the query response' do

    allow(client).to receive(:query_banned_users)
      .with({ channel_cid: 'messaging:general' }, limit: 10)
      .and_return({ 'bans' => [{ 'user' => { 'id' => 'user-bob' } }] })

    expect(moderation.bans_in('messaging:general').size).to eq(1)

  end

  it 'flags and unflags a message on behalf of a user' do

    expect(client).to receive(:flag_message).with('msg-1', user_id: 'user-alice')
    expect(client).to receive(:unflag_message).with('msg-1', user_id: 'user-alice')

    moderation.flag('msg-1', by: 'user-alice')
    moderation.unflag('msg-1', by: 'user-alice')

  end

  it 'reads the flags collection' do

    allow(client).to receive(:query_message_flags)
      .with({ channel_cid: 'messaging:general' })
      .and_return({ 'flags' => [{ 'created_at' => 'now' }] })

    expect(moderation.message_flags('messaging:general').size).to eq(1)

  end

  it 'promotes moderators on the channel object' do

    expect(channel).to receive(:add_moderators).with(['user-alice'])

    moderation.promote(channel, ['user-alice'])

  end

  it 'creates a blocklist and reads its words back' do

    expect(client).to receive(:create_blocklist).with('profanity', ['badword'])
    allow(client).to receive(:get_blocklist)
      .with('profanity')
      .and_return({ 'blocklist' => { 'words' => ['badword'] } })

    expect(moderation.block_words('profanity', ['badword'])).to eq(['badword'])

  end

  it 'registers a device with its push provider' do

    expect(client).to receive(:add_device).with('device-token-123', 'firebase', 'user-alice')
    expect(client).to receive(:delete_device).with('device-token-123', 'user-alice')

    moderation.register_device('device-token-123', 'user-alice')
    moderation.unregister_device('device-token-123', 'user-alice')

  end

end
