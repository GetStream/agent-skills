using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using StreamChat.Clients;
using StreamChat.Models;

namespace Chatmod
{
    // Moderation: moderators, bans, mutes, flags and per-user blocking.
    public class Moderation
    {
        private readonly IUserClient _users;
        private readonly IChannelClient _channels;
        private readonly IFlagClient _flags;

        public Moderation(StreamClientFactory factory)
        {
            _users = factory.GetUserClient();
            _channels = factory.GetChannelClient();
            _flags = factory.GetFlagClient();
        }

        public async Task ModerateAsync()
        {
            await _channels.AddModeratorsAsync("messaging", "general", new[] { "user-alice" });
            await _channels.DemoteModeratorsAsync("messaging", "general", new[] { "user-alice" });

            await _users.BanAsync(new BanRequest
            {
                TargetUserId = "user-bob",
                BannedById = "user-alice",
                Reason = "Spam",
                Timeout = 60,
            });
            await _users.UnbanAsync(new BanRequest { TargetUserId = "user-bob" });

            await _users.ShadowBanAsync(new ShadowBanRequest
            {
                TargetUserId = "user-carol",
                BannedById = "user-alice",
            });

            await _users.MuteAsync("user-carol", "user-alice");
            await _users.UnmuteAsync("user-carol", "user-alice");

            var banned = await _users.QueryBannedUsersAsync(new QueryBannedUsersRequest
            {
                Filter = new Dictionary<string, object> { { "channel_cid", "messaging:general" } },
                Limit = 10,
            });
            Console.WriteLine($"{banned.Bans.Count} bans");

            await HandleReportsAsync();
        }

        public async Task HandleReportsAsync()
        {
            await _flags.FlagMessageAsync("message-id", "user-alice");
            await _flags.FlagUserAsync("user-carol", "user-alice");

            var reports = await _flags.QueryFlagReportsAsync(new QueryFlagReportsRequest());
            foreach (var report in reports.FlagReports)
            {
                await _flags.ReviewFlagReportAsync(report.Id, new ReviewFlagReportRequest
                {
                    ReviewResult = "reviewed",
                });
            }
        }

        public async Task BlockPeerAsync()
        {
            await _users.BlockUserAsync("user-carol", "user-alice");
            var blocked = await _users.GetBlockedUsersAsync("user-alice");
            Console.WriteLine($"{blocked.Blocks.Count} blocked users");
            await _users.UnblockUserAsync("user-carol", "user-alice");
        }
    }
}
