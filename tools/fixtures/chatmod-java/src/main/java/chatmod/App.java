package chatmod;

import io.getstream.chat.java.exceptions.StreamException;
import io.getstream.chat.java.models.Channel;
import io.getstream.chat.java.models.Channel.ChannelMemberRequestObject;
import io.getstream.chat.java.models.Channel.ChannelRequestObject;
import io.getstream.chat.java.models.FilterCondition;
import io.getstream.chat.java.models.Message;
import io.getstream.chat.java.models.Message.MessageRequestObject;
import io.getstream.chat.java.models.Reaction;
import io.getstream.chat.java.models.Reaction.ReactionRequestObject;
import io.getstream.chat.java.models.User;
import io.getstream.chat.java.models.User.UserRequestObject;
import java.util.List;
import java.util.Map;

/**
 * Users, channels and messages: the surface a chat backend touches daily.
 *
 * <p>The legacy SDK is static: there is no client instance, every call starts from a model class
 * and ends in request(), and credentials come from the environment.
 */
public final class App {

  public String issueToken(String userId) {
    // Absolute expiry timestamp, the legacy convention.
    return User.createToken(userId, new java.util.Date(System.currentTimeMillis() + 86400_000L), null);
  }

  public String onboard() throws StreamException {
    var upserted =
        User.upsert()
            .user(UserRequestObject.builder().id("user-alice").name("Alice").role("user").build())
            .request();

    User.upsert()
        .user(UserRequestObject.builder().id("user-bob").name("Bob").build())
        .user(UserRequestObject.builder().id("user-carol").name("Carol").build())
        .request();

    return upserted.getUsers().get("user-alice").getId();
  }

  public int admins(Integer limit) throws StreamException {
    var response = User.list().filterCondition("role", "admin").limit(limit).request();
    return response.getUsers().size();
  }

  public void rename(String userId, String name) throws StreamException {
    User.partialUpdate()
        .user(
            User.UserPartialUpdateRequestObject.builder()
                .id(userId)
                .setValue("name", name)
                .unsetValue("image")
                .build())
        .request();
  }

  public String openRoom(List<String> members) throws StreamException {
    var created =
        Channel.getOrCreate("messaging", "general")
            .data(
                ChannelRequestObject.builder()
                    .createdBy(UserRequestObject.builder().id("user-alice").build())
                    .members(
                        members.stream()
                            .map(id -> ChannelMemberRequestObject.builder().user(UserRequestObject.builder().id(id).build()).build())
                            .toList())
                    .build())
            .request();

    return created.getChannel().getId();
  }

  public String post(String text, String userId) throws StreamException {
    var sent =
        Message.send("messaging", "general")
            .message(MessageRequestObject.builder().text(text).userId(userId).build())
            .request();

    return sent.getMessage().getId();
  }

  public void pin(String messageId, String userId) throws StreamException {
    Message.partialUpdate(messageId).userId(userId).setValue("pinned", true).request();
  }

  public int react(String messageId, String userId) throws StreamException {
    Reaction.send(messageId)
        .reaction(ReactionRequestObject.builder().type("like").userId(userId).build())
        .request();

    return Reaction.list(messageId).limit(10).request().getReactions().size();
  }

  public String messageText(String messageId) throws StreamException {
    return Message.get(messageId).request().getMessage().getText();
  }

  public int roomsFor(String userId) throws StreamException {
    var response =
        Channel.list()
            .filterCondition("members", FilterCondition.in(userId))
            .limit(10)
            .request();

    return response.getChannels().size();
  }

  public void archive() throws StreamException {
    Channel.truncate("messaging", "general").request();
    Channel.delete("messaging", "general").request();
  }

  public void retire(String userId) throws StreamException {
    User.deactivate(userId).markMessagesDeleted(true).request();
    User.delete(userId).markMessagesDeleted(true).hardDelete(true).request();
  }

  @SuppressWarnings("unused")
  private static final Map<String, Object> UNUSED = Map.of();
}
