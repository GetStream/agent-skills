using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using StreamChat.Clients;
using StreamChat.Models;

namespace Chatmod
{
    // Users, channels and messages: the surface a chat backend touches daily.
    public class App
    {
        private readonly IUserClient _users;
        private readonly IChannelClient _channels;
        private readonly IMessageClient _messages;
        private readonly IReactionClient _reactions;
        private readonly IJwtGeneratorClient _jwt;

        public App(StreamClientFactory factory)
        {
            _users = factory.GetUserClient();
            _channels = factory.GetChannelClient();
            _messages = factory.GetMessageClient();
            _reactions = factory.GetReactionClient();
            _jwt = factory.GetJwtGeneratorClient();
        }

        public string IssueToken(string userId)
        {
            var payload = new Dictionary<string, object>
            {
                { "user_id", userId },
                { "exp", DateTimeOffset.UtcNow.AddDays(1).ToUnixTimeSeconds() },
            };
            return _jwt.GenerateJwt(payload, Environment.GetEnvironmentVariable("STREAM_SECRET"));
        }

        public async Task OnboardAsync()
        {
            var upserted = await _users.UpsertAsync(new UserRequest
            {
                Id = "user-alice",
                Name = "Alice",
                Role = "user",
            });
            Console.WriteLine($"upserted {upserted.Users["user-alice"].Id}");

            await _users.UpsertManyAsync(new[]
            {
                new UserRequest { Id = "user-bob", Name = "Bob" },
                new UserRequest { Id = "user-carol", Name = "Carol" },
            });

            var admins = await _users.QueryAsync(new QueryUserOptions
            {
                Filter = new Dictionary<string, object>
                {
                    { "role", new Dictionary<string, string> { { "$eq", "admin" } } },
                },
                Limit = 10,
            });
            Console.WriteLine($"{admins.Users.Count} admins");

            await _users.UpdatePartialAsync(new UserPartialRequest
            {
                Id = "user-bob",
                Set = new Dictionary<string, object> { { "name", "Bob Updated" } },
                Unset = new List<string> { "image" },
            });
        }

        public async Task RetireAsync(string userId)
        {
            await _users.DeactivateAsync(userId, markMessagesDeleted: true);
            await _users.DeleteAsync(userId, markMessagesDeleted: true, hardDelete: true);
        }

        public async Task RunRoomAsync()
        {
            var created = await _channels.GetOrCreateAsync("messaging", new ChannelGetRequest
            {
                Data = new ChannelRequest
                {
                    CreatedBy = new UserRequest { Id = "user-alice" },
                    Members = new List<ChannelMember>
                    {
                        new ChannelMember { UserId = "user-alice" },
                        new ChannelMember { UserId = "user-bob" },
                    },
                },
            });
            Console.WriteLine($"channel {created.Channel.Id} ready");

            await _channels.AddMembersAsync("messaging", "general", "user-carol");
            await _channels.RemoveMembersAsync("messaging", "general", "user-carol");

            var sent = await _messages.SendMessageAsync("messaging", "general",
                new MessageRequest { Text = "Hello world" }, "user-alice");
            var messageId = sent.Message.Id;

            await _messages.SendMessageAsync("messaging", "general",
                new MessageRequest { Text = "Replying in a thread", ParentId = messageId }, "user-bob");

            var fetched = await _messages.GetMessageAsync(messageId);
            Console.WriteLine($"message text is {fetched.Message.Text}");

            await _messages.UpdateMessagePartialAsync(messageId, new MessagePartialUpdateRequest
            {
                UserId = "user-alice",
                Set = new Dictionary<string, object> { { "pinned", true } },
            });

            await _reactions.SendReactionAsync(messageId, "like", "user-bob");
            var reactions = await _reactions.GetReactionsAsync(messageId, limit: 10);
            Console.WriteLine($"{reactions.Reactions.Count} reactions");

            await _reactions.DeleteReactionAsync(messageId, "like", "user-bob");
            await _messages.DeleteMessageAsync(messageId);

            var rooms = await _channels.QueryChannelsAsync(new QueryChannelsOptions
            {
                Filter = new Dictionary<string, object>
                {
                    { "members", new Dictionary<string, object> { { "$in", new[] { "user-alice" } } } },
                },
                Limit = 10,
            });
            Console.WriteLine($"{rooms.Channels.Count} channels");
        }

        public async Task ArchiveAsync()
        {
            await _channels.TruncateAsync("messaging", "general");
            await _channels.DeleteAsync("messaging", "general");
        }
    }
}
