// A representative server-side Stream Chat + Moderation integration written
// against the legacy stream-chat-net SDK. It exists to exercise the migration
// on something shaped like real customer code: several files, responses
// actually consumed, and a spread of operations rather than a happy path.

using System;
using System.Threading.Tasks;
using StreamChat.Clients;

namespace Chatmod
{
    public static class Program
    {
        public static async Task Main()
        {
            var factory = new StreamClientFactory(
                Environment.GetEnvironmentVariable("STREAM_KEY"),
                Environment.GetEnvironmentVariable("STREAM_SECRET"));

            var app = new App(factory);

            Console.WriteLine($"token length {app.IssueToken("user-alice").Length}");

            await app.OnboardAsync();
            await app.RunRoomAsync();
            await new Moderation(factory).ModerateAsync();
            await new Config(factory).ConfigureBlocklistsAsync();
            await new Config(factory).RegisterDevicesAsync();
        }
    }
}
