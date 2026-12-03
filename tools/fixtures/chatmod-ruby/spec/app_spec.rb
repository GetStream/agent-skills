# frozen_string_literal: true

require 'spec_helper'

RSpec.describe Chatmod::App do

  let(:client) { double('StreamChat::Client') }
  let(:channel) { double('StreamChat::Channel') }
  let(:app) { described_class.new(client) }

  it 'signs a token that expires a day out' do

    expect(client).to receive(:create_token).with('user-alice', be_within(5).of(Time.now.to_i + 86_400))

    app.issue_token('user-alice')

  end

  it 'upserts one user and a batch, and reads the id back' do

    allow(client).to receive(:upsert_user)
      .with(hash_including(id: 'user-alice', role: 'user'))
      .and_return({ 'users' => { 'user-alice' => { 'id' => 'user-alice' } } })
    expect(client).to receive(:upsert_users).with([{ id: 'user-bob', name: 'Bob' },
                                                   { id: 'user-carol', name: 'Carol' }])

    expect(app.onboard).to eq('user-alice')

  end

  it 'passes the filter and the limit when querying users' do

    expect(client).to receive(:query_users)
      .with({ role: { '$eq' => 'admin' } }, limit: 5)
      .and_return({ 'users' => [{ 'id' => 'user-admin' }] })

    expect(app.admins(limit: 5).size).to eq(1)

  end

  it 'sets and unsets in one partial update' do

    expect(client).to receive(:update_user_partial)
      .with(hash_including(id: 'user-bob', set: { name: 'Bob Updated' }, unset: ['image']))

    app.rename('user-bob', 'Bob Updated')

  end

  it 'creates the channel with its members and a creator' do

    expect(client).to receive(:channel)
      .with('messaging', channel_id: 'general', data: { members: %w[user-alice user-bob] })
      .and_return(channel)
    expect(channel).to receive(:create).with('user-alice')

    expect(app.open_room(%w[user-alice user-bob])).to be(channel)

  end

  it 'returns the id of the message it sent' do

    allow(channel).to receive(:send_message)
      .with({ text: 'Hello world' }, 'user-alice')
      .and_return({ 'message' => { 'id' => 'msg-1' } })

    expect(app.post(channel, 'Hello world', 'user-alice')).to eq('msg-1')

  end

  it 'pins through a partial update rather than a dedicated call' do

    expect(client).to receive(:update_message_partial)
      .with('msg-1', { set: { pinned: true } }, user_id: 'user-alice')

    app.pin('msg-1', 'user-alice')

  end

  it 'reacts and then reads the reactions back' do

    expect(channel).to receive(:send_reaction).with('msg-1', { type: 'like' }, 'user-bob')
    allow(channel).to receive(:get_reactions)
      .with('msg-1', limit: 10)
      .and_return({ 'reactions' => [{ 'type' => 'like' }] })

    expect(app.react(channel, 'msg-1', 'user-bob').size).to eq(1)

  end

  it 'reads the text off a fetched message' do

    allow(client).to receive(:get_message)
      .with('msg-1')
      .and_return({ 'message' => { 'text' => 'Hello world' } })

    expect(app.message_text('msg-1')).to eq('Hello world')

  end

  it 'queries channels by membership' do

    allow(client).to receive(:query_channels)
      .with({ members: { '$in' => ['user-alice'] } }, limit: 10)
      .and_return({ 'channels' => [{ 'cid' => 'messaging:general' }] })

    expect(app.rooms_for('user-alice').size).to eq(1)

  end

  it 'truncates before deleting' do

    expect(channel).to receive(:truncate).ordered
    expect(channel).to receive(:delete).ordered

    app.archive(channel)

  end

end
