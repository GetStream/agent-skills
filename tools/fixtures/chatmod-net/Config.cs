using System;
using System.Threading.Tasks;
using StreamChat.Clients;
using StreamChat.Models;

namespace Chatmod
{
    // App configuration: word blocklists and push devices.
    public class Config
    {
        private readonly IBlocklistClient _blocklists;
        private readonly IDeviceClient _devices;

        public Config(StreamClientFactory factory)
        {
            _blocklists = factory.GetBlocklistClient();
            _devices = factory.GetDeviceClient();
        }

        public async Task ConfigureBlocklistsAsync()
        {
            await _blocklists.CreateAsync(new BlocklistCreateRequest
            {
                Name = "profanity",
                Words = new[] { "badword" },
            });

            var list = await _blocklists.GetAsync("profanity");
            Console.WriteLine($"blocklist {list.Blocklist.Name} has {list.Blocklist.Words.Count} words");

            await _blocklists.UpdateAsync("profanity", new[] { "badword", "worse" });

            var all = await _blocklists.ListAsync();
            Console.WriteLine($"{all.Blocklists.Count} blocklists");

            await _blocklists.DeleteAsync("profanity");
        }

        public async Task RegisterDevicesAsync()
        {
            await _devices.AddDeviceAsync(new Device
            {
                Id = "device-token-123",
                UserId = "user-alice",
                PushProvider = "firebase",
            });

            var devices = await _devices.GetDevicesAsync("user-alice");
            Console.WriteLine($"{devices.Devices.Count} devices");

            await _devices.RemoveDeviceAsync("device-token-123", "user-alice");
        }
    }
}
