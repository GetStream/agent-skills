package chatmod;

import io.getstream.chat.java.exceptions.StreamException;
import io.getstream.chat.java.models.Blocklist;
import io.getstream.chat.java.models.Channel;
import io.getstream.chat.java.models.Device;
import io.getstream.chat.java.models.Flag;
import io.getstream.chat.java.models.FilterCondition;
import io.getstream.chat.java.models.App;
import io.getstream.chat.java.models.User;
import java.util.List;
import java.util.Map;

/** Moderation surface: moderators, bans, mutes, flags, blocklists and devices. */
public final class Moderation {

  private static final String CHANNEL_TYPE = "messaging";
  private static final String CHANNEL_ID = "general";

  public void ban(String targetId, String by, String reason, int timeout) throws StreamException {
    User.ban().targetUserId(targetId).bannedById(by).reason(reason).timeout(timeout).request();
  }

  public void unban(String targetId) throws StreamException {
    User.unban(targetId).request();
  }

  public void shadowBan(String targetId, String by) throws StreamException {
    User.shadowBan().targetUserId(targetId).bannedById(by).request();
    User.removeShadowBan(targetId).request();
  }

  public void mute(String targetId, String by) throws StreamException {
    User.mute().targetId(targetId).userId(by).request();
    User.unmute().targetId(targetId).userId(by).request();
  }

  public int bansIn(String channelCid, int limit) throws StreamException {
    var response =
        User.queryBanned()
            .filterConditions(FilterCondition.eq("channel_cid", channelCid))
            .limit(limit)
            .request();

    return response.getBans().size();
  }

  public void flag(String messageId, String by) throws StreamException {
    Flag.create().targetMessageId(messageId).userId(by).request();
  }

  public int messageFlags(String channelCid) throws StreamException {
    var response =
        Flag.queryMessages().filterConditions(FilterCondition.eq("channel_cid", channelCid)).request();

    return response.getFlags().size();
  }

  public void promote(List<String> userIds) throws StreamException {
    Channel.update(CHANNEL_TYPE, CHANNEL_ID).addModerators(userIds).request();
    Channel.update(CHANNEL_TYPE, CHANNEL_ID).demoteModerators(userIds).request();
  }

  public int blockWords(String name, List<String> words) throws StreamException {
    Blocklist.create().name(name).words(words).request();
    var listing = Blocklist.get(name).request();
    Blocklist.update(name).words(words).request();

    return listing.getBlocklist().getWords().size();
  }

  public int registerDevice(String token, String userId) throws StreamException {
    Device.create().id(token).pushProvider(App.PushProviderType.Firebase).userId(userId).request();
    var devices = Device.list(userId).request();
    Device.delete(token, userId).request();

    return devices.getDevices().size();
  }

  public Map<String, Object> noop() {
    return Map.of();
  }
}
